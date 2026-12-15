import pool from '../config/db.js';
import { syncAutomaticTaskStatuses } from './taskStatusService.js';

export const VALID_EVENT_STATUSES = ['Upcoming', 'Ongoing', 'Completed', 'Cancelled'];

/**
 * Automatically transitions non-overridden events based on UTC_TIMESTAMP().
 * Manual statuses (status_overridden = 1) and Cancelled/Completed events are never overwritten.
 */
export async function syncAutomaticEventStatuses() {
  const [completedRes] = await pool.execute(
    `UPDATE events
     SET status = 'Completed'
     WHERE status_overridden = 0
       AND status NOT IN ('Completed', 'Cancelled')
       AND event_end <= UTC_TIMESTAMP()`
  );

  const [ongoingRes] = await pool.execute(
    `UPDATE events
     SET status = 'Ongoing'
     WHERE status_overridden = 0
       AND status = 'Upcoming'
       AND event_start <= UTC_TIMESTAMP()
       AND event_end > UTC_TIMESTAMP()`
  );

  return {
    completedCount: completedRes.affectedRows || 0,
    ongoingCount: ongoingRes.affectedRows || 0,
  };
}

export function startEventStatusScheduler(intervalMs = 30_000) {
  const runAll = () =>
    Promise.all([syncAutomaticEventStatuses(), syncAutomaticTaskStatuses()]).catch((err) => {
      console.warn('Scheduled status sync failed:', err.message);
    });

  runAll();

  const timer = setInterval(runAll, intervalMs);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  return timer;
}
