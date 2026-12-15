import { Link } from 'react-router-dom';
import StatusBadge from '../common/StatusBadge';
import './EventCard.css';

export default function EventCard({ event, isRegistered = false }) {
  const fillPercent = Math.min(
    100,
    Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100)
  );
  const seatsLeft = Math.max(0, event.capacity - event.registeredCount);

  return (
    <article className="event-card card">
      <div
        className="event-card-banner"
        style={{ backgroundColor: event.bannerColor || '#1e3a8a' }}
      >
        <span className="event-card-category">{event.category}</span>
        <StatusBadge status={event.status} />
      </div>

      <div className="event-card-body">
        <div className="event-card-date">
          {event.date} • {event.time}
        </div>
        <h3 className="event-card-title">
          <Link to={`/events/${event.id}`}>{event.title}</Link>
        </h3>
        <p className="event-card-desc">{event.shortDescription}</p>

        <div className="event-card-meta">
          <span>Venue: {event.venue}</span>
          <span>Organizer: {event.organizer}</span>
        </div>

        <div className="event-card-capacity">
          <div className="event-card-capacity-row">
            <span>
              {event.registeredCount} / {event.capacity} registered
            </span>
            <span>{seatsLeft} seats left</span>
          </div>
          <div className="capacity-bar">
            <div className="capacity-bar-fill" style={{ width: `${fillPercent}%` }} />
          </div>
        </div>

        <div className="event-card-footer">
          <Link to={`/events/${event.id}`} className="btn btn-primary btn-sm">
            View Details
          </Link>
          {isRegistered && <span className="registered-chip">Registered</span>}
        </div>
      </div>
    </article>
  );
}
