import { Link } from 'react-router-dom';
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <div className="footer-logo-row">
            <span className="footer-logo">UE</span>
            <strong>UniEvents — Event Management System</strong>
          </div>
          <p className="footer-description">
            Centralized campus portal for organizing academic symposiums, workshops, student
            registrations, volunteer coordination, and event feedback.
          </p>
        </div>

        <div className="footer-columns">
          <div className="footer-col">
            <h4>Explore</h4>
            <Link to="/">Home</Link>
            <Link to="/events">All Events</Link>
            <Link to="/feedback">Event Feedback</Link>
          </div>

          <div className="footer-col">
            <h4>Workspaces</h4>
            <Link to="/admin">Admin Dashboard</Link>
            <Link to="/participant">Participant Portal</Link>
            <Link to="/volunteer">Volunteer Portal</Link>
            <Link to="/tasks">Task Management</Link>
          </div>

          <div className="footer-col">
            <h4>Account</h4>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>University DBMS Project — Frontend Prototype (Sample Data)</span>
          <span>React + Vite + Plain CSS</span>
        </div>
      </div>
    </footer>
  );
}
