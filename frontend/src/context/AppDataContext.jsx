import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/apiClient';
import { useNotification } from './NotificationContext';

const AppDataContext = createContext(null);

function normalizeEvent(ev) {
  const start = ev.event_start ? new Date(ev.event_start) : null;
  const end = ev.event_end ? new Date(ev.event_end) : null;
  const dateStr = start && !Number.isNaN(start.getTime()) ? start.toISOString().slice(0, 10) : '';
  const startTimeStr =
    start && !Number.isNaN(start.getTime())
      ? start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
  const endTimeStr =
    end && !Number.isNaN(end.getTime())
      ? end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
  const timeStr = endTimeStr ? `${startTimeStr} - ${endTimeStr}` : startTimeStr;

  const palette = ['#1e3a8a', '#0d9488', '#4338ca', '#0369a1', '#b45309', '#334155'];
  const bannerColor = palette[(Number(ev.event_id || 1) - 1) % palette.length];
  const fee = Number(ev.registration_fee || 0);

  return {
    id: ev.event_id,
    event_id: ev.event_id,
    admin_id: ev.admin_id,
    venue_id: ev.venue_id,
    title: ev.event_name,
    event_name: ev.event_name,
    event_start: ev.event_start,
    event_end: ev.event_end,
    date: dateStr,
    time: timeStr,
    venue: ev.venue,
    venue_max_capacity: ev.venue_max_capacity,
    organizer: ev.admin_name || 'University Admin',
    registration_fee: fee,
    category: fee === 0 ? 'Free Event' : `Fee $${fee.toFixed(2)}`,
    capacity: Number(ev.max_participants || 0),
    max_participants: Number(ev.max_participants || 0),
    registeredCount: Number(ev.registered_count || 0),
    avg_rating: ev.avg_rating !== null && ev.avg_rating !== undefined ? Number(ev.avg_rating) : null,
    feedback_count: Number(ev.feedback_count || 0),
    status: ev.status || 'Upcoming',
    status_overridden: Boolean(ev.status_overridden),
    featured: true,
    bannerColor,
    shortDescription: `Hosted by ${ev.admin_name || 'University Admin'} at ${ev.venue}. ${
      fee === 0 ? 'Free campus entry.' : `Registration fee: $${fee.toFixed(2)}.`
    }`,
    description: `Scheduled at ${ev.venue} starting ${dateStr} ${timeStr}. Organized by ${
      ev.admin_name || 'University Admin'
    }. Maximum capacity is ${ev.max_participants} participants.`,
    schedule: [
      { time: timeStr || 'Start', activity: `${ev.event_name} — Main Session at ${ev.venue}` },
    ],
  };
}

