import pool from '../config/db.js';

function formatEventRow(row) {
  const startDate = row.event_start ? new Date(row.event_start) : null;
  const now = new Date();
  const status = startDate && startDate <= now ? 'Completed' : 'Upcoming';
  return {
    event_id: row.event_id,
    admin_id: row.admin_id,
    admin_name: row.admin_name || 'University Admin',
    event_name: row.event_name,
    event_start: row.event_start,
    venue: row.venue,
    registration_fee: Number(row.registration_fee),
    max_participants: Number(row.max_participants),
    registered_count: Number(row.registered_count || 0),
    avg_rating: row.avg_rating !== null ? Number(row.avg_rating) : null,
    feedback_count: Number(row.feedback_count || 0),
    status,
  };
}

export async function getAllEvents(_req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT
        e.event_id,
        e.admin_id,
        a.name AS admin_name,
        e.event_name,
        e.event_start,
        e.venue,
        e.registration_fee,
        e.max_participants,
        COUNT(DISTINCT CASE WHEN r.status <> 'cancelled' THEN r.registration_id END) AS registered_count,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        COUNT(DISTINCT f.feedback_id) AS feedback_count
      FROM events e
      LEFT JOIN admins a ON e.admin_id = a.admin_id
      LEFT JOIN registrations r ON e.event_id = r.event_id
      LEFT JOIN feedback f ON r.registration_id = f.registration_id
      GROUP BY e.event_id, e.admin_id, a.name, e.event_name, e.event_start, e.venue, e.registration_fee, e.max_participants
      ORDER BY e.event_start ASC`
    );
    return res.json({ events: rows.map(formatEventRow) });
  } catch (err) {
    return next(err);
  }
}

export async function getEventById(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }

    const [rows] = await pool.execute(
      `SELECT
        e.event_id,
        e.admin_id,
        a.name AS admin_name,
        e.event_name,
        e.event_start,
        e.venue,
        e.registration_fee,
        e.max_participants,
        COUNT(DISTINCT CASE WHEN r.status <> 'cancelled' THEN r.registration_id END) AS registered_count,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        COUNT(DISTINCT f.feedback_id) AS feedback_count
      FROM events e
      LEFT JOIN admins a ON e.admin_id = a.admin_id
      LEFT JOIN registrations r ON e.event_id = r.event_id
      LEFT JOIN feedback f ON r.registration_id = f.registration_id
      WHERE e.event_id = ?
      GROUP BY e.event_id, e.admin_id, a.name, e.event_name, e.event_start, e.venue, e.registration_fee, e.max_participants`,
      [eventId]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const [tasks] = await pool.execute(
      `SELECT t.task_id, t.event_id, t.task_name, t.description,
              ta.assignment_id, ta.volunteer_id, v.name AS volunteer_name,
              ta.start_time, ta.end_time, ta.status
       FROM tasks t
       LEFT JOIN task_assignments ta ON t.task_id = ta.task_id AND t.event_id = ta.event_id
       LEFT JOIN volunteers v ON ta.volunteer_id = v.volunteer_id
       WHERE t.event_id = ?
       ORDER BY t.task_id DESC`,
      [eventId]
    );

    const [feedback] = await pool.execute(
      `SELECT f.feedback_id, f.registration_id, f.rating, f.comments,
              p.name AS participant_name, r.registration_date
       FROM feedback f
       INNER JOIN registrations r ON f.registration_id = r.registration_id
       INNER JOIN participants p ON r.participant_id = p.participant_id
       WHERE r.event_id = ?
       ORDER BY f.feedback_id DESC`,
      [eventId]
    );

    return res.json({
      event: formatEventRow(rows[0]),
      tasks,
      feedback,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createEvent(req, res, next) {
  try {
    const {
      event_name,
      event_start,
      venue,
      registration_fee = 0,
      max_participants,
    } = req.body;

    if (!event_name || !String(event_name).trim()) {
      return res.status(400).json({ error: 'Event name is required.' });
    }
    if (!event_start) {
      return res.status(400).json({ error: 'Event start date/time is required.' });
    }
    if (!venue || !String(venue).trim()) {
      return res.status(400).json({ error: 'Venue is required.' });
    }

    const fee = Number(registration_fee);
    const maxSeats = Number(max_participants);
    if (Number.isNaN(fee) || fee < 0) {
      return res.status(400).json({ error: 'Registration fee must be 0 or greater.' });
    }
    if (!Number.isInteger(maxSeats) || maxSeats <= 0) {
      return res.status(400).json({ error: 'Max participants must be a positive integer.' });
    }

    const parsedStart = new Date(event_start);
    if (Number.isNaN(parsedStart.getTime())) {
      return res.status(400).json({ error: 'Invalid event_start datetime.' });
    }

    const mysqlDatetime = parsedStart.toISOString().slice(0, 19).replace('T', ' ');

    const [result] = await pool.execute(
      `INSERT INTO events (admin_id, event_name, event_start, venue, registration_fee, max_participants)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.user.id, String(event_name).trim(), mysqlDatetime, String(venue).trim(), fee, maxSeats]
    );

    const [createdRows] = await pool.execute(
      `SELECT e.*, a.name AS admin_name, 0 AS registered_count, NULL AS avg_rating, 0 AS feedback_count
       FROM events e
       LEFT JOIN admins a ON e.admin_id = a.admin_id
       WHERE e.event_id = ?`,
      [result.insertId]
    );

    return res.status(201).json({ event: formatEventRow(createdRows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function updateEvent(req, res, next) {
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }

    const [existingRows] = await pool.execute('SELECT * FROM events WHERE event_id = ?', [
      eventId,
    ]);
    if (!existingRows.length) {
      return res.status(404).json({ error: 'Event not found.' });
    }
    const existing = existingRows[0];

    const eventName =
      req.body.event_name !== undefined ? String(req.body.event_name).trim() : existing.event_name;
    const venue = req.body.venue !== undefined ? String(req.body.venue).trim() : existing.venue;
    const fee =
      req.body.registration_fee !== undefined
        ? Number(req.body.registration_fee)
        : Number(existing.registration_fee);
    const maxSeats =
      req.body.max_participants !== undefined
        ? Number(req.body.max_participants)
        : Number(existing.max_participants);

    let mysqlDatetime = existing.event_start;
    if (req.body.event_start !== undefined) {
      const parsed = new Date(req.body.event_start);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ error: 'Invalid event_start datetime.' });
      }
      mysqlDatetime = parsed.toISOString().slice(0, 19).replace('T', ' ');
    }

    if (!eventName || !venue) {
      return res.status(400).json({ error: 'Event name and venue cannot be empty.' });
    }
    if (Number.isNaN(fee) || fee < 0) {
      return res.status(400).json({ error: 'Registration fee must be 0 or greater.' });
    }
    if (!Number.isInteger(maxSeats) || maxSeats <= 0) {
      return res.status(400).json({ error: 'Max participants must be a positive integer.' });
    }

    await pool.execute(
      `UPDATE events
       SET event_name = ?, event_start = ?, venue = ?, registration_fee = ?, max_participants = ?
       WHERE event_id = ?`,
      [eventName, mysqlDatetime, venue, fee, maxSeats, eventId]
    );

    const [updatedRows] = await pool.execute(
      `SELECT
        e.*, a.name AS admin_name,
        COUNT(DISTINCT CASE WHEN r.status <> 'cancelled' THEN r.registration_id END) AS registered_count,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        COUNT(DISTINCT f.feedback_id) AS feedback_count
       FROM events e
       LEFT JOIN admins a ON e.admin_id = a.admin_id
       LEFT JOIN registrations r ON e.event_id = r.event_id
       LEFT JOIN feedback f ON r.registration_id = f.registration_id
       WHERE e.event_id = ?
       GROUP BY e.event_id`,
      [eventId]
    );

    return res.json({ event: formatEventRow(updatedRows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteEvent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }

    await connection.beginTransaction();

    const [existing] = await connection.execute('SELECT event_id FROM events WHERE event_id = ?', [
      eventId,
    ]);
    if (!existing.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Event not found.' });
    }

    // Remove dependent child records cleanly respecting foreign key constraints
    await connection.execute('DELETE FROM task_assignments WHERE event_id = ?', [eventId]);
    await connection.execute('DELETE FROM tasks WHERE event_id = ?', [eventId]);
    await connection.execute('DELETE FROM event_volunteers WHERE event_id = ?', [eventId]);
    await connection.execute(
      `DELETE f FROM feedback f
       INNER JOIN registrations r ON f.registration_id = r.registration_id
       WHERE r.event_id = ?`,
      [eventId]
    );
    await connection.execute(
      `DELETE att FROM attendance att
       INNER JOIN registrations r ON att.registration_id = r.registration_id
       WHERE r.event_id = ?`,
      [eventId]
    );
    await connection.execute(
      `DELETE tx FROM transactions tx
       INNER JOIN registrations r ON tx.registration_id = r.registration_id
       WHERE r.event_id = ?`,
      [eventId]
    );
    await connection.execute('DELETE FROM registrations WHERE event_id = ?', [eventId]);
    await connection.execute('DELETE FROM events WHERE event_id = ?', [eventId]);

    await connection.commit();
    return res.json({ message: 'Event deleted successfully.', event_id: eventId });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}
