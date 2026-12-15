import express from 'express';
import cors from 'cors';
import pool, { testDatabaseConnection } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import eventsRoutes from './routes/eventsRoutes.js';
import registrationsRoutes from './routes/registrationsRoutes.js';
import volunteersRoutes from './routes/volunteersRoutes.js';
import tasksRoutes from './routes/tasksRoutes.js';
import feedbackRoutes from './routes/feedbackRoutes.js';
import paymentsRoutes from './routes/paymentsRoutes.js';
import venuesRoutes from './routes/venuesRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import { securityHeaders } from './middleware/securityMiddleware.js';
import { createRateLimiter } from './middleware/rateLimitMiddleware.js';
import { syncAutomaticEventStatuses } from './services/eventStatusService.js';

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'Too many authentication requests. Please wait before trying again.',
});

const paymentRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Too many payment requests. Please wait before trying again.',
});

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', async (_req, res) => {
  try {
    const dbStatus = await testDatabaseConnection();
    return res.json({ status: 'ok', database: dbStatus.database, dbConnected: true });
  } catch (err) {
    return res.status(503).json({
      status: 'degraded',
      dbConnected: false,
      error: err.message,
    });
  }
});

app.get('/api/stats', async (_req, res, next) => {
  try {
    await syncAutomaticEventStatuses();
    const [[eventCounts]] = await pool.execute(
      `SELECT
        COUNT(*) AS total_events,
        SUM(CASE WHEN status = 'Upcoming' THEN 1 ELSE 0 END) AS upcoming_events,
        COALESCE(SUM(max_participants), 0) AS total_capacity
       FROM events`
    );
    const [[regCounts]] = await pool.execute(
      `SELECT
        COUNT(*) AS total_registrations,
        SUM(CASE WHEN status <> 'cancelled' THEN 1 ELSE 0 END) AS active_registrations
       FROM registrations`
    );
    const [[participantCounts]] = await pool.execute(
      'SELECT COUNT(*) AS total_participants FROM participants'
    );
    const [[volunteerCounts]] = await pool.execute(
      'SELECT COUNT(*) AS total_volunteers FROM volunteers'
    );
    const [[taskCounts]] = await pool.execute(
      'SELECT COUNT(*) AS total_tasks FROM tasks'
    );
    const [[feedbackCounts]] = await pool.execute(
      'SELECT COUNT(*) AS total_feedback, ROUND(AVG(rating), 2) AS average_rating FROM feedback'
    );

    return res.json({
      total_events: Number(eventCounts.total_events || 0),
      upcoming_events: Number(eventCounts.upcoming_events || 0),
      total_capacity: Number(eventCounts.total_capacity || 0),
      total_registrations: Number(regCounts.total_registrations || 0),
      active_registrations: Number(regCounts.active_registrations || 0),
      total_participants: Number(participantCounts.total_participants || 0),
      total_volunteers: Number(volunteerCounts.total_volunteers || 0),
      total_tasks: Number(taskCounts.total_tasks || 0),
      total_feedback: Number(feedbackCounts.total_feedback || 0),
      average_rating:
        feedbackCounts.average_rating !== null ? Number(feedbackCounts.average_rating) : 0,
    });
  } catch (err) {
    return next(err);
  }
});

app.use('/api/auth', authRateLimiter, authRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/registrations', registrationsRoutes);
app.use('/api/volunteers', volunteersRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/payments', paymentRateLimiter, paymentsRoutes);
app.use('/api/venues', venuesRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
