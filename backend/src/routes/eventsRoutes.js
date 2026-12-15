import { Router } from 'express';
import {
  createEvent,
  deleteEvent,
  getAllEvents,
  getEventById,
  updateEvent,
} from '../controllers/eventsController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', getAllEvents);
router.get('/:id', getEventById);
router.post('/', authenticateToken, authorizeRoles('Admin'), createEvent);
router.put('/:id', authenticateToken, authorizeRoles('Admin'), updateEvent);
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), deleteEvent);

export default router;
