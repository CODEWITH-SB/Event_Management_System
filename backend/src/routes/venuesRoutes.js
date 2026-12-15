import { Router } from 'express';
import {
  createVenue,
  deleteVenue,
  getAllVenues,
  getAvailableVenues,
  updateVenue,
} from '../controllers/venuesController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', getAllVenues);
router.get('/available', getAvailableVenues);
router.post('/', authenticateToken, authorizeRoles('Admin'), createVenue);
router.put('/:id', authenticateToken, authorizeRoles('Admin'), updateVenue);
router.delete('/:id', authenticateToken, authorizeRoles('Admin'), deleteVenue);

export default router;
