import { NavLink } from 'react-router-dom';
import './Sidebar.css';

const WORKSPACE_LINKS = [
  { to: '/admin', label: 'Admin Dashboard', tag: 'Manage' },
  { to: '/participant', label: 'Participant Portal', tag: 'Student' },
  { to: '/volunteer', label: 'Volunteer Portal', tag: 'Shifts' },
  { to: '/tasks', label: 'Task Management', tag: 'Ops' },
  { to: '/events', label: 'Browse Events', tag: 'Catalog' },
  { to: '/feedback', label: 'Feedback & Ratings', tag: 'Reviews' },
];

export default function Sidebar({ roleTitle = 'Portal Workspace', userName, userRole }) {
  return (
    <aside className="sidebar" aria-label="Workspace navigation">
      <div className="sidebar-profile">
        <span className="sidebar-badge">{userRole || 'Preview'}</span>
        <div className="sidebar-user-name">{userName || roleTitle}</div>
        <div className="sidebar-user-meta">Sample workspace view</div>
      </div>

      <div className="sidebar-section-label">Dashboards & Tools</div>
      <nav className="sidebar-nav">
        {WORKSPACE_LINKS.map((item) => (
          <NavLink key={item.to} to={item.to} className="sidebar-link">
            <span>{item.label}</span>
            <span className="sidebar-link-tag">{item.tag}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
