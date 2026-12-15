import './EmptyState.css';

export default function EmptyState({ title, description, action }) {
  return (
    <div className="empty-state card">
      <div className="empty-state-icon" aria-hidden="true">
        ◎
      </div>
      <h3 className="empty-state-title">{title}</h3>
      {description && <p className="empty-state-desc">{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}
