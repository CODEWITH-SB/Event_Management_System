import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import '../components/common/NotificationContainer.css';

const NotificationContext = createContext(null);

function sanitizeUserMessage(rawMessage, fallback) {
  const msg = typeof rawMessage === 'string' ? rawMessage.trim() : '';
  if (!msg) return fallback;
  if (
    msg.includes('Failed to fetch') ||
    msg.includes('NetworkError') ||
    msg.includes('ECONNREFUSED')
  ) {
    return 'Unable to connect to the server. Please check your network connection and ensure the backend is running.';
  }
  if (/\bER_[A-Z_]+\b/.test(msg) || msg.includes('SQL syntax') || msg.includes('\n    at ')) {
    return fallback;
  }
  return msg;
}

function NotificationIcon({ type }) {
  if (type === 'success') {
    return (
      <svg className="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="12" cy="12" r="10" />
        <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'warning') {
    return (
      <svg className="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (type === 'error') {
    return (
      <svg className="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <circle cx="12" cy="12" r="10" />
        <path d="m15 9-6 6m0-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="notification-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4m0-4h.01" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NotificationProvider({ children }) {
  const [items, setItems] = useState([]);
  const timersRef = useRef(new Map());

  const dismissNotification = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ type = 'info', title, message, duration }) => {
      const safeType = ['error', 'success', 'warning', 'info'].includes(type) ? type : 'info';
      const defaultTitle =
        safeType === 'error'
          ? 'Error'
          : safeType === 'success'
          ? 'Success'
          : safeType === 'warning'
          ? 'Warning'
          : 'Notice';
      const cleanMessage = sanitizeUserMessage(
        message,
        safeType === 'error' ? 'An unexpected error occurred. Please try again.' : ''
      );
      if (!cleanMessage) return null;

      const cleanTitle = title || defaultTitle;
      const dedupeKey = `${safeType}::${cleanMessage.toLowerCase()}`;

      let createdId = null;
      setItems((prev) => {
        if (prev.some((item) => item.dedupeKey === dedupeKey)) {
          return prev;
        }
        createdId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const next = [
          ...prev.slice(-4),
          {
            id: createdId,
            dedupeKey,
            type: safeType,
            title: cleanTitle,
            message: cleanMessage,
          },
        ];
        const ms = duration ?? (safeType === 'error' ? 6000 : 4200);
        if (ms > 0) {
          const t = setTimeout(() => dismissNotification(createdId), ms);
          timersRef.current.set(createdId, t);
        }
        return next;
      });
      return createdId;
    },
    [dismissNotification]
  );

  const notifySuccess = useCallback(
    (message, title = 'Success') => notify({ type: 'success', title, message }),
    [notify]
  );
  const notifyError = useCallback(
    (message, title = 'Error') => notify({ type: 'error', title, message }),
    [notify]
  );
  const notifyWarning = useCallback(
    (message, title = 'Warning') => notify({ type: 'warning', title, message }),
    [notify]
  );
  const notifyInfo = useCallback(
    (message, title = 'Notice') => notify({ type: 'info', title, message }),
    [notify]
  );

  const value = useMemo(
    () => ({
      notify,
      notifySuccess,
      notifyError,
      notifyWarning,
      notifyInfo,
      dismissNotification,
    }),
    [notify, notifySuccess, notifyError, notifyWarning, notifyInfo, dismissNotification]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <div className="notification-viewport" aria-live="polite" aria-atomic="false">
        {items.map((item) => (
          <div
            key={item.id}
            role={item.type === 'error' ? 'alert' : 'status'}
            className={`notification-toast notification-toast--${item.type}`}
          >
            <NotificationIcon type={item.type} />
            <div className="notification-body">
              <div className="notification-title">{item.title}</div>
              <div className="notification-message">{item.message}</div>
            </div>
            <button
              type="button"
              className="notification-close"
              aria-label="Close notification"
              onClick={() => dismissNotification(item.id)}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useNotification must be used inside NotificationProvider');
  }
  return ctx;
}
