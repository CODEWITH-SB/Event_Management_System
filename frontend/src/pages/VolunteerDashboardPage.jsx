import { Link } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import Sidebar from '../components/common/Sidebar';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import './DashboardPages.css';

export default function VolunteerDashboardPage() {
  const { authUser, volunteers, volunteerAssignments, tasks, updateTaskStatus } = useAppData();

  const canView = authUser?.role === 'Volunteer' || authUser?.role === 'Admin';
  const myTasks =
    authUser?.role === 'Volunteer'
      ? tasks.filter((t) => t.volunteer_id === authUser.id)
      : tasks;

  const myEvents =
    authUser?.role === 'Volunteer'
      ? volunteerAssignments.filter((a) => a.volunteer_id === authUser.id)
      : volunteerAssignments;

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
              Track assigned events and operational task schedules from MySQL.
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
            <div className="stats-grid">
              <StatCard
                label="Assigned Events"
                value={myEvents.length}
                helper="Active event postings"
              />
              <StatCard
                label="My Assigned Tasks"
                value={myTasks.length}
                helper={`${myTasks.filter((t) => t.status === 'completed').length} completed`}
                tone="accent"
              />
              <StatCard
                label="Team Volunteers"
                value={volunteers.length}
                helper="Registered in system"
                tone="success"
              />
              <StatCard
                label="Open Team Tasks"
                value={tasks.filter((t) => t.status !== 'completed').length}
                helper="Pending or in progress"
                tone="warning"
              />
            </div>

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
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section className="dashboard-section">
              <div className="section-subhead">
                <h2 className="section-heading">Assigned Tasks</h2>
              </div>

              <div className="recommended-grid">
                {myTasks.map((task) => (
                  <div
                    key={`${task.task_id}-${task.assignment_id || 'unassigned'}`}
                    className="card card-body recommended-card"
                  >
                    <div className="recommended-top">
                      <StatusBadge status={task.status || 'pending'} />
                      <small>{task.event_name}</small>
                    </div>
                    <h3>{task.task_name}</h3>
                    <p>{task.description || 'No description provided.'}</p>
                    {task.assignment_id && (
                      <div className="table-actions">
                        <select
                          aria-label={`Update status for ${task.task_name}`}
                          className="form-control compact-select"
                          value={task.status || 'pending'}
                          onChange={(e) => updateTaskStatus(task.assignment_id, e.target.value)}
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
