/**
 * Smart Volunteer Scheduling & Availability Validation Helpers.
 *
 * Rules:
 * 1. A volunteer can be assigned multiple tasks within the same event or across different events.
 * 2. A minimum 5-minute gap is required between any two tasks for the same volunteer:
 *    newTask.startTime >= existingTask.endTime + 5 minutes
 *    OR existingTask.startTime >= newTask.endTime + 5 minutes.
 * 3. Row-level locking (FOR UPDATE) on volunteers prevents concurrent double-booking.
 */

export const MIN_TASK_GAP_MS = 5 * 60 * 1000;

function formatTimeShort(date) {
  return new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export async function ensureVolunteerScheduleAvailable(
  connection,
  volunteerId,
  targetEventId,
  newStart,
  newEnd,
  excludeAssignmentId = null
) {
  // Lock volunteer row to prevent race conditions when two Admins assign simultaneously
  const [volRows] = await connection.execute(
    'SELECT volunteer_id, name FROM volunteers WHERE volunteer_id = ? FOR UPDATE',
    [volunteerId]
  );
  if (!volRows.length) {
    const err = new Error('Volunteer not found.');
    err.statusCode = 404;
    throw err;
  }

  const newStartMs = new Date(newStart).getTime();
  const newEndMs = new Date(newEnd).getTime();
  if (Number.isNaN(newStartMs) || Number.isNaN(newEndMs) || newEndMs <= newStartMs) {
    const err = new Error('Task end time must be later than start time.');
    err.statusCode = 400;
    throw err;
  }

  const [assignments] = await connection.execute(
    `SELECT ta.assignment_id, ta.task_id, ta.event_id, t.task_name, e.event_name,
            ta.start_time, ta.end_time, ta.status
     FROM task_assignments ta
     INNER JOIN tasks t ON ta.task_id = t.task_id
     INNER JOIN events e ON ta.event_id = e.event_id
     WHERE ta.volunteer_id = ?
     ORDER BY ta.start_time ASC
     FOR UPDATE`,
    [volunteerId]
  );

  for (const existing of assignments) {
    if (excludeAssignmentId && existing.assignment_id === excludeAssignmentId) {
      continue;
    }

    const exStartMs = new Date(existing.start_time).getTime();
    const exEndMs = new Date(existing.end_time).getTime();

    const fitsAfter = newStartMs >= exEndMs + MIN_TASK_GAP_MS;
    const fitsBefore = exStartMs >= newEndMs + MIN_TASK_GAP_MS;

    if (!fitsAfter && !fitsBefore) {
      const nextAvail = new Date(exEndMs + MIN_TASK_GAP_MS);
      const err = new Error(
        newStartMs < exEndMs + MIN_TASK_GAP_MS && newEndMs > exStartMs
          ? `Volunteer is unavailable. The conflicting task ("${existing.task_name}" in ${existing.event_name}) runs ${formatTimeShort(exStartMs)}–${formatTimeShort(exEndMs)}. A minimum 5-minute gap is required. The next available time is ${formatTimeShort(nextAvail)}.`
          : `Volunteer is unavailable. The next scheduled task ("${existing.task_name}" in ${existing.event_name}) starts at ${formatTimeShort(exStartMs)}. A minimum 5-minute gap is required before it.`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  // Ensure single event_volunteers link for (targetEventId, volunteerId)
  await connection.execute(
    'INSERT IGNORE INTO event_volunteers (event_id, volunteer_id) VALUES (?, ?)',
    [targetEventId, volunteerId]
  );
}

export async function cleanupEventVolunteerIfNoTasks(connection, eventId, volunteerId) {
  const [[row]] = await connection.execute(
    'SELECT COUNT(*) AS remaining FROM task_assignments WHERE event_id = ? AND volunteer_id = ?',
    [eventId, volunteerId]
  );

  if (Number(row.remaining || 0) === 0) {
    await connection.execute(
      'DELETE FROM event_volunteers WHERE event_id = ? AND volunteer_id = ?',
      [eventId, volunteerId]
    );
    return true;
  }
  return false;
}
