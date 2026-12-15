import pool from '../config/db.js';

export async function getVolunteers(_req, res, next) {
  try {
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
      volunteers,
      event_assignments: eventAssignments,
    });
  } catch (err) {
    return next(err);
  }
}

export async function assignVolunteerToEvent(req, res, next) {
  try {
    const eventId = Number(req.body.event_id);
    const volunteerId = Number(req.body.volunteer_id);

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Valid event_id is required.' });
    }
    if (!Number.isInteger(volunteerId) || volunteerId <= 0) {
      return res.status(400).json({ error: 'Valid volunteer_id is required.' });
    }

    const [eventRows] = await pool.execute('SELECT event_id FROM events WHERE event_id = ?', [
      eventId,
    ]);
    if (!eventRows.length) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const [volRows] = await pool.execute(
      'SELECT volunteer_id FROM volunteers WHERE volunteer_id = ?',
      [volunteerId]
    );
    if (!volRows.length) {
      return res.status(404).json({ error: 'Volunteer not found.' });
    }

    const [existing] = await pool.execute(
      'SELECT event_volunteer_id FROM event_volunteers WHERE event_id = ? AND volunteer_id = ?',
      [eventId, volunteerId]
    );
    if (existing.length) {
      return res.status(409).json({ error: 'Volunteer is already assigned to this event.' });
    }

    const [result] = await pool.execute(
      'INSERT INTO event_volunteers (event_id, volunteer_id) VALUES (?, ?)',
      [eventId, volunteerId]
    );

    return res.status(201).json({
      message: 'Volunteer assigned to event.',
      event_volunteer_id: result.insertId,
      event_id: eventId,
      volunteer_id: volunteerId,
    });
  } catch (err) {
    return next(err);
  }
}
