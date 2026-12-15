import { Link } from 'react-router-dom';
import EmptyState from '../components/common/EmptyState';

export default function NotFoundPage() {
  return (
    <div className="page-section">
      <div className="container">
        <EmptyState
          title="Page Not Found"
          description="The route you requested does not exist in the Event Management System."
          action={
            <Link to="/" className="btn btn-primary btn-sm">
              Return Home
            </Link>
          }
        />
      </div>
    </div>
  );
}
