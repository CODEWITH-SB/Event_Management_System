import pool from '../config/db.js';

/**
 * Automatically marks tasks as 'completed' once their scheduled end_time <= UTC_TIMESTAMP().
 * Never marks tasks completed before their scheduled end_time.
 */
export async function syncAutomaticTaskStatuses() {
  const [res] = await pool.execute(
    `UPDATE task_assignments
     SET status = 'completed'
     WHERE status IN ('pending', 'in_progress', 'Assigned', 'In Progress', 'Pending')
       AND end_time <= UTC_TIMESTAMP()`
  );
  return { completedTasksCount: res.affectedRows || 0 };
}
