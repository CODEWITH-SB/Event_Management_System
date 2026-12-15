import { Route, Routes } from 'react-router-dom';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import EventListPage from './pages/EventListPage';
import EventDetailsPage from './pages/EventDetailsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ParticipantDashboardPage from './pages/ParticipantDashboardPage';
import VolunteerDashboardPage from './pages/VolunteerDashboardPage';
import TaskManagementPage from './pages/TaskManagementPage';
import FeedbackPage from './pages/FeedbackPage';
import PaymentGatewayPage from './pages/PaymentGatewayPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/events" element={<EventListPage />} />
          <Route path="/events/:id" element={<EventDetailsPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/participant" element={<ParticipantDashboardPage />} />
          <Route path="/volunteer" element={<VolunteerDashboardPage />} />
          <Route path="/tasks" element={<TaskManagementPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/payment-gateway" element={<PaymentGatewayPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}
