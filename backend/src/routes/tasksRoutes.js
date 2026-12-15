import { Router } from 'express';
import {
  assignTask,
  createTask,
  deleteTask,
  getTasks,
  removeTaskAssignment,
  updateAssignmentStatus,
} from '../controllers/tasksController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', authenticateToken, authorizeRoles('Admin', 'Volunteer'), getTasks);
router.post('/', authenticateToken, authorizeRoles('Admin'), createTask);
router.post('/:id/assign', authenticateToken, authorizeRoles('Admin', 'Volunteer'), assignTask);
router.post('/:id/join', authenticateToken, authorizeRoles('Volunteer'), assignTask);
router.patch(
  '/assignments/:assignmentId/status',
  authenticateToken,
  authorizeRoles('Admin', 'Volunteer'),
  updateAssignmentStatus
);
router.delete(
  '/assignments/:assignmentId',
  authenticateToken,
  authorizeRoles('Admin', 'Volunteer'),
  removeTaskAssignment
);
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), deleteTask);

export default router;
