import StatusBadge from '../common/StatusBadge';
import './TaskCard.css';

export default function TaskCard({
  task,
  onStatusChange,
  onDelete,
  onJoin,
  onLeaveAssignment,
  canJoin = false,
  canLeave = false,
}) {
  const formatTime = (val) => {
    if (!val) return 'Unscheduled';
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString();
  };

  return (
    <article className="task-card card">
      <div className="task-card-top">
        <div className="task-badges">
          <StatusBadge status={task.status || 'pending'} />
        </div>
        <span className="task-id">TSK-{task.task_id}</span>
      </div>

      <h3 className="task-card-title">{task.task_name}</h3>
      <p className="task-card-notes">{task.description || 'No description provided.'}</p>

      <div className="task-card-meta">
        <span>Event: {task.event_name}</span>
        <span>Volunteer: {task.volunteer_name || 'Unassigned'}</span>
        <span>
          Shift: {formatTime(task.start_time)} → {formatTime(task.end_time)}
        </span>
      </div>

      <div className="task-card-actions">
        {task.assignment_id ? (
          <select
            aria-label={`Change status for ${task.task_name}`}
            className="form-control task-status-select"
            value={task.status || 'pending'}
            onChange={(e) => onStatusChange(task.assignment_id, e.target.value)}
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        ) : canJoin && onJoin ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onJoin(task.task_id)}
          >
            Join Task
          </button>
        ) : (
          <span className="task-id">No volunteer assigned</span>
        )}

        {task.assignment_id && canLeave && onLeaveAssignment && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onLeaveAssignment(task.assignment_id)}
          >
            Leave
          </button>
        )}

        {onDelete && (
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onDelete(task.task_id)}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}
