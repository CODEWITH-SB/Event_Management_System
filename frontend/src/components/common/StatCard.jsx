import './StatCard.css';

export default function StatCard({ label, value, helper, tone = 'primary' }) {
  return (
    <div className={`stat-card stat-tone-${tone}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {helper && <span className="stat-helper">{helper}</span>}
    </div>
  );
}
