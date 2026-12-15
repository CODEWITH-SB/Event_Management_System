import { Router } from 'express';
import { assignVolunteerToEvent, getVolunteers } from '../controllers/volunteersController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', authenticateToken, authorizeRoles('Admin', 'Volunteer'), getVolunteers);
router.post('/assign', authenticateToken, authorizeRoles('Admin'), assignVolunteerToEvent);

export default router;
