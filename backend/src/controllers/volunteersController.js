import pool from '../config/db.js';
import { MIN_TASK_GAP_MS } from '../utils/volunteerParticipation.js';
import { syncAutomaticTaskStatuses } from '../services/taskStatusService.js';

export async function getVolunteers(_req, res, next) {
  try {
    await syncAutomaticTaskStatuses();

    const [volunteers] = await pool.execute(
      `SELECT
        v.volunteer_id,
        v.name,
        v.email,
        v.phone,
        COUNT(DISTINCT ev.event_id) AS assigned_events_count,
        COUNT(DISTINCT ta.assignment_id) AS assigned_tasks_count
       FROM volunteers v
       LEFT JOIN event_volunteers ev ON v.volunteer_id = ev.volunteer_id
       LEFT JOIN task_assignments ta ON v.volunteer_id = ta.volunteer_id
       GROUP BY v.volunteer_id, v.name, v.email, v.phone
       ORDER BY v.volunteer_id ASC`
    );

    const [allAssignments] = await pool.execute(
      `SELECT
        ta.assignment_id,
        ta.task_id,
        ta.event_id,
        ta.volunteer_id,
        ta.start_time,
        ta.end_time,
        ta.status,
        t.task_name,
        e.event_name
       FROM task_assignments ta
       INNER JOIN tasks t ON ta.task_id = t.task_id
       INNER JOIN events e ON ta.event_id = e.event_id
       ORDER BY ta.start_time ASC`
    );

    const nowMs = Date.now();
    const byVolunteer = new Map();
    for (const row of allAssignments) {
      if (!byVolunteer.has(row.volunteer_id)) byVolunteer.set(row.volunteer_id, []);
      byVolunteer.get(row.volunteer_id).push(row);
    }

    const enrichedVolunteers = volunteers.map((v) => {
      const list = byVolunteer.get(v.volunteer_id) || [];
      const currentTask =
        list.find((a) => {
          const s = new Date(a.start_time).getTime();
          const e = new Date(a.end_time).getTime();
          return a.status !== 'completed' && s <= nowMs && e > nowMs;
        }) || null;

      const nextTask =
        list.find((a) => a.status !== 'completed' && new Date(a.start_time).getTime() > nowMs) ||
        null;

      const completedCount = list.filter((a) => a.status === 'completed').length;

      let nextAvailableAt = null;
      if (currentTask) {
        nextAvailableAt = new Date(new Date(currentTask.end_time).getTime() + MIN_TASK_GAP_MS).toISOString();
      } else {
        const recentEnded = [...list]
          .reverse()
          .find((a) => new Date(a.end_time).getTime() + MIN_TASK_GAP_MS > nowMs && new Date(a.end_time).getTime() <= nowMs);
        if (recentEnded) {
          nextAvailableAt = new Date(new Date(recentEnded.end_time).getTime() + MIN_TASK_GAP_MS).toISOString();
        }
      }

      const inBreakCooldown = Boolean(!currentTask && nextAvailableAt && new Date(nextAvailableAt).getTime() > nowMs);

      return {
        ...v,
        availability_status: currentTask ? 'Busy' : inBreakCooldown ? 'Break (5m Gap)' : 'Available',
        current_task: currentTask,
        next_task: nextTask,
        next_available_at: nextAvailableAt,
        completed_tasks_count: completedCount,
      };
    });

    const [eventAssignments] = await pool.execute(
      `SELECT
        ev.event_volunteer_id,
        ev.event_id,
        ev.volunteer_id,
        e.event_name,
        e.event_start,
        e.venue,
        v.name AS volunteer_name,
        v.email AS volunteer_email,
        v.phone AS volunteer_phone
       FROM event_volunteers ev
       INNER JOIN events e ON ev.event_id = e.event_id
       INNER JOIN volunteers v ON ev.volunteer_id = v.volunteer_id
       ORDER BY e.event_start ASC, ev.event_volunteer_id DESC`
    );

    return res.json({
      volunteers: enrichedVolunteers,
      event_assignments: eventAssignments,
    });
  } catch (err) {
    return next(err);
  }
}

export async function assignVolunteerToEvent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const eventId = Number(req.body.event_id);
    const volunteerId = Number(req.body.volunteer_id);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Valid event_id is required.' });
    }
    if (!Number.isInteger(volunteerId) || volunteerId <= 0) {
      return res.status(400).json({ error: 'Valid volunteer_id is required.' });
    }

    await connection.beginTransaction();

    const [eventRows] = await connection.execute('SELECT event_id FROM events WHERE event_id = ?', [
      eventId,
    ]);
    if (!eventRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Event not found.' });
    }

    const [volRows] = await connection.execute(
      'SELECT volunteer_id FROM volunteers WHERE volunteer_id = ?',
      [volunteerId]
    );
    if (!volRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Volunteer not found.' });
    }

    const [existing] = await connection.execute(
      'SELECT event_volunteer_id FROM event_volunteers WHERE event_id = ? AND volunteer_id = ?',
      [eventId, volunteerId]
    );
    if (existing.length) {
      await connection.rollback();
      return res.status(409).json({ error: 'Volunteer is already assigned to this event.' });
    }

    const [result] = await connection.execute(
      'INSERT INTO event_volunteers (event_id, volunteer_id) VALUES (?, ?)',
      [eventId, volunteerId]
    );

    await connection.commit();
    return res.status(201).json({
      message: 'Volunteer assigned to event.',
      event_volunteer_id: result.insertId,
      event_id: eventId,
      volunteer_id: volunteerId,
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function unassignVolunteerFromEvent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const eventId = Number(req.params.eventId);
    const volunteerId = Number(req.params.volunteerId);

    if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(volunteerId) || volunteerId <= 0) {
      return res.status(400).json({ error: 'Valid eventId and volunteerId are required.' });
    }

    if (req.user.role === 'Volunteer' && req.user.id !== volunteerId) {
      return res.status(403).json({ error: 'Volunteers can only leave their own event assignments.' });
    }

    await connection.beginTransaction();

    await connection.execute(
      'DELETE FROM task_assignments WHERE event_id = ? AND volunteer_id = ?',
      [eventId, volunteerId]
    );
    const [delEv] = await connection.execute(
      'DELETE FROM event_volunteers WHERE event_id = ? AND volunteer_id = ?',
      [eventId, volunteerId]
    );

    if (delEv.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Volunteer assignment for this event not found.' });
    }

    await connection.commit();
    return res.json({
      message: 'Volunteer removed from event and all its tasks.',
      event_id: eventId,
      volunteer_id: volunteerId,
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}
