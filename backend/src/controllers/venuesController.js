import pool from '../config/db.js';
import { sanitizeText } from '../middleware/securityMiddleware.js';
import { hasVenueCooldownConflict } from '../utils/venueValidation.js';

async function generateNextVenueId(connection) {
  const [rows] = await connection.execute('SELECT venue_id FROM venues');
  let maxNum = 0;
  for (const r of rows) {
    const m = /^VEN-(\d+)$/i.exec(String(r.venue_id || ''));
    if (m) {
      maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return `VEN-${String(maxNum + 1).padStart(3, '0')}`;
}

export async function getAllVenues(_req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT
        v.venue_id,
        v.venue_name,
        v.location,
        v.description,
        v.max_capacity,
        COUNT(DISTINCT e.event_id) AS assigned_events_count
       FROM venues v
       LEFT JOIN events e ON v.venue_id = e.venue_id
       GROUP BY v.venue_id, v.venue_name, v.location, v.description, v.max_capacity
       ORDER BY v.venue_id ASC`
    );
    return res.json({ venues: rows });
  } catch (err) {
    return next(err);
  }
}

export async function getAvailableVenues(req, res, next) {
  try {
    const { start, end, excludeEventId } = req.query;

    const [venues] = await pool.execute(
      'SELECT venue_id, venue_name, location, description, max_capacity FROM venues ORDER BY venue_name ASC'
    );

    if (!start || !end) {
      return res.json({ venues });
    }

    const startMs = new Date(String(start)).getTime();
    const endMs = new Date(String(end)).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return res.status(400).json({ error: 'Valid start and end datetimes (end > start) are required.' });
    }

    const [bookings] = await pool.execute(
      `SELECT event_id, venue_id, event_start, event_end
       FROM events
       WHERE status <> 'Cancelled'`
    );

    const excludeId = excludeEventId ? Number(excludeEventId) : null;
    const available = venues.filter((venue) => {
      const venueBookings = bookings.filter(
        (b) => b.venue_id === venue.venue_id && (!excludeId || Number(b.event_id) !== excludeId)
      );
      return !venueBookings.some((b) =>
        hasVenueCooldownConflict(
          startMs,
          endMs,
          new Date(b.event_start).getTime(),
          new Date(b.event_end).getTime()
        )
      );
    });

    return res.json({ venues: available });
  } catch (err) {
    return next(err);
  }
}

export async function createVenue(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const venueName = sanitizeText(req.body.venue_name || '', 150);
    const location = sanitizeText(req.body.location || '', 200) || null;
    const description = sanitizeText(req.body.description || '', 1000) || null;
    const maxCapacity = Number(req.body.max_capacity);

    if (!venueName) {
      return res.status(400).json({ error: 'Venue name is required.' });
    }
    if (!Number.isInteger(maxCapacity) || maxCapacity <= 0) {
      return res.status(400).json({ error: 'Maximum capacity must be a positive integer.' });
    }

    await connection.beginTransaction();

    const [dup] = await connection.execute(
      'SELECT venue_id FROM venues WHERE LOWER(TRIM(venue_name)) = LOWER(?) LIMIT 1',
      [venueName]
    );
    if (dup.length) {
      await connection.rollback();
      return res.status(409).json({ error: 'A venue with this name already exists.' });
    }

    const venueId = await generateNextVenueId(connection);
    await connection.execute(
      'INSERT INTO venues (venue_id, venue_name, location, description, max_capacity) VALUES (?, ?, ?, ?, ?)',
      [venueId, venueName, location, description, maxCapacity]
    );

    await connection.commit();
    return res.status(201).json({
      venue: {
        venue_id: venueId,
        venue_name: venueName,
        location,
        description,
        max_capacity: maxCapacity,
        assigned_events_count: 0,
      },
    });
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A venue with this name already exists.' });
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function updateVenue(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const venueId = sanitizeText(req.params.id || '', 50);
    if (!venueId) {
      return res.status(400).json({ error: 'Valid venue ID is required.' });
    }

    await connection.beginTransaction();

    const [existingRows] = await connection.execute(
      'SELECT * FROM venues WHERE venue_id = ? FOR UPDATE',
      [venueId]
    );
    if (!existingRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Venue not found.' });
    }
    const existing = existingRows[0];

    const venueName =
      req.body.venue_name !== undefined
        ? sanitizeText(req.body.venue_name, 150)
        : existing.venue_name;
    const location =
      req.body.location !== undefined
        ? sanitizeText(req.body.location || '', 200) || null
        : existing.location;
    const description =
      req.body.description !== undefined
        ? sanitizeText(req.body.description || '', 1000) || null
        : existing.description;
    const maxCapacity =
      req.body.max_capacity !== undefined
        ? Number(req.body.max_capacity)
        : Number(existing.max_capacity);

    if (!venueName) {
      await connection.rollback();
      return res.status(400).json({ error: 'Venue name cannot be empty.' });
    }
    if (!Number.isInteger(maxCapacity) || maxCapacity <= 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Maximum capacity must be a positive integer.' });
    }

    const [dup] = await connection.execute(
      'SELECT venue_id FROM venues WHERE LOWER(TRIM(venue_name)) = LOWER(?) AND venue_id <> ? LIMIT 1',
      [venueName, venueId]
    );
    if (dup.length) {
      await connection.rollback();
      return res.status(409).json({ error: 'A venue with this name already exists.' });
    }

    // Prevent lowering capacity below any currently assigned non-cancelled event's expected attendees
    const [overCapacityEvents] = await connection.execute(
      `SELECT event_name, max_participants
       FROM events
       WHERE venue_id = ? AND status <> 'Cancelled' AND max_participants > ?
       LIMIT 1`,
      [venueId, maxCapacity]
    );
    if (overCapacityEvents.length) {
      await connection.rollback();
      const ev = overCapacityEvents[0];
      return res.status(409).json({
        error: `Cannot reduce capacity to ${maxCapacity}. Event "${ev.event_name}" currently expects ${ev.max_participants} attendees.`,
      });
    }

    await connection.execute(
      'UPDATE venues SET venue_name = ?, location = ?, description = ?, max_capacity = ? WHERE venue_id = ?',
      [venueName, location, description, maxCapacity, venueId]
    );

    if (venueName !== existing.venue_name) {
      await connection.execute('UPDATE events SET venue = ? WHERE venue_id = ?', [venueName, venueId]);
    }

    await connection.commit();
    return res.json({
      venue: {
        venue_id: venueId,
        venue_name: venueName,
        location,
        description,
        max_capacity: maxCapacity,
      },
    });
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A venue with this name already exists.' });
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function deleteVenue(req, res, next) {
  try {
    const venueId = sanitizeText(req.params.id || '', 50);
    if (!venueId) {
      return res.status(400).json({ error: 'Valid venue ID is required.' });
    }

    const [assigned] = await pool.execute(
      'SELECT event_id, event_name FROM events WHERE venue_id = ? LIMIT 1',
      [venueId]
    );
    if (assigned.length) {
      return res.status(409).json({
        error: `Cannot delete venue because it is currently assigned to "${assigned[0].event_name}". Reassign or delete the event first.`,
      });
    }

    const [result] = await pool.execute('DELETE FROM venues WHERE venue_id = ?', [venueId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Venue not found.' });
    }

    return res.json({ message: 'Venue deleted successfully.', venue_id: venueId });
  } catch (err) {
    return next(err);
  }
}
