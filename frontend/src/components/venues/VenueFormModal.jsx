import { useEffect, useState } from 'react';
import { useNotification } from '../../context/NotificationContext';
import Modal from '../common/Modal';

const DEFAULT_VENUE_FORM = {
  venue_name: '',
  max_capacity: 100,
  location: '',
  description: '',
};

export default function VenueFormModal({ isOpen, initialVenue, onClose, onSubmit }) {
  const { notifyError } = useNotification();
  const [form, setForm] = useState(DEFAULT_VENUE_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialVenue) {
      setForm({
        venue_name: initialVenue.venue_name || '',
        max_capacity: initialVenue.max_capacity ?? 100,
        location: initialVenue.location || '',
        description: initialVenue.description || '',
      });
    } else {
      setForm(DEFAULT_VENUE_FORM);
    }
    setError('');
  }, [initialVenue, isOpen]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.venue_name.trim()) {
      const msg = 'Venue name is required.';
      setError(msg);
      notifyError(msg, 'Invalid Venue Input');
      return;
    }
    if (Number(form.max_capacity) < 1) {
      const msg = 'Maximum capacity must be at least 1.';
      setError(msg);
      notifyError(msg, 'Invalid Venue Input');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        venue_name: form.venue_name.trim(),
        max_capacity: Number(form.max_capacity),
        location: form.location.trim() || null,
        description: form.description.trim() || null,
      });
      onClose();
    } catch (err) {
      const msg = err.message || 'Failed to save venue.';
      setError(msg);
      notifyError(msg, 'Venue Save Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={initialVenue ? `Edit Venue (${initialVenue.venue_id})` : 'Add New Venue'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {error && <div className="notice-banner notice-warning">{error}</div>}

        <div className="form-group">
          <label className="form-label" htmlFor="venue-name">
            Venue Name
          </label>
          <input
            id="venue-name"
            name="venue_name"
            className="form-control"
            value={form.venue_name}
            onChange={handleChange}
            placeholder="e.g., Conference Room B"
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="venue-cap">
              Maximum Capacity
            </label>
            <input
              id="venue-cap"
              name="max_capacity"
              type="number"
              min="1"
              className="form-control"
              value={form.max_capacity}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="venue-loc">
              Location
            </label>
            <input
              id="venue-loc"
              name="location"
              className="form-control"
              value={form.location}
              onChange={handleChange}
              placeholder="e.g., Block B, 3rd Floor"
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="venue-desc">
            Description (Optional)
          </label>
          <textarea
            id="venue-desc"
            name="description"
            rows="2"
            className="form-control"
            value={form.description}
            onChange={handleChange}
            placeholder="AV setup, seating layout, or accessibility notes..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : initialVenue ? 'Save Venue' : 'Add Venue'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
