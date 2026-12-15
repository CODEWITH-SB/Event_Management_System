import { Router } from 'express';
import {
  createAccountAsAdmin,
  getCurrentUser,
  listAccounts,
  login,
  register,
  updateAccountAsAdmin,
  updateProfile,
} from '../controllers/authController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticateToken, getCurrentUser);
router.put('/profile', authenticateToken, updateProfile);

router.get('/accounts', authenticateToken, authorizeRoles('Admin'), listAccounts);
router.post('/accounts', authenticateToken, authorizeRoles('Admin'), createAccountAsAdmin);
router.put('/accounts/:role/:id', authenticateToken, authorizeRoles('Admin'), updateAccountAsAdmin);

export default router;
