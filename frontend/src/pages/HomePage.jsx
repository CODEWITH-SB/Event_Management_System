import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import EventCard from '../components/events/EventCard';
import StatCard from '../components/common/StatCard';
import './HomePage.css';

export default function HomePage() {
  const {
    events,
    feedbackList,
    feedbackStats,
    publicStats,
    backendConnected,
    apiError,
    dataLoading,
    isParticipantRegistered,
  } = useAppData();
  const [heroQuery, setHeroQuery] = useState('');
  const navigate = useNavigate();

  const featuredEvents = events.slice(0, 3);
  const totalEvents = publicStats?.total_events ?? events.length;
  const upcomingEvents =
    publicStats?.upcoming_events ?? events.filter((e) => e.status === 'Upcoming').length;
  const activeRegistrations =
    publicStats?.active_registrations ??
    events.reduce((sum, ev) => sum + ev.registeredCount, 0);
  const totalCapacity =
    publicStats?.total_capacity ?? events.reduce((sum, ev) => sum + ev.capacity, 0);
  const totalReviews = publicStats?.total_feedback ?? feedbackList.length;
  const avgRating = Number(
    publicStats?.average_rating ?? feedbackStats?.overall_average ?? 0
  ).toFixed(1);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const q = heroQuery.trim();
    navigate(q ? `/events?search=${encodeURIComponent(q)}` : '/events');
  };

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-content">
            <span className="hero-eyebrow">University Campus Event Portal</span>
            <h1 className="hero-title">
              Discover, Organize &amp; Coordinate Campus Events in One Place
            </h1>
            <p className="hero-subtitle">
              From technical symposiums and hands-on workshops to cultural fests and hackathons—manage
              registrations, volunteer shifts, event tasks, and feedback seamlessly.
            </p>

            <form className="hero-search" onSubmit={handleHeroSearch}>
              <input
                type="search"
                className="form-control hero-search-input"
                placeholder="Search events or venues..."
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                aria-label="Search campus events"
              />
              <button type="submit" className="btn btn-accent btn-lg">
                Find Events
              </button>
            </form>

            <div className="hero-actions">
              <Link to="/events" className="btn btn-primary">
                Browse All Events
              </Link>
              <Link to="/participant" className="btn btn-secondary">
                Participant Portal
              </Link>
              <Link to="/admin" className="btn btn-ghost hero-admin-link">
                Admin Dashboard →
              </Link>
            </div>
          </div>

          <div className="hero-panel card">
            <h2 className="hero-panel-title">Live Campus Snapshot</h2>
            <p
              className="hero-panel-sub"
              style={{
                color: backendConnected ? 'var(--color-success)' : 'var(--color-warning)',
                fontWeight: 600,
              }}
            >
              {dataLoading
                ? 'Connecting to backend...'
                : backendConnected
                ? 'Backend Connected • MySQL event_management'
                : 'Backend connection pending'}
            </p>
            <div className="hero-mini-stats">
              <div className="hero-mini-item">
                <span>Upcoming Events</span>
                <strong>{upcomingEvents}</strong>
              </div>
              <div className="hero-mini-item">
                <span>Total Events</span>
                <strong>{totalEvents}</strong>
              </div>
              <div className="hero-mini-item">
                <span>Active Registrations</span>
                <strong>{activeRegistrations}</strong>
              </div>
              <div className="hero-mini-item">
                <span>Average Event Rating</span>
                <strong>{avgRating} / 5</strong>
              </div>
            </div>
            <div className="hero-panel-links">
              <Link to="/volunteer">Volunteer Schedule</Link>
              <Link to="/tasks">Task Board</Link>
              <Link to="/feedback">Read Feedback</Link>
            </div>
          </div>
        </div>
      </section>

      {apiError && (
        <section className="container" style={{ marginTop: '1.5rem' }}>
          <div className="notice-banner notice-warning">
            <span>
              <strong>Backend Notice:</strong> {apiError}. Ensure the Express server is running on
              port 5000 and MySQL is connected.
            </span>
          </div>
        </section>
      )}

      {/* Metrics Strip */}
      <section className="page-section">
        <div className="container">
          <div className="stats-grid">
            <StatCard
              label="Total Events"
              value={totalEvents}
              helper={`${upcomingEvents} upcoming in MySQL`}
            />
            <StatCard
              label="Total Seats"
              value={totalCapacity}
              helper="Combined venue capacity"
              tone="accent"
            />
            <StatCard
              label="Active Registrations"
              value={activeRegistrations}
              helper={
                publicStats
                  ? `${publicStats.total_registrations} total (${publicStats.total_participants} participants)`
                  : 'Confirmed & pending seats'
              }
              tone="success"
            />
            <StatCard
              label="Reviews Collected"
              value={totalReviews}
              helper={`Avg rating ${avgRating} stars`}
              tone="warning"
            />
          </div>
        </div>
      </section>

      {/* Featured Events */}
      <section className="page-section featured-section">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2 className="section-heading">Featured Campus Events</h2>
              <p className="page-subtitle">
                Live events open for student participation and volunteer support.
              </p>
            </div>
            <Link to="/events" className="btn btn-secondary btn-sm">
              View Full Catalog
            </Link>
          </div>

          {dataLoading ? (
            <p className="page-subtitle">Loading campus events...</p>
          ) : featuredEvents.length === 0 ? (
            <p className="page-subtitle">No events available yet. Sign in as Admin to create one.</p>
          ) : (
            <div className="events-grid">
              {featuredEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  isRegistered={isParticipantRegistered(event.id)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Role Portals */}
      <section className="page-section">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2 className="section-heading">Dedicated Role Workspaces</h2>
              <p className="page-subtitle">
                Sign in to access personalized portals for administrators, students, and volunteers.
              </p>
            </div>
          </div>

          <div className="role-cards-grid">
            <div className="card card-body role-card">
              <span className="role-tag">Admin</span>
              <h3>Event &amp; Registration Control</h3>
              <p>
                Create or update campus events, monitor seat capacity, review registrations, and
                assign volunteers.
              </p>
              <Link to="/admin" className="btn btn-primary btn-sm">
                Open Admin Dashboard
              </Link>
            </div>

            <div className="card card-body role-card">
              <span className="role-tag role-tag-accent">Participant</span>
              <h3>Student Event Portal</h3>
              <p>
                Track confirmed event passes, cancel upcoming registrations, discover new sessions,
                and submit event feedback.
              </p>
              <Link to="/participant" className="btn btn-accent btn-sm">
                Open Participant Portal
              </Link>
            </div>

            <div className="card card-body role-card">
              <span className="role-tag role-tag-success">Volunteer</span>
              <h3>Shifts &amp; Task Execution</h3>
              <p>
                View assigned events, check operational shift schedules, and update task progress in
                real time.
              </p>
              <Link to="/volunteer" className="btn btn-secondary btn-sm">
                Open Volunteer Portal
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
