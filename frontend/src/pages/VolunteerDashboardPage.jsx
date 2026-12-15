import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import Sidebar from '../components/common/Sidebar';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import ProfileUpdateCard from '../components/common/ProfileUpdateCard';
import { useNotification } from '../context/NotificationContext';
import './DashboardPages.css';

function formatRemaining(endIso, nowMs) {
  if (!endIso) return '—';
  const diffMs = new Date(endIso).getTime() - nowMs;
  if (diffMs <= 0) return 'Completed';
  const totalMins = Math.ceil(diffMs / 60000);
  if (totalMins >= 60) {
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `${hrs}h ${mins}m left`;
  }
  return `${totalMins}m left`;
}

export default function VolunteerDashboardPage() {
  const {
    authUser,
    volunteers,
    volunteerAssignments,
    tasks,
    joinTask,
    removeTaskAssignment,
    unassignVolunteerFromEvent,
    updateTaskStatus,
  } = useAppData();

  const [actionMsg, setActionMsg] = useState({ type: '', text: '' });
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const canView = authUser?.role === 'Volunteer' || authUser?.role === 'Admin';
  const isVolunteer = authUser?.role === 'Volunteer';

  const myProfile = useMemo(
    () => (isVolunteer ? volunteers.find((v) => v.volunteer_id === authUser.id) : null),
    [isVolunteer, volunteers, authUser]
  );

  const myTasks = useMemo(
    () => (isVolunteer ? tasks.filter((t) => t.volunteer_id === authUser.id) : tasks),
    [isVolunteer, tasks, authUser]
  );

  const currentTask = useMemo(
    () =>
      myTasks.find((t) => {
        if (!t.start_time || !t.end_time || t.status === 'completed') return false;
        const s = new Date(t.start_time).getTime();
        const e = new Date(t.end_time).getTime();
        return s <= nowMs && e > nowMs;
      }) || null,
    [myTasks, nowMs]
  );

  const nextTask = useMemo(
    () =>
      myTasks.find(
        (t) => t.start_time && t.status !== 'completed' && new Date(t.start_time).getTime() > nowMs
      ) || null,
    [myTasks, nowMs]
  );

  const availableTasks = isVolunteer ? tasks.filter((t) => !t.assignment_id) : [];

  const myEvents = isVolunteer
    ? volunteerAssignments.filter((a) => a.volunteer_id === authUser.id)
    : volunteerAssignments;

  const availabilityLabel = myProfile?.availability_status || (currentTask ? 'Busy' : 'Available');

  const { notifySuccess, notifyError } = useNotification();
  const handleAction = async (fn, successMsg) => {
    setActionMsg({ type: '', text: '' });
    try {
      await fn();
      if (successMsg) {
        setActionMsg({ type: 'success', text: successMsg });
        notifySuccess(successMsg, 'Action Completed');
      }
    } catch (err) {
      const msg = err.message || 'Operation failed.';
      setActionMsg({ type: 'warning', text: msg });
      notifyError(msg, 'Action Failed');
    }
  };

  return (
    <div className="dashboard-shell">
      <Sidebar
        userName={authUser?.name || 'Volunteer Portal'}
        userRole={authUser?.role || 'Guest'}
        roleTitle="Volunteer Portal"
      />

      <div className="dashboard-content">
        <div className="dashboard-header">
          <div>
            <h1 className="page-title">Volunteer Dashboard</h1>
            <p className="page-subtitle">
              Track your live availability, assigned tasks across events, and 5-minute break
              schedule.
            </p>
          </div>
          {canView && (
            <div className="dashboard-header-actions">
              <Link to="/tasks" className="btn btn-primary btn-sm">
                Open Full Task Board
              </Link>
            </div>
          )}
        </div>

        {!canView ? (
          <div className="notice-banner notice-warning">
            <div>
              <strong>Volunteer or Admin access required:</strong> Sign in with a Volunteer or Admin
              account to view event assignments and tasks.{' '}
              <Link to="/login" className="table-link">
                Go to Login →
              </Link>
            </div>
          </div>
        ) : (
          <>
            {actionMsg.text && (
              <div
                className={`notice-banner notice-${actionMsg.type}`}
                style={{ marginBottom: '1rem' }}
              >
                <span>{actionMsg.text}</span>
              </div>
            )}

            <div className="stats-grid">
              <StatCard
                label="Availability Status"
                value={availabilityLabel}
                helper={
                  myProfile?.next_available_at
                    ? `Next slot: ${new Date(myProfile.next_available_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Ready for assignment'
                }
                tone={availabilityLabel === 'Available' ? 'success' : 'warning'}
              />
              <StatCard
                label="Current Task"
                value={currentTask ? formatRemaining(currentTask.end_time, nowMs) : 'None'}
                helper={currentTask ? `${currentTask.task_name} (${currentTask.event_name})` : 'No active shift'}
                tone="accent"
              />
              <StatCard
                label="Next Assigned Task"
                value={
                  nextTask
                    ? new Date(nextTask.start_time).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'None'
                }
                helper={nextTask ? `${nextTask.task_name} (${nextTask.event_name})` : 'No upcoming task'}
              />
              <StatCard
                label="My Tasks"
                value={myTasks.length}
                helper={`${myTasks.filter((t) => t.status === 'completed').length} auto/completed`}
                tone="success"
              />
            </div>

            <section className="dashboard-section">
              <div className="section-subhead">
                <h2 className="section-heading">My Assigned Tasks Schedule</h2>
              </div>

              <div className="card">
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Event Name</th>
                        <th>Task Title</th>
                        <th>Start Date &amp; Time</th>
                        <th>End Date &amp; Time</th>
                        <th>Remaining</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myTasks.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="table-subtext">
                            No tasks assigned yet.
                          </td>
                        </tr>
                      ) : (
                        myTasks.map((task) => {
                          const start = task.start_time ? new Date(task.start_time) : null;
                          const end = task.end_time ? new Date(task.end_time) : null;
                          return (
                            <tr key={`${task.task_id}-${task.assignment_id || 'unassigned'}`}>
                              <td>
                                <Link to={`/events/${task.event_id}`} className="table-link">
                                  {task.event_name}
                                </Link>
                              </td>
                              <td>
                                <div>
                                  <strong>{task.task_name}</strong>
                                </div>
                                {task.description && (
                                  <small className="table-subtext">{task.description}</small>
                                )}
                              </td>
                              <td>{start ? start.toLocaleString() : '—'}</td>
                              <td>{end ? end.toLocaleString() : '—'}</td>
                              <td>
                                {task.status === 'completed'
                                  ? 'Done'
                                  : formatRemaining(task.end_time, nowMs)}
                              </td>
                              <td>
                                <StatusBadge status={task.status || 'pending'} />
                              </td>
                              <td>
                                {task.assignment_id && (
                                  <div className="table-actions">
                                    <select
                                      aria-label={`Update status for ${task.task_name}`}
                                      className="form-control compact-select"
                                      value={task.status || 'pending'}
                                      onChange={(e) =>
                                        handleAction(() =>
                                          updateTaskStatus(task.assignment_id, e.target.value)
                                        )
                                      }
                                    >
                                      <option value="pending">Pending</option>
                                      <option value="in_progress">In Progress</option>
                                      <option value="completed">Completed</option>
                                    </select>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() =>
                                        handleAction(
                                          () => removeTaskAssignment(task.assignment_id),
                                          `Left task "${task.task_name}".`
                                        )
                                      }
                                    >
                                      {isVolunteer ? 'Leave' : 'Remove'}
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section className="dashboard-section">
              <div className="section-subhead">
                <h2 className="section-heading">Event Assignments</h2>
              </div>

              <div className="card">
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Volunteer</th>
                        <th>Event</th>
                        <th>Venue</th>
                        <th>Event Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myEvents.map((a) => (
                        <tr key={a.event_volunteer_id}>
                          <td>
                            <div>{a.volunteer_name}</div>
                            <small className="table-subtext">{a.volunteer_email}</small>
                          </td>
                          <td>
                            <Link to={`/events/${a.event_id}`} className="table-link">
                              {a.event_name}
                            </Link>
                          </td>
                          <td>{a.venue}</td>
                          <td>
                            {a.event_start ? new Date(a.event_start).toLocaleString() : '—'}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() =>
                                handleAction(
                                  () => unassignVolunteerFromEvent(a.volunteer_id, a.event_id),
                                  `Removed from ${a.event_name}.`
                                )
                              }
                            >
                              {isVolunteer ? 'Leave Event' : 'Remove'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {isVolunteer && availableTasks.length > 0 && (
              <section className="dashboard-section">
                <div className="section-subhead">
                  <h2 className="section-heading">Available Open Tasks</h2>
                </div>
                <div className="recommended-grid">
                  {availableTasks.map((task) => (
                    <div key={task.task_id} className="card card-body recommended-card">
                      <div className="recommended-top">
                        <StatusBadge status="pending" />
                        <small>{task.event_name}</small>
                      </div>
                      <h3>{task.task_name}</h3>
                      <p>{task.description || 'No description provided.'}</p>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            handleAction(
                              () => joinTask(task.task_id),
                              `Joined "${task.task_name}".`
                            )
                          }
                        >
                          Join Task
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {isVolunteer && <ProfileUpdateCard />}
          </>
        )}
      </div>
    </div>
  );
}
