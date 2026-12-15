import crypto from 'node:crypto';
import pool from '../config/db.js';

const VALID_REGISTRATION_STATUSES = ['pending', 'confirmed', 'cancelled'];

export async function getRegistrations(req, res, next) {
  try {
    const isAdmin = req.user.role === 'Admin';
    const isVolunteer = req.user.role === 'Volunteer';

    let query = `
      SELECT
        r.registration_id,
        r.participant_id,
        r.event_id,
        r.registration_date,
        r.status,
        p.name AS participant_name,
        p.email AS participant_email,
        p.student_id,
        p.department,
        e.event_name,
        e.event_start,
        e.venue,
        e.registration_fee,
        att.status AS attendance_status,
        att.check_in_time,
        tx.payment_method,
        tx.transaction_reference,
        tx.payment_status,
        COALESCE(tx.amount, e.registration_fee) AS payment_amount,
        tx.amount AS paid_amount
      FROM registrations r
      INNER JOIN participants p ON r.participant_id = p.participant_id
      INNER JOIN events e ON r.event_id = e.event_id
      LEFT JOIN attendance att ON r.registration_id = att.registration_id
      LEFT JOIN transactions tx ON tx.transaction_id = (
        SELECT MAX(t2.transaction_id)
        FROM transactions t2
        WHERE t2.registration_id = r.registration_id
      )
    `;
    const params = [];

    if (!isAdmin && !isVolunteer) {
      query += ' WHERE r.participant_id = ?';
      params.push(req.user.id);
    }

    query += ' ORDER BY r.registration_date DESC, r.registration_id DESC';

    const [rows] = await pool.execute(query, params);
    return res.json({ registrations: rows });
  } catch (err) {
    return next(err);
  }
}

export async function registerForEvent(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const eventId = Number(req.body.event_id);
    const participantId =
      req.user.role === 'Admin' && req.body.participant_id
        ? Number(req.body.participant_id)
        : req.user.id;

    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Valid event_id is required.' });
    }

    await connection.beginTransaction();

    const [eventRows] = await connection.execute(
      'SELECT event_id, event_name, event_start, event_end, status, max_participants, registration_fee FROM events WHERE event_id = ? FOR UPDATE',
      [eventId]
    );
    if (!eventRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Event not found.' });
    }
    const event = eventRows[0];

    if (event.status === 'Completed' || event.status === 'Cancelled' || new Date(event.event_end) <= new Date()) {
      await connection.rollback();
      return res.status(400).json({ error: `Registration is closed (${event.status} event).` });
    }

    const [existingRows] = await connection.execute(
      'SELECT registration_id, status FROM registrations WHERE participant_id = ? AND event_id = ? LIMIT 1',
      [participantId, eventId]
    );

    if (existingRows.length && existingRows[0].status !== 'cancelled') {
      await connection.rollback();
      return res.status(409).json({ error: 'You are already registered for this event.' });
    }

    const [countRows] = await connection.execute(
      "SELECT COUNT(*) AS active_count FROM registrations WHERE event_id = ? AND status <> 'cancelled'",
      [eventId]
    );
    if (Number(countRows[0].active_count) >= Number(event.max_participants)) {
      await connection.rollback();
      return res.status(400).json({ error: 'This event has reached full capacity.' });
    }

    const fee = Number(event.registration_fee || 0);
    // Paid events remain 'pending' until payment is verified by Admin or signed gateway webhook
    const targetStatus = fee === 0 ? 'confirmed' : 'pending';
    let registrationId;

    if (existingRows.length && existingRows[0].status === 'cancelled') {
      registrationId = existingRows[0].registration_id;
      await connection.execute(
        'UPDATE registrations SET status = ?, registration_date = NOW(6) WHERE registration_id = ?',
        [targetStatus, registrationId]
      );
    } else {
      const [insertRes] = await connection.execute(
        'INSERT INTO registrations (participant_id, event_id, status) VALUES (?, ?, ?)',
        [participantId, eventId, targetStatus]
      );
      registrationId = insertRes.insertId;
    }

    await connection.commit();

    const [created] = await pool.execute(
      `SELECT r.*, p.name AS participant_name, p.email AS participant_email, p.student_id, p.department,
              e.event_name, e.event_start, e.venue, e.registration_fee
       FROM registrations r
       INNER JOIN participants p ON r.participant_id = p.participant_id
       INNER JOIN events e ON r.event_id = e.event_id
       WHERE r.registration_id = ?`,
      [registrationId]
    );

    return res.status(201).json({
      message: 'Registration completed successfully.',
      registration: created[0],
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function cancelRegistration(req, res, next) {
  try {
    const registrationId = Number(req.params.id);
    if (!Number.isInteger(registrationId) || registrationId <= 0) {
      return res.status(400).json({ error: 'Invalid registration ID.' });
    }

    const [rows] = await pool.execute(
      'SELECT registration_id, participant_id, status FROM registrations WHERE registration_id = ?',
      [registrationId]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    const reg = rows[0];
    if (req.user.role !== 'Admin' && reg.participant_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only cancel your own registrations.' });
    }

    await pool.execute("UPDATE registrations SET status = 'cancelled' WHERE registration_id = ?", [
      registrationId,
    ]);

    return res.json({
      message: 'Registration cancelled successfully.',
      registration_id: registrationId,
      status: 'cancelled',
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateRegistrationStatus(req, res, next) {
  try {
    const registrationId = Number(req.params.id);
    const status = String(req.body.status || '').toLowerCase();

    if (!Number.isInteger(registrationId) || registrationId <= 0) {
      return res.status(400).json({ error: 'Invalid registration ID.' });
    }
    if (!VALID_REGISTRATION_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Status must be one of: ${VALID_REGISTRATION_STATUSES.join(', ')}.`,
      });
    }

    const [result] = await pool.execute(
      'UPDATE registrations SET status = ? WHERE registration_id = ?',
      [status, registrationId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    return res.json({ registration_id: registrationId, status });
  } catch (err) {
    return next(err);
  }
}

export async function recordAttendance(req, res, next) {
  try {
    const registrationId = Number(req.params.id);
    const status = req.body.status ? String(req.body.status).trim() : 'present';

    if (!Number.isInteger(registrationId) || registrationId <= 0) {
      return res.status(400).json({ error: 'Invalid registration ID.' });
    }

    const [regRows] = await pool.execute(
      'SELECT registration_id FROM registrations WHERE registration_id = ?',
      [registrationId]
    );
    if (!regRows.length) {
      return res.status(404).json({ error: 'Registration not found.' });
    }

    await pool.execute(
      `INSERT INTO attendance (registration_id, check_in_time, status)
       VALUES (?, NOW(6), ?)
       ON DUPLICATE KEY UPDATE check_in_time = NOW(6), status = VALUES(status)`,
      [registrationId, status]
    );

    return res.json({
      message: 'Attendance recorded.',
      registration_id: registrationId,
      status,
    });
  } catch (err) {
    return next(err);
  }
}
