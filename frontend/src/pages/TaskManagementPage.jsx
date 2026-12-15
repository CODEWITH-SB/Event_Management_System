import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import Sidebar from '../components/common/Sidebar';
import StatCard from '../components/common/StatCard';
import TaskCard from '../components/tasks/TaskCard';
import TaskFormModal from '../components/tasks/TaskFormModal';
import EmptyState from '../components/common/EmptyState';
import './TaskManagementPage.css';

export default function TaskManagementPage() {
  const { authUser, events, tasks, volunteers, addTask, updateTaskStatus, deleteTask } =
    useAppData();

  const [statusFilter, setStatusFilter] = useState('All');
  const [eventFilter, setEventFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);

  const canView = authUser?.role === 'Admin' || authUser?.role === 'Volunteer';
  const isAdmin = authUser?.role === 'Admin';

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const taskStatus = task.status || 'pending';
      const matchStatus = statusFilter === 'All' || taskStatus === statusFilter;
      const matchEvent = eventFilter === 'All' || task.event_id === Number(eventFilter);
      return matchStatus && matchEvent;
    });
  }, [tasks, statusFilter, eventFilter]);

  return (
    <div className="dashboard-shell">
      <Sidebar
        userName={authUser?.name || 'Operations'}
        userRole={authUser?.role || 'Guest'}
        roleTitle="Task Board"
      />

      <div className="dashboard-content">
        <div className="dashboard-header">
          <div>
            <h1 className="page-title">Task Management</h1>
            <p className="page-subtitle">
              Assign event logistics tasks to volunteers and track completion status.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setModalOpen(true)}
            >
              + Add Task
            </button>
          )}
        </div>

        {!canView ? (
          <div className="notice-banner notice-warning">
            <div>
              <strong>Admin or Volunteer access required:</strong> Sign in to view and manage event
              tasks.{' '}
              <Link to="/login" className="table-link">
                Go to Login →
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="stats-grid">
              <StatCard label="Total Tasks" value={tasks.length} helper="Across all events" />
              <StatCard
                label="Pending"
                value={tasks.filter((t) => (t.status || 'pending') === 'pending').length}
                helper="Waiting to start"
                tone="warning"
              />
              <StatCard
                label="In Progress"
                value={tasks.filter((t) => t.status === 'in_progress').length}
                helper="Currently active"
                tone="accent"
              />
              <StatCard
                label="Completed"
                value={tasks.filter((t) => t.status === 'completed').length}
                helper="Verified ready"
                tone="success"
              />
            </div>

            <div className="card tasks-filter-bar">
              <select
                aria-label="Filter tasks by event"
                className="form-control"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
              >
                <option value="All">All Events</option>
                {events.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    {ev.event_name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter tasks by status"
                className="form-control"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {filteredTasks.length === 0 ? (
              <EmptyState
                title="No tasks match these filters"
                description="Adjust the event or status filter—or create a new task."
                action={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setStatusFilter('All');
                      setEventFilter('All');
                    }}
                  >
                    Clear Filters
                  </button>
                }
              />
            ) : (
              <div className="tasks-grid">
                {filteredTasks.map((task) => (
                  <TaskCard
                    key={`${task.task_id}-${task.assignment_id || 'unassigned'}`}
                    task={task}
                    onStatusChange={updateTaskStatus}
                    onDelete={isAdmin ? deleteTask : null}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <TaskFormModal
        isOpen={modalOpen}
        events={events}
        volunteers={volunteers}
        onClose={() => setModalOpen(false)}
        onSubmit={addTask}
      />
    </div>
  );
}
