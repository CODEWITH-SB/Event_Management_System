import { Router } from 'express';
import {
  assignVolunteerToEvent,
  getVolunteers,
  unassignVolunteerFromEvent,
} from '../controllers/volunteersController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', authenticateToken, authorizeRoles('Admin', 'Volunteer'), getVolunteers);
router.post('/assign', authenticateToken, authorizeRoles('Admin'), assignVolunteerToEvent);
router.delete(
  '/:volunteerId/events/:eventId',
  authenticateToken,
  authorizeRoles('Admin', 'Volunteer'),
  unassignVolunteerFromEvent
);

export default router;
