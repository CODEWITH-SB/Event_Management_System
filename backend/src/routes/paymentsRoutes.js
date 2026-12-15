import { Router } from 'express';
import {
  createCardCheckoutSession,
  getAdminPayments,
  getMyPayments,
  getPaymentById,
  handleCardGatewayWebhook,
  rejectPayment,
  submitManualPayment,
  verifyPayment,
} from '../controllers/paymentsController.js';
import { authenticateToken, authorizeRoles } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/submit', authenticateToken, authorizeRoles('Participant'), submitManualPayment);
router.post(
  '/card/checkout',
  authenticateToken,
  authorizeRoles('Participant'),
  createCardCheckoutSession
);
router.post('/card/webhook', handleCardGatewayWebhook);
router.get('/my', authenticateToken, authorizeRoles('Participant'), getMyPayments);
router.get('/admin', authenticateToken, authorizeRoles('Admin'), getAdminPayments);
router.get('/:id', authenticateToken, authorizeRoles('Participant', 'Admin'), getPaymentById);
router.patch('/:id/verify', authenticateToken, authorizeRoles('Admin'), verifyPayment);
router.patch('/:id/reject', authenticateToken, authorizeRoles('Admin'), rejectPayment);

export default router;