export function AppDataProvider({ children }) {
  const { notifyError } = useNotification();
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [events, setEvents] = useState([]);
  const [venues, setVenues] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [volunteerAssignments, setVolunteerAssignments] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [feedbackStats, setFeedbackStats] = useState({ overall_average: 0, event_ratings: [] });
  const [publicStats, setPublicStats] = useState(null);
  const [backendConnected, setBackendConnected] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [apiError, setApiError] = useState('');

  const loadPublicData = useCallback(async () => {
    try {
      const [healthRes, eventsRes, feedbackRes, statsRes, venuesRes] = await Promise.all([
        apiRequest('/health'),
        apiRequest('/events'),
        apiRequest('/feedback'),
        apiRequest('/stats'),
        apiRequest('/venues'),
      ]);
      setEvents((eventsRes.events || []).map(normalizeEvent));
      setVenues(venuesRes.venues || []);
      setFeedbackList(feedbackRes.feedback || []);
      setFeedbackStats({
        overall_average: feedbackRes.overall_average || 0,
        event_ratings: feedbackRes.event_ratings || [],
      });
      setPublicStats(statsRes);
      setBackendConnected(Boolean(healthRes?.dbConnected));
      setApiError('');
    } catch (err) {
      setBackendConnected(false);
      const msg = err.message || 'Unable to connect to backend API.';
      setApiError(msg);
      notifyError(msg, 'Connection Error');
    } finally {
      setDataLoading(false);
    }
  }, []);

  const loadProtectedData = useCallback(async (user) => {
    if (!user) {
      setRegistrations([]);
      setPayments([]);
      setTasks([]);
      setVolunteers([]);
      setVolunteerAssignments([]);
      return;
    }

    try {
      if (user.role === 'Admin' || user.role === 'Participant') {
        const [regRes, payRes] = await Promise.all([
          apiRequest('/registrations'),
          apiRequest(user.role === 'Admin' ? '/payments/admin' : '/payments/my'),
        ]);
        setRegistrations(regRes.registrations || []);
        setPayments(payRes.payments || []);
      } else {
        setRegistrations([]);
        setPayments([]);
      }

      if (user.role === 'Admin' || user.role === 'Volunteer') {
        const [volRes, taskRes] = await Promise.all([
          apiRequest('/volunteers'),
          apiRequest('/tasks'),
        ]);
        setVolunteers(volRes.volunteers || []);
        setVolunteerAssignments(volRes.event_assignments || []);
        setTasks(taskRes.tasks || []);
      } else {
        setVolunteers([]);
        setVolunteerAssignments([]);
        setTasks([]);
      }
    } catch (err) {
      setApiError(err.message);
      notifyError(err.message, 'Data Load Failed');
    }
  }, [notifyError]);

  const refreshAll = useCallback(
    async (userOverride = authUser) => {
      await loadPublicData();
      await loadProtectedData(userOverride);
    },
    [authUser, loadPublicData, loadProtectedData]
  );

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      await loadPublicData();
      const token = getStoredToken();
      if (token) {
        try {
          const meRes = await apiRequest('/auth/me');
          if (active && meRes.user) {
            setAuthUser(meRes.user);
            await loadProtectedData(meRes.user);
          }
        } catch {
          setStoredToken(null);
          if (active) setAuthUser(null);
        }
      }
      if (active) setAuthLoading(false);
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [loadPublicData, loadProtectedData]);

  // --- Auth Actions ---
  const loginUser = async ({ email, password, role }) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    });
    setStoredToken(res.token);
    setAuthUser(res.user);
    await refreshAll(res.user);
    return res.user;
  };

  const registerUser = async (payload) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(res.token);
    setAuthUser(res.user);
    await refreshAll(res.user);
    return res.user;
  };

  const logoutUser = () => {
    setStoredToken(null);
    setAuthUser(null);
    setRegistrations([]);
    setPayments([]);
    setTasks([]);
    setVolunteers([]);
    setVolunteerAssignments([]);
  };

  const updateProfile = async (payload) => {
    const res = await apiRequest('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (res.user) {
      setAuthUser(res.user);
    }
    await refreshAll(res.user || authUser);
    return res;
  };

  const fetchAccounts = async () => {
    const res = await apiRequest('/auth/accounts');
    return res.accounts || [];
  };

  const createAccountAsAdmin = async (payload) => {
    const res = await apiRequest('/auth/accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAll();
    return res.user;
  };

  const updateAccountAsAdmin = async (role, id, payload) => {
    const res = await apiRequest(`/auth/accounts/${encodeURIComponent(role)}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await refreshAll();
    return res.user;
  };

  // --- Event Actions (Admin) ---
  const addEvent = async (eventInput) => {
    const res = await apiRequest('/events', {
      method: 'POST',
      body: JSON.stringify(eventInput),
    });
    await refreshAll();
    return normalizeEvent(res.event);
  };

  const updateEvent = async (eventId, updates) => {
    const res = await apiRequest(`/events/${eventId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    await refreshAll();
    return normalizeEvent(res.event);
  };

  const updateEventStatus = async (eventId, status) => {
    const res = await apiRequest(`/events/${eventId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await refreshAll();
    return res;
  };

  const deleteEvent = async (eventId) => {
    await apiRequest(`/events/${eventId}`, { method: 'DELETE' });
    await refreshAll();
  };

  // --- Registration Actions ---
  const getParticipantRegistrationForEvent = (eventId) =>
    registrations.find(
      (r) => r.event_id === Number(eventId) && r.status !== 'cancelled'
    ) || null;

  const isParticipantRegistered = (eventId) =>
    Boolean(getParticipantRegistrationForEvent(eventId));

  const registerForEvent = async (eventId, paymentMethod = null) => {
    try {
      const res = await apiRequest('/registrations', {
        method: 'POST',
        body: JSON.stringify({ event_id: eventId, payment_method: paymentMethod }),
      });
      await refreshAll();
      return { ok: true, message: res.message || 'Registration confirmed!', registration: res.registration };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  };

  const cancelRegistrationById = async (registrationId) => {
    await apiRequest(`/registrations/${registrationId}/cancel`, {
      method: 'PATCH',
    });
    await refreshAll();
  };

  const cancelRegistrationForEvent = async (eventId) => {
    const reg = getParticipantRegistrationForEvent(eventId);
    if (!reg) return;
    await cancelRegistrationById(reg.registration_id);
  };

  const updateRegistrationStatus = async (registrationId, status) => {
    await apiRequest(`/registrations/${registrationId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await refreshAll();
  };

  const recordAttendance = async (registrationId, status = 'present') => {
    await apiRequest(`/registrations/${registrationId}/attendance`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    await refreshAll();
  };

  // --- Volunteer & Task Actions ---
  const assignVolunteerToEvent = async (eventId, volunteerId) => {
    await apiRequest('/volunteers/assign', {
      method: 'POST',
      body: JSON.stringify({ event_id: eventId, volunteer_id: volunteerId }),
    });
    await refreshAll();
  };

  const unassignVolunteerFromEvent = async (volunteerId, eventId) => {
    await apiRequest(`/volunteers/${volunteerId}/events/${eventId}`, {
      method: 'DELETE',
    });
    await refreshAll();
  };

  const addTask = async (taskInput) => {
    const res = await apiRequest('/tasks', {
      method: 'POST',
      body: JSON.stringify(taskInput),
    });
    await refreshAll();
    return res.task;
  };

  const joinTask = async (taskId) => {
    await apiRequest(`/tasks/${taskId}/join`, {
      method: 'POST',
    });
    await refreshAll();
  };

  const removeTaskAssignment = async (assignmentId) => {
    await apiRequest(`/tasks/assignments/${assignmentId}`, {
      method: 'DELETE',
    });
    await refreshAll();
  };

  const updateTaskStatus = async (assignmentId, status) => {
    await apiRequest(`/tasks/assignments/${assignmentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await refreshAll();
  };

  const deleteTask = async (taskId) => {
    await apiRequest(`/tasks/${taskId}`, { method: 'DELETE' });
    await refreshAll();
  };

  // --- Payment Actions ---
  const submitManualPayment = async (payload) => {
    const res = await apiRequest('/payments/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAll();
    return res;
  };

  const verifyPayment = async (transactionId) => {
    const res = await apiRequest(`/payments/${transactionId}/verify`, {
      method: 'PATCH',
    });
    await refreshAll();
    return res;
  };

  const rejectPayment = async (transactionId, rejectionReason) => {
    const res = await apiRequest(`/payments/${transactionId}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ rejection_reason: rejectionReason }),
    });
    await refreshAll();
    return res;
  };

  const addVenue = async (venueInput) => {
    const res = await apiRequest('/venues', {
      method: 'POST',
      body: JSON.stringify(venueInput),
    });
    await refreshAll();
    return res.venue;
  };

  const updateVenue = async (venueId, updates) => {
    const res = await apiRequest(`/venues/${encodeURIComponent(venueId)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    await refreshAll();
    return res.venue;
  };

  const deleteVenue = async (venueId) => {
    await apiRequest(`/venues/${encodeURIComponent(venueId)}`, { method: 'DELETE' });
    await refreshAll();
  };

  // --- Feedback Actions ---
  const addFeedback = async ({ event_id, registration_id, rating, comments }) => {
    const res = await apiRequest('/feedback', {
      method: 'POST',
      body: JSON.stringify({ event_id, registration_id, rating, comments }),
    });
    await refreshAll();
    return res.feedback;
  };

  const value = useMemo(
    () => ({
      authUser,
      authLoading,
      dataLoading,
      apiError,
      events,
      venues,
      registrations,
      payments,
      tasks,
      volunteers,
      volunteerAssignments,
      feedbackList,
      feedbackStats,
      publicStats,
      backendConnected,
      refreshAll,
      loginUser,
      registerUser,
      logoutUser,
      updateProfile,
      fetchAccounts,
      createAccountAsAdmin,
      updateAccountAsAdmin,
      addEvent,
      updateEvent,
      updateEventStatus,
      deleteEvent,
      getParticipantRegistrationForEvent,
      isParticipantRegistered,
      registerForEvent,
      cancelRegistrationById,
      cancelRegistrationForEvent,
      updateRegistrationStatus,
      recordAttendance,
      assignVolunteerToEvent,
      unassignVolunteerFromEvent,
      addTask,
      joinTask,
      removeTaskAssignment,
      updateTaskStatus,
      deleteTask,
      addVenue,
      updateVenue,
      deleteVenue,
      submitManualPayment,
      verifyPayment,
      rejectPayment,
      addFeedback,
    }),
    [
      authUser,
      authLoading,
      dataLoading,
      apiError,
      events,
      venues,
      registrations,
      payments,
      tasks,
      volunteers,
      volunteerAssignments,
      feedbackList,
      feedbackStats,
      publicStats,
      backendConnected,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside an AppDataProvider');
  }
  return ctx;
}
