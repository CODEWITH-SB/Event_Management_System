import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import Sidebar from '../components/common/Sidebar';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import EventFormModal from '../components/events/EventFormModal';
import TaskFormModal from '../components/tasks/TaskFormModal';
import VenueFormModal from '../components/venues/VenueFormModal';
import AdminAccountManager from '../components/common/AdminAccountManager';
import ProfileUpdateCard from '../components/common/ProfileUpdateCard';
import { useNotification } from '../context/NotificationContext';
import './DashboardPages.css';

export default function AdminDashboardPage() {
  const {
    authUser,
    events,
    venues,
    registrations,
    payments,
    volunteers,
    volunteerAssignments,
    tasks,
    feedbackStats,
    addEvent,
    updateEvent,
    updateEventStatus,
    deleteEvent,
    addVenue,
    updateVenue,
    deleteVenue,
    updateRegistrationStatus,
    recordAttendance,
    assignVolunteerToEvent,
    addTask,
    verifyPayment,
    rejectPayment,
  } = useAppData();

  const { notifySuccess, notifyError } = useNotification();
  const [activeTab, setActiveTab] = useState('events');
  const [modalOpen, setModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [editingVenue, setEditingVenue] = useState(null);
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [rejectingTx, setRejectingTx] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [assignEventId, setAssignEventId] = useState('');
  const [assignVolunteerId, setAssignVolunteerId] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  const isAdmin = authUser?.role === 'Admin';
  const avgRating = Number(feedbackStats?.overall_average || 0).toFixed(1);
  const pendingPaymentsCount = payments.filter((p) => p.payment_status === 'Pending').length;

  const filteredPayments = useMemo(() => {
    if (paymentFilter === 'All') return payments;
    return payments.filter((p) => p.payment_status === paymentFilter);
  }, [payments, paymentFilter]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setModalOpen(true);
  };

  const openEditModal = (ev) => {
    setEditingEvent(ev);
    setModalOpen(true);
  };

  const handleSaveEvent = async (formData) => {
    if (editingEvent) {
      await updateEvent(editingEvent.event_id, formData);
      const msg = `Updated "${formData.event_name}".`;
      setActionNotice(msg);
      notifySuccess(msg, 'Event Updated');
    } else {
      await addEvent(formData);
      const msg = `Created "${formData.event_name}".`;
      setActionNotice(msg);
      notifySuccess(msg, 'Event Created');
    }
  };

  const handleDeleteEvent = async (ev) => {
    try {
      await deleteEvent(ev.event_id);
      const msg = `Deleted "${ev.event_name}".`;
      setActionNotice(msg);
      notifySuccess(msg, 'Event Deleted');
    } catch (err) {
      setActionNotice(err.message);
      notifyError(err.message, 'Delete Event Failed');
    }
  };

  const handleSaveVenue = async (formData) => {
    if (editingVenue) {
      await updateVenue(editingVenue.venue_id, formData);
      const msg = `Updated venue "${formData.venue_name}".`;
      setActionNotice(msg);
      notifySuccess(msg, 'Venue Updated');
    } else {
      await addVenue(formData);
      const msg = `Added venue "${formData.venue_name}".`;
      setActionNotice(msg);
      notifySuccess(msg, 'Venue Added');
    }
  };

  const handleDeleteVenue = async (v) => {
    try {
      await deleteVenue(v.venue_id);
      const msg = `Deleted venue "${v.venue_name}".`;
      setActionNotice(msg);
      notifySuccess(msg, 'Venue Deleted');
    } catch (err) {
      setActionNotice(err.message);
      notifyError(err.message, 'Delete Venue Failed');
    }
  };

  const handleAssignVolunteer = async (e) => {
    e.preventDefault();
    const targetEventId = Number(assignEventId || events[0]?.event_id);
    const targetVolunteerId = Number(assignVolunteerId || volunteers[0]?.volunteer_id);
    if (!targetEventId || !targetVolunteerId) {
      notifyError('Select both an event and a volunteer.', 'Missing Selection');
      return;
    }
    try {
      await assignVolunteerToEvent(targetEventId, targetVolunteerId);
      setActionNotice('Volunteer assigned to event.');
      notifySuccess('Volunteer assigned to event.', 'Volunteer Assigned');
    } catch (err) {
      setActionNotice(err.message);
      notifyError(err.message, 'Assignment Failed');
    }
  };

  const handleVerifyPayment = async (tx) => {
    try {
      await verifyPayment(tx.transaction_id);
      const msg = `Payment TXN-${tx.transaction_id} verified & registration confirmed.`;
      setActionNotice(msg);
      notifySuccess(msg, 'Payment Verified');
    } catch (err) {
      setActionNotice(err.message);
      notifyError(err.message, 'Verification Failed');
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectingTx || rejectionReason.trim().length < 3) {
      const msg = 'Please provide a rejection reason (at least 3 characters).';
      setActionNotice(msg);
      notifyError(msg, 'Invalid Rejection Reason');
      return;
    }
    try {
      await rejectPayment(rejectingTx.transaction_id, rejectionReason.trim());
      const msg = `Payment TXN-${rejectingTx.transaction_id} rejected.`;
      setActionNotice(msg);
      notifySuccess(msg, 'Payment Rejected');
      setRejectingTx(null);
      setRejectionReason('');
    } catch (err) {
      setActionNotice(err.message);
      notifyError(err.message, 'Rejection Failed');
    }
  };

  return (
    <div className="dashboard-shell">
      <Sidebar
        userName={authUser?.name || 'Admin Sign-In Required'}
        userRole={authUser?.role || 'Guest'}
        roleTitle="Admin Console"
      />

      <div className="dashboard-content">
        <div className="dashboard-header">
          <div>
            <h1 className="page-title">Admin Dashboard</h1>
            <p className="page-subtitle">
              Manage university events, registrations, payment verification, and volunteers.
            </p>
          </div>
          {isAdmin && (
            <div className="dashboard-header-actions">
              <Link to="/tasks" className="btn btn-secondary btn-sm">
                Manage Tasks
              </Link>
              <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
                + Create Event
              </button>
            </div>
          )}
        </div>

        {!isAdmin ? (
          <div className="notice-banner notice-warning">
            <div>
              <strong>Administrator access required:</strong> Sign in with an Admin account to
              manage events, verify payments, and oversee volunteers.{' '}
              <Link to="/login" className="table-link">
                Go to Login →
              </Link>
            </div>
          </div>
        ) : (
          <>
            {actionNotice && (
              <div className="notice-banner notice-info" style={{ marginBottom: '1rem' }}>
                <span>{actionNotice}</span>
              </div>
            )}

            <div className="stats-grid">
              <StatCard label="Managed Events" value={events.length} helper="Active in MySQL" />
              <StatCard
                label="Pending Payments"
                value={pendingPaymentsCount}
                helper={`${payments.length} total transactions`}
                tone="warning"
              />
              <StatCard
                label="Registrations"
                value={registrations.length}
                helper="Across all events"
                tone="accent"
              />
              <StatCard
                label="Volunteers"
                value={volunteers.length}
                helper={`${volunteerAssignments.length} assignments • ${avgRating}★ avg`}
                tone="success"
              />
            </div>

            <div className="dashboard-tabs">
              <button
                type="button"
                className={`tab-btn ${activeTab === 'events' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('events')}
              >
                Events ({events.length})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'venues' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('venues')}
              >
                Venues ({venues.length})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'payments' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('payments')}
              >
                Payments ({pendingPaymentsCount} Pending)
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'registrations' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('registrations')}
              >
                Registrations ({registrations.length})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'volunteers' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('volunteers')}
              >
                Volunteers ({volunteers.length})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'accounts' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('accounts')}
              >
                Accounts &amp; Profile
              </button>
            </div>

            {activeTab === 'events' && (
              <div className="card">
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event Name</th>
                        <th>Date &amp; Venue</th>
                        <th>Fee</th>
                        <th>Capacity</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((ev) => (
                        <tr key={ev.event_id}>
                          <td>
                            <Link to={`/events/${ev.event_id}`} className="table-link">
                              {ev.event_name}
                            </Link>
                          </td>
                          <td>
                            <div>{ev.date} ({ev.time})</div>
                            <small className="table-subtext">{ev.venue}</small>
                          </td>
                          <td>
                            {ev.registration_fee === 0
                              ? 'Free'
                              : `$${Number(ev.registration_fee).toFixed(2)}`}
                          </td>
                          <td>
                            {ev.registeredCount} / {ev.max_participants}
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                              <select
                                aria-label={`Status for ${ev.event_name}`}
                                className="form-control compact-select"
                                value={ev.status}
                                onChange={async (e) => {
                                  const nextStatus = e.target.value;
                                  try {
                                    await updateEventStatus(ev.event_id, nextStatus);
                                    setActionNotice(`"${ev.event_name}" status set to ${nextStatus}.`);
                                  } catch (err) {
                                    setActionNotice(err.message);
                                  }
                                }}
                              >
                                <option value="Upcoming">Upcoming</option>
                                <option value="Ongoing">Ongoing</option>
                                <option value="Completed">Completed</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                              <small className="table-subtext">
                                {ev.status_overridden ? 'Manual override' : 'Auto-managed'}
                              </small>
                            </div>
                          </td>
                          <td>
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => openEditModal(ev)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleDeleteEvent(ev)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'venues' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div
                  className="card card-body"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                  }}
                >
                  <div>
                    <strong>Registered Campus Venues</strong>
                    <div className="table-subtext">
                      Events can only use registered venues within their maximum capacity and 5-minute cooldown window.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      setEditingVenue(null);
                      setVenueModalOpen(true);
                    }}
                  >
                    + Add Venue
                  </button>
                </div>

                <div className="card">
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Venue ID</th>
                          <th>Venue Name</th>
                          <th>Location</th>
                          <th>Max Capacity</th>
                          <th>Assigned Events</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {venues.map((v) => (
                          <tr key={v.venue_id}>
                            <td>
                              <strong>{v.venue_id}</strong>
                            </td>
                            <td>
                              <div>{v.venue_name}</div>
                              {v.description && (
                                <small className="table-subtext">{v.description}</small>
                              )}
                            </td>
                            <td>{v.location || '—'}</td>
                            <td>{v.max_capacity} people</td>
                            <td>{v.assigned_events_count ?? 0}</td>
                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => {
                                    setEditingVenue(v);
                                    setVenueModalOpen(true);
                                  }}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteVenue(v)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'payments' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="card card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <strong>Payment Verification Queue &amp; History</strong>
                  <select
                    aria-label="Filter payments by status"
                    className="form-control compact-select"
                    value={paymentFilter}
                    onChange={(e) => setPaymentFilter(e.target.value)}
                  >
                    <option value="All">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Verified">Verified</option>
                    <option value="Rejected">Rejected</option>
                    <option value="Failed">Failed</option>
                  </select>
                </div>

                <div className="card">
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Txn</th>
                          <th>Participant &amp; Event</th>
                          <th>Method &amp; Sender</th>
                          <th>Reference</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Audit / Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPayments.map((tx) => (
                          <tr key={tx.transaction_id}>
                            <td>
                              <strong>TXN-{tx.transaction_id}</strong>
                            </td>
                            <td>
                              <div>{tx.participant_name} ({tx.student_id})</div>
                              <small className="table-subtext">
                                {tx.event_name} • Reg #{tx.registration_id} ({tx.registration_status})
                              </small>
                            </td>
                            <td>
                              <div>{tx.payment_method}</div>
                              {tx.sender_mobile && (
                                <small className="table-subtext">Mobile: {tx.sender_mobile}</small>
                              )}
                              {tx.bank_name && (
                                <small className="table-subtext">
                                  {tx.bank_name} ({tx.account_holder_name})
                                </small>
                              )}
                            </td>
                            <td>{tx.transaction_reference || 'Gateway Session'}</td>
                            <td>${Number(tx.amount).toFixed(2)}</td>
                            <td>
                              <StatusBadge status={tx.payment_status} />
                            </td>
                            <td>
                              {tx.payment_status === 'Pending' ? (
                                <div className="table-actions">
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => handleVerifyPayment(tx)}
                                  >
                                    Verify
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm"
                                    onClick={() => {
                                      setRejectingTx(tx);
                                      setRejectionReason('');
                                    }}
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <div className="table-subtext">
                                  {tx.verified_by_admin_name
                                    ? `By ${tx.verified_by_admin_name}`
                                    : 'System / Gateway'}
                                  {tx.rejection_reason && (
                                    <div style={{ color: 'var(--color-danger)' }}>
                                      {tx.rejection_reason}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'registrations' && (
              <div className="card">
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Participant</th>
                        <th>Event</th>
                        <th>Payment Method</th>
                        <th>Transaction ID</th>
                        <th>Payment Amount</th>
                        <th>Status</th>
                        <th>Attendance</th>
                        <th>Update</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registrations.map((reg) => (
                        <tr key={reg.registration_id}>
                          <td>
                            <strong>REG-{reg.registration_id}</strong>
                          </td>
                          <td>
                            <div>{reg.participant_name}</div>
                            <small className="table-subtext">
                              {reg.student_id} • {reg.department || 'General'}
                            </small>
                          </td>
                          <td>{reg.event_name}</td>
                          <td>
                            {reg.payment_method ||
                              (Number(reg.registration_fee || 0) === 0 ? 'Free' : '—')}
                          </td>
                          <td>{reg.transaction_reference || '—'}</td>
                          <td>
                            ${Number(reg.payment_amount ?? reg.registration_fee ?? 0).toFixed(2)}
                          </td>
                          <td>
                            <StatusBadge status={reg.status} />
                          </td>
                          <td>
                            {reg.attendance_status ? (
                              <StatusBadge status={reg.attendance_status} />
                            ) : (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => recordAttendance(reg.registration_id, 'present')}
                              >
                                Check In
                              </button>
                            )}
                          </td>
                          <td>
                            <select
                              aria-label={`Registration status for ${reg.participant_name}`}
                              className="form-control compact-select"
                              value={reg.status}
                              onChange={(e) =>
                                updateRegistrationStatus(reg.registration_id, e.target.value)
                              }
                            >
                              <option value="pending">Pending</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'volunteers' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className="card card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <strong>Volunteer Availability &amp; Smart Task Schedule</strong>
                    <div className="table-subtext">
                      Auto-completed tasks: {tasks.filter((t) => t.status === 'completed').length} • Minimum 5-minute break enforced between tasks
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setTaskModalOpen(true)}
                  >
                    + Assign Scheduled Task
                  </button>
                </div>

                <div className="card">
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Volunteer</th>
                          <th>Availability</th>
                          <th>Current Task</th>
                          <th>Next Task</th>
                          <th>Completed</th>
                        </tr>
                      </thead>
                      <tbody>
                        {volunteers.map((v) => (
                          <tr key={v.volunteer_id}>
                            <td>
                              <strong>{v.name}</strong>
                              <div className="table-subtext">{v.email}</div>
                            </td>
                            <td>
                              <StatusBadge status={v.availability_status || 'Available'} />
                              {v.next_available_at && (
                                <div className="table-subtext">
                                  Free at {new Date(v.next_available_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              )}
                            </td>
                            <td>
                              {v.current_task ? (
                                <>
                                  <div>{v.current_task.task_name}</div>
                                  <small className="table-subtext">
                                    {v.current_task.event_name} • Ends{' '}
                                    {new Date(v.current_task.end_time).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </small>
                                </>
                              ) : (
                                <span className="table-subtext">None</span>
                              )}
                            </td>
                            <td>
                              {v.next_task ? (
                                <>
                                  <div>{v.next_task.task_name}</div>
                                  <small className="table-subtext">
                                    {v.next_task.event_name} •{' '}
                                    {new Date(v.next_task.start_time).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </small>
                                </>
                              ) : (
                                <span className="table-subtext">None</span>
                              )}
                            </td>
                            <td>{v.completed_tasks_count ?? 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="card">
                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>All Volunteer Task Assignments</th>
                          <th>Event</th>
                          <th>Volunteer</th>
                          <th>Start – End Time</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tasks.map((t) => (
                          <tr key={`${t.task_id}-${t.assignment_id || 'unassigned'}`}>
                            <td>
                              <strong>{t.task_name}</strong>
                            </td>
                            <td>{t.event_name}</td>
                            <td>{t.volunteer_name || 'Unassigned'}</td>
                            <td>
                              {t.start_time && t.end_time
                                ? `${new Date(t.start_time).toLocaleString()} → ${new Date(
                                    t.end_time
                                  ).toLocaleString()}`
                                : '—'}
                            </td>
                            <td>
                              <StatusBadge status={t.status || 'pending'} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <form
                  onSubmit={handleAssignVolunteer}
                  className="card card-body"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    alignItems: 'flex-end',
                  }}
                >
                  <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                    <label className="form-label" htmlFor="assign-ev">
                      Assign Event
                    </label>
                    <select
                      id="assign-ev"
                      className="form-control"
                      value={assignEventId || events[0]?.event_id || ''}
                      onChange={(e) => setAssignEventId(e.target.value)}
                    >
                      {events.map((ev) => (
                        <option key={ev.event_id} value={ev.event_id}>
                          {ev.event_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ flex: 1, minWidth: '200px' }}>
                    <label className="form-label" htmlFor="assign-vol">
                      Volunteer
                    </label>
                    <select
                      id="assign-vol"
                      className="form-control"
                      value={assignVolunteerId || volunteers[0]?.volunteer_id || ''}
                      onChange={(e) => setAssignVolunteerId(e.target.value)}
                    >
                      {volunteers.map((v) => (
                        <option key={v.volunteer_id} value={v.volunteer_id}>
                          {v.name} ({v.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={!events.length || !volunteers.length}
                  >
                    Assign to Event
                  </button>
                </form>
              </div>
            )}

            {activeTab === 'accounts' && (
              <>
                <AdminAccountManager />
                <ProfileUpdateCard />
              </>
            )}
          </>
        )}
      </div>

      <EventFormModal
        isOpen={modalOpen}
        initialEvent={editingEvent}
        existingEvents={events}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveEvent}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        events={events}
        volunteers={volunteers}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={addTask}
      />

      <VenueFormModal
        isOpen={venueModalOpen}
        initialVenue={editingVenue}
        onClose={() => setVenueModalOpen(false)}
        onSubmit={handleSaveVenue}
      />

      <Modal
        isOpen={Boolean(rejectingTx)}
        title={`Reject Payment TXN-${rejectingTx?.transaction_id || ''}`}
        onClose={() => setRejectingTx(null)}
      >
        <form onSubmit={handleRejectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label className="form-label" htmlFor="reject-reason">
              Rejection Reason
            </label>
            <textarea
              id="reject-reason"
              rows="3"
              className="form-control"
              placeholder="e.g., Transaction ID not found in bKash statement"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setRejectingTx(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger">
              Confirm Reject
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
