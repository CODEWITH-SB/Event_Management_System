import { Router } from 'express';
import {
  cancelRegistration,
  getRegistrations,
  recordAttendance,
  registerForEvent,
  updateRegistrationStatus,
} from '../controllers/registrationsController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', authenticateToken, getRegistrations);
router.post(
  '/',
  authenticateToken,
  authorizeRoles('Participant', 'Admin'),
  registerForEvent
);
router.patch(
  '/:id/cancel',
  authenticateToken,
  authorizeRoles('Participant', 'Admin'),
  cancelRegistration
);
router.patch(
  '/:id/status',
  authenticateToken,
  authorizeRoles('Admin'),
  updateRegistrationStatus
);
router.post(
  '/:id/attendance',
  authenticateToken,
  authorizeRoles('Admin', 'Volunteer'),
  recordAttendance
);

export default router;
