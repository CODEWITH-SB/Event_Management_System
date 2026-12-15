import pool from '../config/db.js';

const VALID_TASK_STATUSES = ['pending', 'in_progress', 'completed', 'Pending', 'In Progress', 'Completed'];

function toMysqlDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export async function getTasks(req, res, next) {
  try {
    const eventId = req.query.eventId ? Number(req.query.eventId) : null;

    let query = `
      SELECT
        t.task_id,
        t.event_id,
        t.task_name,
        t.description,
        e.event_name,
        e.event_start,
        ta.assignment_id,
        ta.volunteer_id,
        v.name AS volunteer_name,
        v.email AS volunteer_email,
        ta.start_time,
        ta.end_time,
        COALESCE(ta.status, 'pending') AS status
      FROM tasks t
      INNER JOIN events e ON t.event_id = e.event_id
      LEFT JOIN task_assignments ta ON t.task_id = ta.task_id AND t.event_id = ta.event_id
      LEFT JOIN volunteers v ON ta.volunteer_id = v.volunteer_id
    `;
    const params = [];

    if (eventId && Number.isInteger(eventId) && eventId > 0) {
      query += ' WHERE t.event_id = ?';
      params.push(eventId);
    }

    query += ' ORDER BY t.task_id DESC, ta.assignment_id DESC';

    const [rows] = await pool.execute(query, params);
    return res.json({ tasks: rows });
  } catch (err) {
    return next(err);
  }
}

