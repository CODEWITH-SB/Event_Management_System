import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/apiClient';
import { useNotification } from '../../context/NotificationContext';
import Modal from '../common/Modal';

function toLocalDateTimeInput(value, fallback = '2026-12-30T10:00') {
  if (!value) return fallback;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const DEFAULT_FORM = {
  event_name: '',
  event_start: '2026-12-30T10:00',
  event_end: '2026-12-30T13:00',
  venue_id: '',
  registration_fee: 0,
  max_participants: 100,
  status: 'Auto',
};

export default function EventFormModal({
  isOpen,
  initialEvent,
  existingEvents = [],
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [availableVenues, setAvailableVenues] = useState([]);
  const [loadingVenues, setLoadingVenues] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialEvent) {
      setForm({
        event_name: initialEvent.event_name || initialEvent.title || '',
        event_start: toLocalDateTimeInput(initialEvent.event_start, '2026-12-30T10:00'),
        event_end: toLocalDateTimeInput(initialEvent.event_end, '2026-12-30T13:00'),
        venue_id: initialEvent.venue_id || '',
        registration_fee: initialEvent.registration_fee ?? 0,
        max_participants: initialEvent.max_participants || initialEvent.capacity || 100,
        status: initialEvent.status_overridden ? initialEvent.status : 'Auto',
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError('');
  }, [initialEvent, isOpen]);

  // Refresh available venues whenever modal opens or event start/end date-times change
  useEffect(() => {
    if (!isOpen) return;
    const startObj = new Date(form.event_start);
    const endObj = new Date(form.event_end);
    if (Number.isNaN(startObj.getTime()) || Number.isNaN(endObj.getTime()) || endObj <= startObj) {
      setAvailableVenues([]);
      return;
    }

    let active = true;
    setLoadingVenues(true);
    const params = new URLSearchParams({
      start: startObj.toISOString(),
      end: endObj.toISOString(),
    });
    if (initialEvent?.event_id) {
      params.set('excludeEventId', String(initialEvent.event_id));
    }

    apiRequest(`/venues/available?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        const list = res.venues || [];
        setAvailableVenues(list);
        setForm((prev) => {
          const stillValid = list.some((v) => v.venue_id === prev.venue_id);
          return {
            ...prev,
            venue_id: stillValid ? prev.venue_id : list[0]?.venue_id || '',
          };
        });
      })
      .catch(() => {
        if (active) setAvailableVenues([]);
      })
      .finally(() => {
        if (active) setLoadingVenues(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, form.event_start, form.event_end, initialEvent?.event_id]);

  const selectedVenue = availableVenues.find((v) => v.venue_id === form.venue_id) || null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const { notifyError } = useNotification();
  const handleSubmit = async (e) => {
    e.preventDefault();
    const failValidation = (msg) => {
      setError(msg);
      notifyError(msg, 'Invalid Event Input');
    };
    if (!form.event_name.trim() || !form.event_start || !form.event_end) {
      failValidation('Please fill in event name, start date/time, and end date/time.');
      return;
    }

    const normalizedInputName = form.event_name.trim().toLowerCase();
    const isDuplicateName = existingEvents.some(
      (ev) =>
        ev.event_id !== initialEvent?.event_id &&
        String(ev.event_name || '')
          .trim()
          .toLowerCase() === normalizedInputName
    );
    if (isDuplicateName) {
      failValidation('An event with this name already exists.');
      return;
    }

    const startObj = new Date(form.event_start);
    const endObj = new Date(form.event_end);
    if (Number.isNaN(startObj.getTime()) || Number.isNaN(endObj.getTime())) {
      failValidation('Please provide valid start and end date/time values.');
      return;
    }
    if (endObj <= startObj) {
      failValidation('End date/time must be later than start date/time.');
      return;
    }
    if (!form.venue_id) {
      failValidation('Please select an available venue.');
      return;
    }
    if (Number(form.registration_fee) < 0) {
      failValidation('Registration fee must be 0 or greater.');
      return;
    }
    if (Number(form.max_participants) < 1) {
      failValidation('Expected attendees must be at least 1.');
      return;
    }
    if (selectedVenue && Number(form.max_participants) > Number(selectedVenue.max_capacity)) {
      failValidation(
        `Venue capacity exceeded. This venue can accommodate a maximum of ${selectedVenue.max_capacity} people.`
      );
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        event_name: form.event_name.trim(),
        event_start: startObj.toISOString(),
        event_end: endObj.toISOString(),
        venue_id: form.venue_id,
        registration_fee: Number(form.registration_fee),
        max_participants: Number(form.max_participants),
        status: form.status,
      });
      onClose();
    } catch (err) {
      const msg = err.message || 'Failed to save event.';
      setError(msg);
      notifyError(msg, 'Event Save Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={initialEvent ? 'Edit Event' : 'Create New Event'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {error && <div className="notice-banner notice-warning">{error}</div>}

        <div className="form-group">
          <label className="form-label" htmlFor="event-name">
            Event Name
          </label>
          <input
            id="event-name"
            name="event_name"
            className="form-control"
            value={form.event_name}
            onChange={handleChange}
            placeholder="e.g., Annual University Tech Symposium"
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="event-start">
              Start Date &amp; Time
            </label>
            <input
              id="event-start"
              name="event_start"
              type="datetime-local"
              className="form-control"
              value={form.event_start}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="event-end">
              End Date &amp; Time
            </label>
            <input
              id="event-end"
              name="event_end"
              type="datetime-local"
              className="form-control"
              value={form.event_end}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="event-venue">
            Available Venue (includes 5-min cooldown)
          </label>
          {loadingVenues ? (
            <div className="form-control">Checking venue availability...</div>
          ) : availableVenues.length === 0 ? (
            <div className="notice-banner notice-warning">
              No venues are available for this date and time (or within the 5-minute cooldown).
              Please choose a different schedule or add a venue.
            </div>
          ) : (
            <select
              id="event-venue"
              name="venue_id"
              className="form-control"
              value={form.venue_id}
              onChange={handleChange}
            >
              {availableVenues.map((v) => (
                <option key={v.venue_id} value={v.venue_id}>
                  {v.venue_name} — Capacity: {v.max_capacity}
                </option>
              ))}
            </select>
          )}
          {selectedVenue && (
            <small style={{ color: 'var(--color-text-secondary)', fontSize: '0.78rem' }}>
              Maximum Capacity: <strong>{selectedVenue.max_capacity} people</strong>
              {selectedVenue.location ? ` • Location: ${selectedVenue.location}` : ''}
            </small>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="event-fee">
              Registration Fee ($)
            </label>
            <input
              id="event-fee"
              name="registration_fee"
              type="number"
              min="0"
              step="0.01"
              className="form-control"
              value={form.registration_fee}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="event-capacity">
              Expected Attendees / Max Seats
            </label>
            <input
              id="event-capacity"
              name="max_participants"
              type="number"
              min="1"
              className="form-control"
              value={form.max_participants}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="event-status">
            Status Management
          </label>
          <select
            id="event-status"
            name="status"
            className="form-control"
            value={form.status}
            onChange={handleChange}
          >
            <option value="Auto">Automatic (Based on Start &amp; End Time)</option>
            <option value="Upcoming">Manual: Upcoming</option>
            <option value="Ongoing">Manual: Ongoing</option>
            <option value="Completed">Manual: Completed</option>
            <option value="Cancelled">Manual: Cancelled</option>
          </select>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || availableVenues.length === 0}
          >
            {submitting ? 'Saving...' : initialEvent ? 'Save Changes' : 'Create Event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
