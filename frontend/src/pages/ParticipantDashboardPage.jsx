import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import Sidebar from '../components/common/Sidebar';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import PaymentModal from '../components/payments/PaymentModal';
import EmptyState from '../components/common/EmptyState';
import ProfileUpdateCard from '../components/common/ProfileUpdateCard';
import { useNotification } from '../context/NotificationContext';
import './DashboardPages.css';

export default function ParticipantDashboardPage() {
  const { notifySuccess, notifyError } = useNotification();
  const {
    authUser,
    events,
    registrations,
    payments,
    registerForEvent,
    cancelRegistrationById,
    isParticipantRegistered,
  } = useAppData();

  const [confirmEvent, setConfirmEvent] = useState(null);
  const [payingReg, setPayingReg] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionMsg, setActionMsg] = useState({ type: '', text: '' });

  const isParticipant = authUser?.role === 'Participant';

  const recommendedEvents = events
    .filter((ev) => ev.status !== 'Completed' && !isParticipantRegistered(ev.event_id))
    .slice(0, 3);

  const handleConfirmRegister = async () => {
    if (!confirmEvent) return;
    setSubmitting(true);
    try {
      const fee = Number(confirmEvent.registration_fee || 0);
      const res = await registerForEvent(confirmEvent.event_id);
      const msg =
        res.ok && fee > 0
          ? 'Registration created (Pending). Submit your payment below to confirm your seat.'
          : res.message;
      setActionMsg({
        type: res.ok ? 'success' : 'warning',
        text: msg,
      });
      if (res.ok) {
        notifySuccess(msg, 'Event Registration');
      } else {
        notifyError(msg, 'Registration Failed');
      }
      const createdReg = res.registration;
      setConfirmEvent(null);
      if (res.ok && fee > 0 && createdReg) {
        setPayingReg({
          registration_id: createdReg.registration_id,
          event_name: confirmEvent.event_name,
          registration_fee: fee,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dashboard-shell">
      <Sidebar
        userName={authUser?.name || 'Participant Portal'}
        userRole={authUser?.role || 'Guest'}
        roleTitle="Participant Portal"
      />

      <div className="dashboard-content">
        <div className="dashboard-header">
          <div>
            <h1 className="page-title">Participant Dashboard</h1>
            <p className="page-subtitle">
              {isParticipant
                ? `Welcome, ${authUser.name} (${authUser.student_id}) — ${
                    authUser.department || 'University Student'
                  }`
                : 'Sign in with a Participant account to manage your event registrations and payments.'}
            </p>
          </div>
          <div className="dashboard-header-actions">
            <Link to="/events" className="btn btn-primary btn-sm">
              Browse Events
            </Link>
            <Link to="/feedback" className="btn btn-secondary btn-sm">
              Submit Feedback
            </Link>
          </div>
        </div>

        {!isParticipant ? (
          <div className="notice-banner notice-warning">
            <div>
              <strong>Participant sign-in required:</strong> Please log in or register as a
              Participant to view and manage your registrations and payments.{' '}
              <Link to="/login" className="table-link">
                Go to Login →
              </Link>
            </div>
          </div>
        ) : (
          <>
            {actionMsg.text && (
              <div className={`notice-banner notice-${actionMsg.type}`} style={{ marginBottom: '1rem' }}>
                <span>{actionMsg.text}</span>
              </div>
            )}

            <div className="stats-grid">
              <StatCard
                label="My Registrations"
                value={registrations.length}
                helper="Total event records"
              />
              <StatCard
                label="Confirmed"
                value={registrations.filter((r) => r.status === 'confirmed').length}
                helper="Verified & ready"
                tone="accent"
              />
              <StatCard
                label="Pending"
                value={registrations.filter((r) => r.status === 'pending').length}
                helper="Awaiting payment verification"
                tone="warning"
              />
              <StatCard
                label="My Payments"
                value={payments.length}
                helper={`${payments.filter((p) => p.payment_status === 'Verified').length} verified`}
                tone="success"
              />
            </div>

            <section className="dashboard-section">
              <div className="section-subhead">
                <h2 className="section-heading">My Registered Events</h2>
              </div>

              {registrations.length === 0 ? (
                <EmptyState
                  title="No event registrations yet"
                  description="Explore the campus events catalog and reserve your seat."
                  action={
                    <Link to="/events" className="btn btn-primary btn-sm">
                      Explore Events
                    </Link>
                  }
                />
              ) : (
                <div className="card">
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Event</th>
                          <th>Fee</th>
                          <th>Reg Status</th>
                          <th>Attendance</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {registrations.map((reg) => {
                          const fee = Number(reg.registration_fee || 0);
                          return (
                            <tr key={reg.registration_id}>
                              <td>
                                <strong>REG-{reg.registration_id}</strong>
                              </td>
                              <td>
                                <Link to={`/events/${reg.event_id}`} className="table-link">
                                  {reg.event_name}
                                </Link>
                                <div className="table-subtext">
                                  {reg.event_start
                                    ? new Date(reg.event_start).toLocaleDateString()
                                    : '—'}{' '}
                                  • {reg.venue}
                                </div>
                              </td>
                              <td>{fee === 0 ? 'Free' : `$${fee.toFixed(2)}`}</td>
                              <td>
                                <StatusBadge status={reg.status} />
                              </td>
                              <td>
                                {reg.attendance_status ? (
                                  <StatusBadge status={reg.attendance_status} />
                                ) : (
                                  <span className="table-subtext">Not checked in</span>
                                )}
                              </td>
                              <td>
                                <div className="table-actions">
                                  {fee > 0 && reg.status === 'pending' && (
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      onClick={() => setPayingReg(reg)}
                                    >
                                      Pay Now
                                    </button>
                                  )}
                                  <Link
                                    to={`/events/${reg.event_id}`}
                                    className="btn btn-secondary btn-sm"
                                  >
                                    Details
                                  </Link>
                                  {reg.status !== 'cancelled' && (
                                    <button
                                      type="button"
                                      className="btn btn-danger btn-sm"
                                      onClick={() => cancelRegistrationById(reg.registration_id)}
                                    >
                                      Cancel
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>

            <section className="dashboard-section">
              <div className="section-subhead">
                <h2 className="section-heading">My Payment History</h2>
              </div>

              {payments.length === 0 ? (
                <EmptyState
                  title="No payments submitted yet"
                  description="Payments for paid events will appear here with verification status."
                />
              ) : (
                <div className="card">
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Txn ID</th>
                          <th>Event</th>
                          <th>Method</th>
                          <th>Reference</th>
                          <th>Amount</th>
                          <th>Payment Status</th>
                          <th>Notes / Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payments.map((p) => (
                          <tr key={p.transaction_id}>
                            <td>
                              <strong>TXN-{p.transaction_id}</strong>
                            </td>
                            <td>
                              <div>{p.event_name}</div>
                              <small className="table-subtext">
                                Reg #{p.registration_id} ({p.registration_status})
                              </small>
                            </td>
                            <td>
                              <div>{p.payment_method}</div>
                              {p.sender_mobile && (
                                <small className="table-subtext">{p.sender_mobile}</small>
                              )}
                              {p.bank_name && (
                                <small className="table-subtext">{p.bank_name}</small>
                              )}
                            </td>
                            <td>{p.transaction_reference || 'Gateway Session'}</td>
                            <td>${Number(p.amount).toFixed(2)}</td>
                            <td>
                              <StatusBadge status={p.payment_status} />
                            </td>
                            <td>
                              {p.rejection_reason ? (
                                <span style={{ color: 'var(--color-danger)', fontSize: '0.8rem' }}>
                                  {p.rejection_reason}
                                </span>
                              ) : p.payment_status === 'Verified' ? (
                                <span style={{ color: 'var(--color-success)', fontSize: '0.8rem' }}>
                                  Verified &amp; Confirmed
                                </span>
                              ) : (
                                <span className="table-subtext">Awaiting review</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>

            <section className="dashboard-section">
              <div className="section-subhead">
                <h2 className="section-heading">Recommended Upcoming Events</h2>
              </div>

              <div className="recommended-grid">
                {recommendedEvents.map((ev) => (
                  <div key={ev.event_id} className="card card-body recommended-card">
                    <div className="recommended-top">
                      <StatusBadge status={ev.status} />
                      <small>{ev.date}</small>
                    </div>
                    <h3>{ev.event_name}</h3>
                    <p>{ev.venue}</p>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setConfirmEvent(ev)}
                      >
                        Quick Register
                      </button>
                      <Link to={`/events/${ev.event_id}`} className="btn btn-secondary btn-sm">
                        Details
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <ProfileUpdateCard />
          </>
        )}
      </div>

      <Modal
        isOpen={Boolean(confirmEvent)}
        title="Confirm Event Registration"
        onClose={() => setConfirmEvent(null)}
      >
        {confirmEvent && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <p>
              Confirm registration as <strong>{authUser?.name}</strong> for:
            </p>
            <div className="card card-body" style={{ backgroundColor: 'var(--color-surface-muted)' }}>
              <strong>{confirmEvent.event_name}</strong>
              <div style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
                {confirmEvent.date} • {confirmEvent.venue}
              </div>
              <div style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
                Fee:{' '}
                <strong>
                  {Number(confirmEvent.registration_fee || 0) === 0
                    ? 'Free'
                    : `$${Number(confirmEvent.registration_fee).toFixed(2)} (Payment required)`}
                </strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmEvent(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting}
                onClick={handleConfirmRegister}
              >
                {submitting ? 'Confirming...' : 'Confirm Registration'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <PaymentModal
        isOpen={Boolean(payingReg)}
        registration={payingReg}
        onClose={() => setPayingReg(null)}
        onSuccess={(msg) => setActionMsg({ type: 'info', text: msg })}
      />
    </div>
  );
}
