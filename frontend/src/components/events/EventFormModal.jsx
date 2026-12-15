import { useEffect, useState } from 'react';
import Modal from '../common/Modal';

function toLocalDateTimeInput(value) {
  if (!value) return '2026-12-30T10:00';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '2026-12-30T10:00';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

const DEFAULT_FORM = {
  event_name: '',
  event_start: '2026-12-30T10:00',
  venue: '',
  registration_fee: 0,
  max_participants: 100,
};

export default function EventFormModal({ isOpen, initialEvent, onClose, onSubmit }) {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialEvent) {
      setForm({
        event_name: initialEvent.event_name || initialEvent.title || '',
        event_start: toLocalDateTimeInput(initialEvent.event_start),
        venue: initialEvent.venue || '',
        registration_fee: initialEvent.registration_fee ?? 0,
        max_participants: initialEvent.max_participants || initialEvent.capacity || 100,
      });
    } else {
      setForm(DEFAULT_FORM);
    }
    setError('');
  }, [initialEvent, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.event_name.trim() || !form.venue.trim() || !form.event_start) {
      setError('Please fill in event name, start date/time, and venue.');
      return;
    }
    if (Number(form.registration_fee) < 0) {
      setError('Registration fee must be 0 or greater.');
      return;
    }
    if (Number(form.max_participants) < 1) {
      setError('Max participants must be at least 1.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        event_name: form.event_name.trim(),
        event_start: new Date(form.event_start).toISOString(),
        venue: form.venue.trim(),
        registration_fee: Number(form.registration_fee),
        max_participants: Number(form.max_participants),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save event.');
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
          <label className="form-label" htmlFor="event-venue">
            Venue
          </label>
          <input
            id="event-venue"
            name="venue"
            className="form-control"
            value={form.venue}
            onChange={handleChange}
            placeholder="e.g., Main Auditorium, Block A"
          />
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
              Max Participants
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

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialEvent ? 'Save Changes' : 'Create Event'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
