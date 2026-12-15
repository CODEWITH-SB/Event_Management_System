import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../api/apiClient';
import { useAppData } from '../context/AppDataContext';
import { useNotification } from '../context/NotificationContext';
import Modal from '../components/common/Modal';
import PaymentModal from '../components/payments/PaymentModal';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import './EventDetailsPage.css';

export default function EventDetailsPage() {
  const { id } = useParams();
  const eventId = Number(id);
  const {
    authUser,
    events,
    getParticipantRegistrationForEvent,
    registerForEvent,
    cancelRegistrationForEvent,
  } = useAppData();
  const { notifySuccess, notifyError, notifyInfo } = useNotification();

  const [detailData, setDetailData] = useState({ event: null, tasks: [], feedback: [] });
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);

  const contextEvent = events.find((ev) => ev.id === eventId);

  useEffect(() => {
    let active = true;
    async function loadDetails() {
      setLoading(true);
      try {
        const res = await apiRequest(`/events/${eventId}`);
        if (active) {
          setDetailData({
            event: res.event,
            tasks: res.tasks || [],
            feedback: res.feedback || [],
          });
        }
      } catch {
        if (active) setDetailData({ event: null, tasks: [], feedback: [] });
      } finally {
        if (active) setLoading(false);
      }
    }
    if (eventId > 0) loadDetails();
    return () => {
      active = false;
    };
  }, [eventId, events]);

  const event = contextEvent || detailData.event;

  if (loading && !event) {
    return (
      <div className="page-section">
        <div className="container">
          <p className="page-subtitle">Loading event details...</p>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="page-section">
        <div className="container">
          <EmptyState
            title="Event Not Found"
            description="The event you are looking for does not exist or was removed."
            action={
              <Link to="/events" className="btn btn-primary btn-sm">
                Back to Events
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const registration = getParticipantRegistrationForEvent(eventId);
  const capacity = Number(event.capacity || event.max_participants || 0);
  const registeredCount = Number(event.registeredCount ?? event.registered_count ?? 0);
  const seatsLeft = Math.max(0, capacity - registeredCount);
  const fillPercent = Math.min(100, Math.round((registeredCount / Math.max(1, capacity)) * 100));
  const fee = Number(event.registration_fee || 0);
  const startStr = event.event_start ? new Date(event.event_start).toLocaleString() : `${event.date} ${event.time}`;
  const endStr = event.event_end ? new Date(event.event_end).toLocaleString() : '—';
  const isClosed = event.status === 'Completed' || event.status === 'Cancelled';

  const handleRegister = async () => {
    setRegistering(true);
    try {
      const result = await registerForEvent(eventId);
      const msg =
        result.ok && fee > 0
          ? 'Registration created (Pending). Please submit your payment to confirm your seat.'
          : result.message;
      setActionMessage({
        tone: result.ok ? 'success' : 'warning',
        text: msg,
      });
      if (result.ok) notifySuccess(msg, 'Event Registration');
      else notifyError(msg, 'Registration Failed');
      setConfirmOpen(false);
      if (result.ok && fee > 0) {
        setPaymentModalOpen(true);
      }
    } finally {
      setRegistering(false);
    }
  };

  const handleCancel = async () => {
    try {
      await cancelRegistrationForEvent(eventId);
      const msg = 'Your registration for this event has been cancelled.';
      setActionMessage({
        tone: 'info',
        text: msg,
      });
      notifyInfo(msg, 'Registration Cancelled');
    } catch (err) {
      setActionMessage({ tone: 'warning', text: err.message });
      notifyError(err.message, 'Cancellation Failed');
    }
  };

  return (
    <div className="page-section">
      <div className="container">
        <div className="details-breadcrumb">
          <Link to="/events">← Back to All Events</Link>
        </div>

        <div
          className="details-hero"
          style={{ backgroundColor: event.bannerColor || '#1e3a8a' }}
        >
          <div className="details-hero-badges">
            <span className="details-category-pill">
              {fee === 0 ? 'Free Event' : `Fee: $${fee.toFixed(2)}`}
            </span>
            <StatusBadge status={event.status} />
          </div>
          <h1 className="details-title">{event.title || event.event_name}</h1>
          <p className="details-lead">
            Hosted by {event.organizer || event.admin_name} at {event.venue}
          </p>
        </div>

        {actionMessage && (
          <div className={`notice-banner notice-${actionMessage.tone} details-notice`}>
            <span>{actionMessage.text}</span>
          </div>
        )}

        <div className="details-layout">
          <div className="details-main">
            <section className="card card-body">
              <h2 className="section-heading">About This Event</h2>
              <p className="details-description">
                {event.description ||
                  `Join ${event.title || event.event_name} at ${event.venue}. Organized by ${
                    event.organizer || event.admin_name
                  }.`}
              </p>
            </section>

            <section className="card card-body">
              <h2 className="section-heading">Operational Tasks ({detailData.tasks.length})</h2>
              {detailData.tasks.length === 0 ? (
                <p className="details-muted" style={{ marginTop: '0.75rem' }}>
                  No public tasks listed for this event yet.
                </p>
              ) : (
                <div className="schedule-list">
                  {detailData.tasks.map((t) => (
                    <div key={t.task_id} className="schedule-item">
                      <span className="schedule-time">TSK-{t.task_id}</span>
                      <span className="schedule-activity">
                        {t.task_name} {t.volunteer_name ? `— ${t.volunteer_name}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card card-body">
              <div className="details-feedback-head">
                <h2 className="section-heading">
                  Participant Feedback ({detailData.feedback.length})
                </h2>
                <Link to="/feedback" className="btn btn-secondary btn-sm">
                  Write Feedback
                </Link>
              </div>
              {detailData.feedback.length === 0 ? (
                <p className="details-muted">No feedback submitted for this event yet.</p>
              ) : (
                <div className="details-feedback-list">
                  {detailData.feedback.map((fb) => (
                    <div key={fb.feedback_id} className="details-feedback-item">
                      <div className="details-feedback-meta">
                        <strong>{fb.participant_name}</strong>
                        <span>
                          {'★'.repeat(fb.rating)}
                          {'☆'.repeat(5 - fb.rating)}
                        </span>
                      </div>
                      <p>{fb.comments}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="details-sidebar">
            <div className="card card-body details-info-card">
              <h3>Event Logistics</h3>
              <dl className="details-meta-list">
                <div>
                  <dt>Starts</dt>
                  <dd>{startStr}</dd>
                </div>
                <div>
                  <dt>Ends</dt>
                  <dd>{endStr}</dd>
                </div>
                <div>
                  <dt>Venue</dt>
                  <dd>{event.venue}</dd>
                </div>
                <div>
                  <dt>Organizer</dt>
                  <dd>{event.organizer || event.admin_name}</dd>
                </div>
                <div>
                  <dt>Registration Fee</dt>
                  <dd>{fee === 0 ? 'Free' : `$${fee.toFixed(2)}`}</dd>
                </div>
                <div>
                  <dt>Average Rating</dt>
                  <dd>{event.avg_rating ? `${event.avg_rating} / 5` : 'No ratings yet'}</dd>
                </div>
              </dl>

              <div className="details-capacity-box">
                <div className="details-capacity-row">
                  <span>Seat Availability</span>
                  <strong>{seatsLeft} remaining</strong>
                </div>
                <div className="capacity-bar">
                  <div className="capacity-bar-fill" style={{ width: `${fillPercent}%` }} />
                </div>
                <small>
                  {registeredCount} of {capacity} seats filled ({fillPercent}%)
                </small>
              </div>

              {!authUser ? (
                <div className="details-action-stack">
                  <div className="notice-banner notice-info">
                    Sign in as a Participant to register for this event.
                  </div>
                  <Link to="/login" className="btn btn-primary btn-lg">
                    Sign In to Register
                  </Link>
                </div>
              ) : authUser.role !== 'Participant' ? (
                <div className="notice-banner notice-info">
                  Signed in as <strong>{authUser.role}</strong>. Participant accounts can register
                  for events.
                </div>
              ) : registration ? (
                <div className="details-action-stack">
                  <div className="notice-banner notice-success">
                    Registration status: <strong>{registration.status}</strong> (ID #
                    {registration.registration_id})
                  </div>
                  {fee > 0 && registration.status === 'pending' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setPaymentModalOpen(true)}
                    >
                      Submit / Complete Payment (${fee.toFixed(2)})
                    </button>
                  )}
                  {!isClosed && (
                    <button type="button" className="btn btn-danger" onClick={handleCancel}>
                      Cancel Registration
                    </button>
                  )}
                  <Link to="/participant" className="btn btn-secondary">
                    View My Pass in Portal
                  </Link>
                </div>
              ) : (
                <div className="details-action-stack">
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    disabled={isClosed || seatsLeft === 0}
                    onClick={() => setConfirmOpen(true)}
                  >
                    {event.status === 'Completed'
                      ? 'Event Completed'
                      : event.status === 'Cancelled'
                      ? 'Event Cancelled'
                      : seatsLeft === 0
                      ? 'Event Full'
                      : 'Register for Event'}
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>

      <Modal
        isOpen={confirmOpen}
        title="Confirm Event Registration"
        onClose={() => setConfirmOpen(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <p>
            You are about to register as <strong>{authUser?.name}</strong> for:
          </p>
          <div className="card card-body" style={{ backgroundColor: 'var(--color-surface-muted)' }}>
            <strong>{event.title || event.event_name}</strong>
            <div style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
              {startStr} • {event.venue}
            </div>
            <div style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
              Fee: <strong>{fee === 0 ? 'Free' : `$${fee.toFixed(2)} (Payment required after registration)`}</strong>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={registering}
              onClick={handleRegister}
            >
              {registering ? 'Confirming...' : 'Confirm Registration'}
            </button>
          </div>
        </div>
      </Modal>

      <PaymentModal
        isOpen={paymentModalOpen}
        registration={
          registration
            ? {
                registration_id: registration.registration_id,
                event_name: event.title || event.event_name,
                registration_fee: fee,
              }
            : null
        }
        onClose={() => setPaymentModalOpen(false)}
        onSuccess={(msg) => setActionMessage({ tone: 'info', text: msg })}
      />
    </div>
  );
}
