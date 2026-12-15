import { useEffect, useState } from 'react';
import Modal from '../common/Modal';

export default function TaskFormModal({ isOpen, events, volunteers, onClose, onSubmit }) {
  const [taskName, setTaskName] = useState('');
  const [eventId, setEventId] = useState(events[0]?.event_id || '');
  const [volunteerId, setVolunteerId] = useState(volunteers[0]?.volunteer_id || '');
  const [startTime, setStartTime] = useState('2026-12-20T09:00');
  const [endTime, setEndTime] = useState('2026-12-20T12:00');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (events.length && !eventId) setEventId(events[0].event_id);
    if (volunteers.length && !volunteerId) setVolunteerId(volunteers[0].volunteer_id);
  }, [events, volunteers, eventId, volunteerId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!taskName.trim() || !eventId) {
      setError('Task name and event are required.');
      return;
    }
    if (volunteerId && new Date(endTime) <= new Date(startTime)) {
      setError('End time must be after start time.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        event_id: Number(eventId),
        task_name: taskName.trim(),
        description: description.trim() || null,
        volunteer_id: volunteerId ? Number(volunteerId) : null,
        start_time: volunteerId ? new Date(startTime).toISOString() : null,
        end_time: volunteerId ? new Date(endTime).toISOString() : null,
        status: 'pending',
      });
      setTaskName('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Create & Assign Task" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {error && <div className="notice-banner notice-warning">{error}</div>}

        <div className="form-group">
          <label className="form-label" htmlFor="task-title">
            Task Name
          </label>
          <input
            id="task-title"
            className="form-control"
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            placeholder="e.g., Registration Desk Check-in"
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="task-event">
            Event
          </label>
          <select
            id="task-event"
            className="form-control"
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
          >
            {events.map((ev) => (
              <option key={ev.event_id} value={ev.event_id}>
                {ev.event_name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="task-assignee">
            Assign Volunteer
          </label>
          <select
            id="task-assignee"
            className="form-control"
            value={volunteerId}
            onChange={(e) => setVolunteerId(e.target.value)}
          >
            <option value="">-- Unassigned --</option>
            {volunteers.map((v) => (
              <option key={v.volunteer_id} value={v.volunteer_id}>
                {v.name} ({v.email})
              </option>
            ))}
          </select>
        </div>

        {volunteerId && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="task-start">
                Start Time
              </label>
              <input
                id="task-start"
                type="datetime-local"
                className="form-control"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="task-end">
                End Time
              </label>
              <input
                id="task-end"
                type="datetime-local"
                className="form-control"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="task-notes">
            Description
          </label>
          <textarea
            id="task-notes"
            rows="2"
            className="form-control"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Instructions for the volunteer..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
