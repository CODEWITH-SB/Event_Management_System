import './StatusBadge.css';

const VARIANT_MAP = {
  upcoming: 'info',
  ongoing: 'warning',
  completed: 'success',
  confirmed: 'success',
  verified: 'success',
  attended: 'accent',
  present: 'success',
  pending: 'warning',
  in_progress: 'info',
  'in progress': 'info',
  scheduled: 'info',
  'checked in': 'success',
  high: 'danger',
  medium: 'warning',
  low: 'neutral',
  cancelled: 'danger',
  rejected: 'danger',
  failed: 'danger',
  successful: 'success',
  available: 'success',
  busy: 'danger',
  'break (5m gap)': 'warning',
};

function formatLabel(status) {
  if (!status) return 'Unknown';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const variant = VARIANT_MAP[key] || 'neutral';
  return <span className={`status-badge badge-${variant}`}>{formatLabel(status)}</span>;
}