export async function createTask(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const {
      event_id,
      task_name,
      description,
      volunteer_id,
      start_time,
      end_time,
      status = 'pending',
    } = req.body;

    const eventId = Number(event_id);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return res.status(400).json({ error: 'Valid event_id is required.' });
    }
    if (!task_name || !String(task_name).trim()) {
      return res.status(400).json({ error: 'Task name is required.' });
    }

    await connection.beginTransaction();

    const [eventRows] = await connection.execute(
      'SELECT event_id, event_start FROM events WHERE event_id = ?',
      [eventId]
    );
    if (!eventRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Event not found.' });
    }

    const [taskRes] = await connection.execute(
      'INSERT INTO tasks (event_id, task_name, description) VALUES (?, ?, ?)',
      [eventId, String(task_name).trim(), description ? String(description).trim() : null]
    );
    const taskId = taskRes.insertId;

    if (volunteer_id) {
      const volId = Number(volunteer_id);
      if (!Number.isInteger(volId) || volId <= 0) {
        await connection.rollback();
        return res.status(400).json({ error: 'Invalid volunteer_id.' });
      }

      const [volRows] = await connection.execute(
        'SELECT volunteer_id FROM volunteers WHERE volunteer_id = ?',
        [volId]
      );
      if (!volRows.length) {
        await connection.rollback();
        return res.status(404).json({ error: 'Volunteer not found.' });
      }

      const defaultStart = new Date(eventRows[0].event_start || Date.now());
      const defaultEnd = new Date(defaultStart.getTime() + 2 * 60 * 60 * 1000);

      const startSql = start_time
        ? toMysqlDateTime(start_time)
        : toMysqlDateTime(defaultStart);
      const endSql = end_time ? toMysqlDateTime(end_time) : toMysqlDateTime(defaultEnd);

      if (!startSql || !endSql || new Date(endSql) <= new Date(startSql)) {
        await connection.rollback();
        return res.status(400).json({
          error: 'Assignment end_time must be after start_time.',
        });
      }

      await connection.execute(
        'INSERT IGNORE INTO event_volunteers (event_id, volunteer_id) VALUES (?, ?)',
        [eventId, volId]
      );

      await connection.execute(
        `INSERT INTO task_assignments (task_id, event_id, volunteer_id, start_time, end_time, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [taskId, eventId, volId, startSql, endSql, String(status).trim()]
      );
    }

    await connection.commit();

    const [createdRows] = await pool.execute(
      `SELECT
        t.task_id, t.event_id, t.task_name, t.description,
        e.event_name, e.event_start,
        ta.assignment_id, ta.volunteer_id,
        v.name AS volunteer_name, v.email AS volunteer_email,
        ta.start_time, ta.end_time, COALESCE(ta.status, 'pending') AS status
       FROM tasks t
       INNER JOIN events e ON t.event_id = e.event_id
       LEFT JOIN task_assignments ta ON t.task_id = ta.task_id AND t.event_id = ta.event_id
       LEFT JOIN volunteers v ON ta.volunteer_id = v.volunteer_id
       WHERE t.task_id = ?`,
      [taskId]
    );

    return res.status(201).json({ task: createdRows[0] });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function assignTask(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const taskId = Number(req.params.id);
    const volunteerId = Number(req.body.volunteer_id);
    const { start_time, end_time, status = 'pending' } = req.body;

    if (!Number.isInteger(taskId) || taskId <= 0 || !Number.isInteger(volunteerId) || volunteerId <= 0) {
      return res.status(400).json({ error: 'Valid task ID and volunteer_id are required.' });
    }

    await connection.beginTransaction();

    const [taskRows] = await connection.execute(
      'SELECT t.task_id, t.event_id, e.event_start FROM tasks t INNER JOIN events e ON t.event_id = e.event_id WHERE t.task_id = ?',
      [taskId]
    );
    if (!taskRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Task not found.' });
    }

    const eventId = taskRows[0].event_id;
    const defaultStart = new Date(taskRows[0].event_start || Date.now());
    const defaultEnd = new Date(defaultStart.getTime() + 2 * 60 * 60 * 1000);
    const startSql = start_time ? toMysqlDateTime(start_time) : toMysqlDateTime(defaultStart);
    const endSql = end_time ? toMysqlDateTime(end_time) : toMysqlDateTime(defaultEnd);

    if (!startSql || !endSql || new Date(endSql) <= new Date(startSql)) {
      await connection.rollback();
      return res.status(400).json({ error: 'end_time must be after start_time.' });
    }

    await connection.execute(
      'INSERT IGNORE INTO event_volunteers (event_id, volunteer_id) VALUES (?, ?)',
      [eventId, volunteerId]
    );

    const [insertRes] = await connection.execute(
      `INSERT INTO task_assignments (task_id, event_id, volunteer_id, start_time, end_time, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [taskId, eventId, volunteerId, startSql, endSql, String(status).trim()]
    );

    await connection.commit();
    return res.status(201).json({
      message: 'Task assigned to volunteer.',
      assignment_id: insertRes.insertId,
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function updateAssignmentStatus(req, res, next) {
  try {
    const assignmentId = Number(req.params.assignmentId);
    const { status } = req.body;

    if (!Number.isInteger(assignmentId) || assignmentId <= 0) {
      return res.status(400).json({ error: 'Invalid assignment ID.' });
    }
    if (!status || !VALID_TASK_STATUSES.includes(String(status))) {
      return res.status(400).json({ error: 'Invalid task status value.' });
    }

    const [rows] = await pool.execute(
      'SELECT assignment_id, volunteer_id FROM task_assignments WHERE assignment_id = ?',
      [assignmentId]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Task assignment not found.' });
    }

    if (req.user.role === 'Volunteer' && rows[0].volunteer_id !== req.user.id) {
      return res.status(403).json({ error: 'Volunteers can only update their own assigned tasks.' });
    }

    await pool.execute('UPDATE task_assignments SET status = ? WHERE assignment_id = ?', [
      String(status).trim(),
      assignmentId,
    ]);

    return res.json({
      assignment_id: assignmentId,
      status: String(status).trim(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteTask(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const taskId = Number(req.params.id);
    if (!Number.isInteger(taskId) || taskId <= 0) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    await connection.beginTransaction();

    const [existing] = await connection.execute('SELECT task_id FROM tasks WHERE task_id = ?', [
      taskId,
    ]);
    if (!existing.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Task not found.' });
    }

    await connection.execute('DELETE FROM task_assignments WHERE task_id = ?', [taskId]);
    await connection.execute('DELETE FROM tasks WHERE task_id = ?', [taskId]);

    await connection.commit();
    return res.json({ message: 'Task deleted successfully.', task_id: taskId });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}
