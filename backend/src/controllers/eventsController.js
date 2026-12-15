import pool from '../config/db.js';
import {
  syncAutomaticEventStatuses,
  VALID_EVENT_STATUSES,
} from '../services/eventStatusService.js';
import { ensureVenueAvailableAndFitsCapacity } from '../utils/venueValidation.js';

function formatEventRow(row) {
  return {
    event_id: row.event_id,
    admin_id: row.admin_id,
    venue_id: row.venue_id,
    admin_name: row.admin_name || 'University Admin',
    event_name: row.event_name,
    event_start: row.event_start,
    event_end: row.event_end,
    venue: row.venue_name || row.venue,
    venue_max_capacity:
      row.venue_max_capacity !== undefined && row.venue_max_capacity !== null
        ? Number(row.venue_max_capacity)
        : null,
    registration_fee: Number(row.registration_fee),
    max_participants: Number(row.max_participants),
    registered_count: Number(row.registered_count || 0),
    avg_rating: row.avg_rating !== null ? Number(row.avg_rating) : null,
    feedback_count: Number(row.feedback_count || 0),
    status: row.status || 'Upcoming',
    status_overridden: Boolean(row.status_overridden),
  };
}

function toMysqlUtc(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

function deriveAutoStatus(startDate, endDate) {
  const now = new Date();
  if (endDate <= now) return 'Completed';
  if (startDate <= now && endDate > now) return 'Ongoing';
  return 'Upcoming';
}

export async function getAllEvents(_req, res, next) {
  try {
    await syncAutomaticEventStatuses();

    const [rows] = await pool.execute(
      `SELECT
        e.event_id,
        e.admin_id,
        e.venue_id,
        a.name AS admin_name,
        e.event_name,
        e.event_start,
        e.event_end,
        e.venue,
        v.venue_name,
        v.max_capacity AS venue_max_capacity,
        e.registration_fee,
        e.max_participants,
        e.status,
        e.status_overridden,
        COUNT(DISTINCT CASE WHEN r.status <> 'cancelled' THEN r.registration_id END) AS registered_count,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        COUNT(DISTINCT f.feedback_id) AS feedback_count
      FROM events e
      LEFT JOIN admins a ON e.admin_id = a.admin_id
      LEFT JOIN venues v ON e.venue_id = v.venue_id
      LEFT JOIN registrations r ON e.event_id = r.event_id
      LEFT JOIN feedback f ON r.registration_id = f.registration_id
      GROUP BY e.event_id, e.admin_id, e.venue_id, a.name, e.event_name, e.event_start, e.event_end, e.venue, v.venue_name, v.max_capacity, e.registration_fee, e.max_participants, e.status, e.status_overridden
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

    await syncAutomaticEventStatuses();

    const [rows] = await pool.execute(
      `SELECT
        e.event_id,
        e.admin_id,
        e.venue_id,
        a.name AS admin_name,
        e.event_name,
        e.event_start,
        e.event_end,
        e.venue,
        v.venue_name,
        v.max_capacity AS venue_max_capacity,
        e.registration_fee,
        e.max_participants,
        e.status,
        e.status_overridden,
        COUNT(DISTINCT CASE WHEN r.status <> 'cancelled' THEN r.registration_id END) AS registered_count,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        COUNT(DISTINCT f.feedback_id) AS feedback_count
      FROM events e
      LEFT JOIN admins a ON e.admin_id = a.admin_id
      LEFT JOIN venues v ON e.venue_id = v.venue_id
      LEFT JOIN registrations r ON e.event_id = r.event_id
      LEFT JOIN feedback f ON r.registration_id = f.registration_id
      WHERE e.event_id = ?
      GROUP BY e.event_id, e.admin_id, e.venue_id, a.name, e.event_name, e.event_start, e.event_end, e.venue, v.venue_name, v.max_capacity, e.registration_fee, e.max_participants, e.status, e.status_overridden`,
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
  const connection = await pool.getConnection();
  try {
    const {
      event_name,
      event_start,
      event_end,
      venue_id,
      registration_fee = 0,
      max_participants,
      status,
    } = req.body;

    if (!event_name || !String(event_name).trim()) {
      return res.status(400).json({ error: 'Event name is required.' });
    }
    if (!event_start) {
      return res.status(400).json({ error: 'Event start date/time is required.' });
    }
    if (!event_end) {
      return res.status(400).json({ error: 'Event end date/time is required.' });
    }
    if (!venue_id || !String(venue_id).trim()) {
      return res.status(400).json({ error: 'Please select a registered venue.' });
    }

    const fee = Number(registration_fee);
    const maxSeats = Number(max_participants);
    if (Number.isNaN(fee) || fee < 0) {
      return res.status(400).json({ error: 'Registration fee must be 0 or greater.' });
    }
    if (!Number.isInteger(maxSeats) || maxSeats <= 0) {
      return res.status(400).json({ error: 'Expected attendees / max participants must be a positive integer.' });
    }

    const parsedStart = new Date(event_start);
    if (Number.isNaN(parsedStart.getTime())) {
      return res.status(400).json({ error: 'Invalid event_start datetime.' });
    }

    const parsedEnd = new Date(event_end);
    if (Number.isNaN(parsedEnd.getTime())) {
      return res.status(400).json({ error: 'Invalid event_end datetime.' });
    }

    if (parsedEnd <= parsedStart) {
      return res.status(400).json({
        error: 'Event end date/time must be later than start date/time.',
      });
    }

    let finalStatus = deriveAutoStatus(parsedStart, parsedEnd);
    let statusOverridden = 0;

    if (status !== undefined && status !== '' && status !== 'Auto') {
      if (!VALID_EVENT_STATUSES.includes(status)) {
        return res.status(400).json({
          error: `Status must be one of: ${VALID_EVENT_STATUSES.join(', ')}.`,
        });
      }
      finalStatus = status;
      statusOverridden = 1;
    }

    const cleanName = String(event_name).trim();
    const cleanVenueId = String(venue_id).trim();

    await connection.beginTransaction();

    const [dupRows] = await connection.execute(
      'SELECT event_id FROM events WHERE LOWER(TRIM(event_name)) = LOWER(?) LIMIT 1',
      [cleanName]
    );
    if (dupRows.length > 0) {
      await connection.rollback();
      return res.status(409).json({ error: 'An event with this name already exists.' });
    }

    const venue = await ensureVenueAvailableAndFitsCapacity(
      connection,
      cleanVenueId,
      parsedStart,
      parsedEnd,
      maxSeats,
      { skipAvailabilityCheck: finalStatus === 'Cancelled' }
    );

    const [result] = await connection.execute(
      `INSERT INTO events (admin_id, venue_id, event_name, event_start, event_end, venue, registration_fee, max_participants, status, status_overridden)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        venue.venue_id,
        cleanName,
        toMysqlUtc(parsedStart),
        toMysqlUtc(parsedEnd),
        venue.venue_name,
        fee,
        maxSeats,
        finalStatus,
        statusOverridden,
      ]
    );

    await connection.commit();

    const [createdRows] = await pool.execute(
      `SELECT e.*, a.name AS admin_name, v.venue_name, v.max_capacity AS venue_max_capacity,
              0 AS registered_count, NULL AS avg_rating, 0 AS feedback_count
       FROM events e
       LEFT JOIN admins a ON e.admin_id = a.admin_id
       LEFT JOIN venues v ON e.venue_id = v.venue_id
       WHERE e.event_id = ?`,
      [result.insertId]
    );

    return res.status(201).json({ event: formatEventRow(createdRows[0]) });
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An event with this name already exists.' });
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function updateEvent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const eventId = Number(req.params.id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }

    await connection.beginTransaction();

    const [existingRows] = await connection.execute(
      'SELECT * FROM events WHERE event_id = ? FOR UPDATE',
      [eventId]
    );
    if (!existingRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Event not found.' });
    }
    const existing = existingRows[0];

    const eventName =
      req.body.event_name !== undefined ? String(req.body.event_name).trim() : existing.event_name;
    const targetVenueId =
      req.body.venue_id !== undefined ? String(req.body.venue_id).trim() : existing.venue_id;
    const fee =
      req.body.registration_fee !== undefined
        ? Number(req.body.registration_fee)
        : Number(existing.registration_fee);
    const maxSeats =
      req.body.max_participants !== undefined
        ? Number(req.body.max_participants)
        : Number(existing.max_participants);

    let startDateObj = new Date(existing.event_start);
    if (req.body.event_start !== undefined) {
      const parsed = new Date(req.body.event_start);
      if (Number.isNaN(parsed.getTime())) {
        await connection.rollback();
        return res.status(400).json({ error: 'Invalid event_start datetime.' });
      }
      startDateObj = parsed;
    }

    let endDateObj = new Date(existing.event_end);
    if (req.body.event_end !== undefined) {
      const parsedEnd = new Date(req.body.event_end);
      if (Number.isNaN(parsedEnd.getTime())) {
        await connection.rollback();
        return res.status(400).json({ error: 'Invalid event_end datetime.' });
      }
      endDateObj = parsedEnd;
    }

    if (endDateObj <= startDateObj) {
      await connection.rollback();
      return res.status(400).json({
        error: 'Event end date/time must be later than start date/time.',
      });
    }

    if (!eventName || !targetVenueId) {
      await connection.rollback();
      return res.status(400).json({ error: 'Event name and venue cannot be empty.' });
    }
    if (Number.isNaN(fee) || fee < 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Registration fee must be 0 or greater.' });
    }
    if (!Number.isInteger(maxSeats) || maxSeats <= 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Max participants must be a positive integer.' });
    }

    const [dupRows] = await connection.execute(
      'SELECT event_id FROM events WHERE LOWER(TRIM(event_name)) = LOWER(?) AND event_id <> ? LIMIT 1',
      [eventName, eventId]
    );
    if (dupRows.length > 0) {
      await connection.rollback();
      return res.status(409).json({ error: 'An event with this name already exists.' });
    }

    let nextStatus = existing.status;
    let nextOverridden = existing.status_overridden;

    if (req.body.status === 'Auto') {
      nextStatus = deriveAutoStatus(startDateObj, endDateObj);
      nextOverridden = 0;
    } else if (req.body.status !== undefined && req.body.status !== existing.status) {
      if (!VALID_EVENT_STATUSES.includes(req.body.status)) {
        await connection.rollback();
        return res.status(400).json({
          error: `Status must be one of: ${VALID_EVENT_STATUSES.join(', ')}.`,
        });
      }
      nextStatus = req.body.status;
      nextOverridden = 1;
    } else if (!nextOverridden) {
      nextStatus = deriveAutoStatus(startDateObj, endDateObj);
    }

    const venue = await ensureVenueAvailableAndFitsCapacity(
      connection,
      targetVenueId,
      startDateObj,
      endDateObj,
      maxSeats,
      { excludeEventId: eventId, skipAvailabilityCheck: nextStatus === 'Cancelled' }
    );

    await connection.execute(
      `UPDATE events
       SET event_name = ?, venue_id = ?, event_start = ?, event_end = ?, venue = ?, registration_fee = ?, max_participants = ?, status = ?, status_overridden = ?
       WHERE event_id = ?`,
      [
        eventName,
        venue.venue_id,
        toMysqlUtc(startDateObj),
        toMysqlUtc(endDateObj),
        venue.venue_name,
        fee,
        maxSeats,
        nextStatus,
        nextOverridden,
        eventId,
      ]
    );

    await connection.commit();

    const [updatedRows] = await pool.execute(
      `SELECT
        e.*, a.name AS admin_name, v.venue_name, v.max_capacity AS venue_max_capacity,
        COUNT(DISTINCT CASE WHEN r.status <> 'cancelled' THEN r.registration_id END) AS registered_count,
        ROUND(AVG(f.rating), 2) AS avg_rating,
        COUNT(DISTINCT f.feedback_id) AS feedback_count
       FROM events e
       LEFT JOIN admins a ON e.admin_id = a.admin_id
       LEFT JOIN venues v ON e.venue_id = v.venue_id
       LEFT JOIN registrations r ON e.event_id = r.event_id
       LEFT JOIN feedback f ON r.registration_id = f.registration_id
       WHERE e.event_id = ?
       GROUP BY e.event_id`,
      [eventId]
    );

    return res.json({ event: formatEventRow(updatedRows[0]) });
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An event with this name already exists.' });
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function updateEventStatus(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const eventId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }
    if (!VALID_EVENT_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Status must be one of: ${VALID_EVENT_STATUSES.join(', ')}.`,
      });
    }

    await connection.beginTransaction();

    const [existingRows] = await connection.execute(
      'SELECT * FROM events WHERE event_id = ? FOR UPDATE',
      [eventId]
    );
    if (!existingRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Event not found.' });
    }
    const existing = existingRows[0];

    // If reactivating a Cancelled event, ensure its venue is still available and fits capacity
    if (existing.status === 'Cancelled' && status !== 'Cancelled') {
      await ensureVenueAvailableAndFitsCapacity(
        connection,
        existing.venue_id,
        existing.event_start,
        existing.event_end,
        existing.max_participants,
        { excludeEventId: eventId }
      );
    }

    await connection.execute(
      'UPDATE events SET status = ?, status_overridden = 1 WHERE event_id = ?',
      [status, eventId]
    );

    await connection.commit();
    return res.json({
      message: `Event status updated to ${status}.`,
      event_id: eventId,
      status,
      status_overridden: true,
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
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
