import { useEffect, useState } from 'react';
import { useNotification } from '../../context/NotificationContext';
import Modal from '../common/Modal';

export default function TaskFormModal({ isOpen, events, volunteers, onClose, onSubmit }) {
  const { notifySuccess, notifyError } = useNotification();
  const [taskName, setTaskName] = useState('');
  const [eventId, setEventId] = useState(events[0]?.event_id || '');
  const [volunteerId, setVolunteerId] = useState(volunteers[0]?.volunteer_id || '');
  const [startDate, setStartDate] = useState('2026-12-20');
  const [startClock, setStartClock] = useState('09:00');
  const [endDate, setEndDate] = useState('2026-12-20');
  const [endClock, setEndClock] = useState('10:00');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (events.length && !eventId) setEventId(events[0].event_id);
    if (volunteers.length && !volunteerId) setVolunteerId(volunteers[0].volunteer_id);
  }, [events, volunteers, eventId, volunteerId]);

  const selectedVolunteer = volunteers.find((v) => v.volunteer_id === Number(volunteerId));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const failValidation = (msg) => {
      setError(msg);
      notifyError(msg, 'Invalid Task Schedule');
    };
    if (!taskName.trim() || !eventId) {
      failValidation('Task title and event are required.');
      return;
    }

    let startIso = null;
    let endIso = null;
    if (volunteerId) {
      if (!startDate || !startClock || !endDate || !endClock) {
        failValidation('Start date, start time, end date, and end time are required when assigning a volunteer.');
        return;
      }
      const startObj = new Date(`${startDate}T${startClock}:00`);
      const endObj = new Date(`${endDate}T${endClock}:00`);
      if (Number.isNaN(startObj.getTime()) || Number.isNaN(endObj.getTime()) || endObj <= startObj) {
        failValidation('End date and time must be later than start date and time.');
        return;
      }
      startIso = startObj.toISOString();
      endIso = endObj.toISOString();
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        event_id: Number(eventId),
        task_name: taskName.trim(),
        description: description.trim() || null,
        volunteer_id: volunteerId ? Number(volunteerId) : null,
        start_time: startIso,
        end_time: endIso,
        status: 'pending',
      });
      notifySuccess(`Task "${taskName.trim()}" created.`, 'Task Assigned');
      setTaskName('');
      setDescription('');
      onClose();
    } catch (err) {
      const msg = err.message || 'Failed to create task.';
      setError(msg);
      notifyError(msg, 'Task Assignment Failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Assign Smart Scheduled Task" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {error && <div className="notice-banner notice-warning">{error}</div>}

        <div className="form-group">
          <label className="form-label" htmlFor="task-title">
            Task Title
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
            Event Name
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
            Volunteer Name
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
                {v.name} ({v.availability_status || 'Available'})
              </option>
            ))}
          </select>
          {selectedVolunteer && (
            <small style={{ color: 'var(--color-text-secondary)', fontSize: '0.78rem' }}>
              Status: <strong>{selectedVolunteer.availability_status || 'Available'}</strong>
              {selectedVolunteer.next_available_at
                ? ` • Next available: ${new Date(selectedVolunteer.next_available_at).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : ' • Minimum 5-minute gap enforced between tasks'}
            </small>
          )}
        </div>

        {volunteerId && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="task-start-date">
                  Start Date
                </label>
                <input
                  id="task-start-date"
                  type="date"
                  className="form-control"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="task-start">
                  Start Time
                </label>
                <input
                  id="task-start"
                  type="time"
                  className="form-control"
                  value={startClock}
                  onChange={(e) => setStartClock(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label className="form-label" htmlFor="task-end-date">
                  End Date
                </label>
                <input
                  id="task-end-date"
                  type="date"
                  className="form-control"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="task-end">
                  End Time
                </label>
                <input
                  id="task-end"
                  type="time"
                  className="form-control"
                  value={endClock}
                  onChange={(e) => setEndClock(e.target.value)}
                />
              </div>
            </div>
          </>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="task-notes">
            Task Description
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
            {submitting ? 'Scheduling...' : 'Assign Task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
