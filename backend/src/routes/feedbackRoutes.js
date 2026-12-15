import { Router } from 'express';
import { getFeedback, submitFeedback } from '../controllers/feedbackController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', getFeedback);
router.post(
  '/',
  authenticateToken,
  authorizeRoles('Participant', 'Admin'),
  submitFeedback
);

export default router;
