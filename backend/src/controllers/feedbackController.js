import pool from '../config/db.js';

export async function getFeedback(req, res, next) {
  try {
    const eventId = req.query.eventId ? Number(req.query.eventId) : null;

    let query = `
      SELECT
        f.feedback_id,
        f.registration_id,
        f.rating,
        f.comments,
        r.event_id,
        r.participant_id,
        r.registration_date,
        e.event_name,
        p.name AS participant_name,
        p.department
      FROM feedback f
      INNER JOIN registrations r ON f.registration_id = r.registration_id
      INNER JOIN events e ON r.event_id = e.event_id
      INNER JOIN participants p ON r.participant_id = p.participant_id
    `;
    const params = [];

    if (eventId && Number.isInteger(eventId) && eventId > 0) {
      query += ' WHERE r.event_id = ?';
      params.push(eventId);
    }

    query += ' ORDER BY f.feedback_id DESC';

    const [rows] = await pool.execute(query, params);

    const [eventStats] = await pool.execute(
      `SELECT
        e.event_id,
        e.event_name,
        COUNT(f.feedback_id) AS review_count,
        ROUND(AVG(f.rating), 2) AS avg_rating
       FROM events e
       LEFT JOIN registrations r ON e.event_id = r.event_id
       LEFT JOIN feedback f ON r.registration_id = f.registration_id
       GROUP BY e.event_id, e.event_name
       ORDER BY e.event_start ASC`
    );

    const overallAverage = rows.length
      ? Number((rows.reduce((sum, item) => sum + Number(item.rating), 0) / rows.length).toFixed(2))
      : 0;

    return res.json({
      feedback: rows,
      overall_average: overallAverage,
      total_reviews: rows.length,
      event_ratings: eventStats.map((s) => ({
        ...s,
        review_count: Number(s.review_count || 0),
        avg_rating: s.avg_rating !== null ? Number(s.avg_rating) : 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function submitFeedback(req, res, next) {
  try {
    const { event_id, registration_id, rating, comments } = req.body;
    const numericRating = Number(rating);

    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    }
    if (!comments || !String(comments).trim()) {
      return res.status(400).json({ error: 'Feedback comment is required.' });
    }

    let targetRegistrationId = registration_id ? Number(registration_id) : null;

    if (!targetRegistrationId) {
      const numericEventId = Number(event_id);
      if (!Number.isInteger(numericEventId) || numericEventId <= 0) {
        return res.status(400).json({ error: 'Either registration_id or event_id is required.' });
      }

      const [regRows] = await pool.execute(
        `SELECT registration_id
         FROM registrations
         WHERE participant_id = ? AND event_id = ? AND status <> 'cancelled'
         LIMIT 1`,
        [req.user.id, numericEventId]
      );

      if (!regRows.length) {
        return res.status(400).json({
          error: 'You must be registered for this event before submitting feedback.',
        });
      }
      targetRegistrationId = regRows[0].registration_id;
    } else if (req.user.role !== 'Admin') {
      const [ownerRows] = await pool.execute(
        'SELECT participant_id FROM registrations WHERE registration_id = ? LIMIT 1',
        [targetRegistrationId]
      );
      if (!ownerRows.length || ownerRows[0].participant_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only submit feedback for your own registration.' });
      }
    }

    const [existing] = await pool.execute(
      'SELECT feedback_id FROM feedback WHERE registration_id = ? LIMIT 1',
      [targetRegistrationId]
    );
    if (existing.length) {
      return res.status(409).json({
        error: 'Feedback has already been submitted for this registration.',
      });
    }

    const [insertRes] = await pool.execute(
      'INSERT INTO feedback (registration_id, rating, comments) VALUES (?, ?, ?)',
      [targetRegistrationId, numericRating, String(comments).trim()]
    );

    const [createdRows] = await pool.execute(
      `SELECT f.feedback_id, f.registration_id, f.rating, f.comments,
              r.event_id, r.participant_id, r.registration_date,
              e.event_name, p.name AS participant_name, p.department
       FROM feedback f
       INNER JOIN registrations r ON f.registration_id = r.registration_id
       INNER JOIN events e ON r.event_id = e.event_id
       INNER JOIN participants p ON r.participant_id = p.participant_id
       WHERE f.feedback_id = ?`,
      [insertRes.insertId]
    );

    return res.status(201).json({
      message: 'Feedback submitted successfully.',
      feedback: createdRows[0],
    });
  } catch (err) {
    return next(err);
  }
}
