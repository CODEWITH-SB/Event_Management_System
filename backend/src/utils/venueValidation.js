export const MIN_VENUE_COOLDOWN_MS = 5 * 60 * 1000;

function formatDateTimeShort(date) {
  return new Date(date).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function hasVenueCooldownConflict(newStartMs, newEndMs, existingStartMs, existingEndMs) {
  const fitsAfter = newStartMs >= existingEndMs + MIN_VENUE_COOLDOWN_MS;
  const fitsBefore = existingStartMs >= newEndMs + MIN_VENUE_COOLDOWN_MS;
  return !fitsAfter && !fitsBefore;
}

export async function ensureVenueAvailableAndFitsCapacity(
  connection,
  venueId,
  startDate,
  endDate,
  expectedAttendees,
  { excludeEventId = null, skipAvailabilityCheck = false } = {}
) {
  // Lock venue row to prevent concurrent double-booking race conditions
  const [venueRows] = await connection.execute(
    'SELECT venue_id, venue_name, location, max_capacity FROM venues WHERE venue_id = ? FOR UPDATE',
    [venueId]
  );
  if (!venueRows.length) {
    const err = new Error('Selected venue does not exist.');
    err.statusCode = 404;
    throw err;
  }
  const venue = venueRows[0];

  if (Number(expectedAttendees) > Number(venue.max_capacity)) {
    const err = new Error(
      `Venue capacity exceeded. This venue can accommodate a maximum of ${venue.max_capacity} people.`
    );
    err.statusCode = 400;
    throw err;
  }

  if (skipAvailabilityCheck) {
    return venue;
  }

  const newStartMs = new Date(startDate).getTime();
  const newEndMs = new Date(endDate).getTime();

  const [bookings] = await connection.execute(
    `SELECT event_id, event_name, event_start, event_end
     FROM events
     WHERE venue_id = ? AND status <> 'Cancelled'
     ORDER BY event_start ASC
     FOR UPDATE`,
    [venueId]
  );

  for (const booking of bookings) {
    if (excludeEventId && Number(booking.event_id) === Number(excludeEventId)) {
      continue;
    }

    const exStartMs = new Date(booking.event_start).getTime();
    const exEndMs = new Date(booking.event_end).getTime();

    if (hasVenueCooldownConflict(newStartMs, newEndMs, exStartMs, exEndMs)) {
      const nextAvail = new Date(exEndMs + MIN_VENUE_COOLDOWN_MS);
      const err = new Error(
        newStartMs < exEndMs + MIN_VENUE_COOLDOWN_MS && newEndMs > exStartMs
          ? `Venue "${venue.venue_name}" is unavailable. It is booked for "${booking.event_name}" (${formatDateTimeShort(exStartMs)}–${formatDateTimeShort(exEndMs)}). A 5-minute cooldown is required; next available at ${formatDateTimeShort(nextAvail)}.`
          : `Venue "${venue.venue_name}" is unavailable. "${booking.event_name}" starts at ${formatDateTimeShort(exStartMs)} and requires a 5-minute buffer beforehand.`
      );
      err.statusCode = 409;
      throw err;
    }
  }

  return venue;
}
