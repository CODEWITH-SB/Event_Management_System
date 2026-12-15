import crypto from 'node:crypto';
import pool from '../config/db.js';
import { sanitizeText } from '../middleware/securityMiddleware.js';

const MANUAL_METHODS = ['bKash', 'Nagad', 'Bank Transfer'];
const MOBILE_RE = /^01[3-9]\d{8}$/;
const TXN_REF_RE = /^[A-Za-z0-9_/-]{4,60}$/;

function getGatewaySecret() {
  return process.env.PAYMENT_GATEWAY_SECRET || process.env.JWT_SECRET || 'dev_gateway_secret';
}

function signGatewayPayload(sessionId, amount) {
  return crypto
    .createHmac('sha256', getGatewaySecret())
    .update(`${sessionId}:${Number(amount).toFixed(2)}`)
    .digest('hex');
}

function verifyGatewaySignature(sessionId, amount, signature) {
  if (!signature || typeof signature !== 'string') return false;
  const expected = signGatewayPayload(sessionId, amount);
  const a = Buffer.from(signature, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function submitManualPayment(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const registrationId = Number(req.body.registration_id);
    const paymentMethod = sanitizeText(req.body.payment_method, 50);
    const transactionRef = sanitizeText(req.body.transaction_reference, 150);
    const senderMobile = sanitizeText(req.body.sender_mobile || '', 20);
    const bankName = sanitizeText(req.body.bank_name || '', 100);
    const accountHolderName = sanitizeText(req.body.account_holder_name || '', 100);

    if (!Number.isInteger(registrationId) || registrationId <= 0) {
      return res.status(400).json({ error: 'Valid registration_id is required.' });
    }
    if (!MANUAL_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        error: 'Manual payment method must be bKash, Nagad, or Bank Transfer.',
      });
    }
    if (!TXN_REF_RE.test(transactionRef)) {
      return res.status(400).json({
        error:
          'Invalid transaction reference. Use 4–60 alphanumeric characters, dashes, slashes, or underscores.',
      });
    }

    if (paymentMethod === 'bKash' || paymentMethod === 'Nagad') {
      if (!MOBILE_RE.test(senderMobile)) {
        return res.status(400).json({
          error: `Valid 11-digit ${paymentMethod} sender mobile number (01XXXXXXXXX) is required.`,
        });
      }
    } else if (paymentMethod === 'Bank Transfer') {
      if (bankName.length < 2 || accountHolderName.length < 2) {
        return res.status(400).json({
          error: 'Bank Name and Account Holder Name are required for Bank Transfer.',
        });
      }
    }

    await connection.beginTransaction();

    const [regRows] = await connection.execute(
      `SELECT r.registration_id, r.participant_id, r.status, e.registration_fee
       FROM registrations r
       INNER JOIN events e ON r.event_id = e.event_id
       WHERE r.registration_id = ? FOR UPDATE`,
      [registrationId]
    );
    if (!regRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Registration not found.' });
    }
    const reg = regRows[0];

    if (reg.participant_id !== req.user.id) {
      await connection.rollback();
      return res.status(403).json({ error: 'You can only submit payments for your own registrations.' });
    }
    if (reg.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({ error: 'Cannot pay for a cancelled registration.' });
    }

    const amount = Number(reg.registration_fee || 0);
    if (amount <= 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'This event is free and does not require payment.' });
    }

    const [activeTx] = await connection.execute(
      `SELECT transaction_id, payment_status
       FROM transactions
       WHERE registration_id = ? AND payment_status IN ('Pending', 'pending', 'Verified', 'successful')
       LIMIT 1`,
      [registrationId]
    );
    if (activeTx.length) {
      await connection.rollback();
      return res.status(409).json({
        error: `A ${activeTx[0].payment_status} payment already exists for this registration.`,
      });
    }

    const [dupRef] = await connection.execute(
      'SELECT transaction_id FROM transactions WHERE transaction_reference = ? LIMIT 1',
      [transactionRef]
    );
    if (dupRef.length) {
      await connection.rollback();
      return res.status(409).json({
        error: 'This transaction reference has already been submitted.',
      });
    }

    const idempotencyKey = `man_${registrationId}_${crypto.randomUUID()}`;
    const [insertRes] = await connection.execute(
      `INSERT INTO transactions (
        registration_id, amount, payment_method, sender_mobile, bank_name, account_holder_name,
        transaction_reference, idempotency_key, payment_date, payment_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(6), 'Pending')`,
      [
        registrationId,
        amount,
        paymentMethod,
        paymentMethod === 'Bank Transfer' ? null : senderMobile,
        paymentMethod === 'Bank Transfer' ? bankName : null,
        paymentMethod === 'Bank Transfer' ? accountHolderName : null,
        transactionRef,
        idempotencyKey,
      ]
    );

    await connection.commit();

    const [createdRows] = await pool.execute(
      'SELECT * FROM transactions WHERE transaction_id = ?',
      [insertRes.insertId]
    );

    return res.status(201).json({
      message: 'Payment submitted and awaiting Admin verification.',
      transaction: createdRows[0],
    });
  } catch (err) {
    await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Duplicate transaction reference.' });
    }
    return next(err);
  } finally {
    connection.release();
  }
}

export async function createCardCheckoutSession(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const registrationId = Number(req.body.registration_id);
    if (!Number.isInteger(registrationId) || registrationId <= 0) {
      return res.status(400).json({ error: 'Valid registration_id is required.' });
    }

    await connection.beginTransaction();

    const [regRows] = await connection.execute(
      `SELECT r.registration_id, r.participant_id, r.status, e.event_name, e.registration_fee
       FROM registrations r
       INNER JOIN events e ON r.event_id = e.event_id
       WHERE r.registration_id = ? FOR UPDATE`,
      [registrationId]
    );
    if (!regRows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Registration not found.' });
    }
    const reg = regRows[0];

    if (reg.participant_id !== req.user.id) {
      await connection.rollback();
      return res.status(403).json({ error: 'You can only initiate payment for your own registration.' });
    }
    if (reg.status === 'cancelled') {
      await connection.rollback();
      return res.status(400).json({ error: 'Cannot pay for a cancelled registration.' });
    }

    const amount = Number(reg.registration_fee || 0);
    if (amount <= 0) {
      await connection.rollback();
      return res.status(400).json({ error: 'Free events do not require card checkout.' });
    }

    const [activeTx] = await connection.execute(
      `SELECT transaction_id, payment_status
       FROM transactions
       WHERE registration_id = ? AND payment_status IN ('Pending', 'pending', 'Verified', 'successful')
       LIMIT 1`,
      [registrationId]
    );
    if (activeTx.length) {
      await connection.rollback();
      return res.status(409).json({
        error: `A ${activeTx[0].payment_status} payment already exists for this registration.`,
      });
    }

    const sessionId = `gw_test_${crypto.randomUUID()}`;
    const idempotencyKey = `card_${registrationId}_${crypto.randomUUID()}`;
    const signature = signGatewayPayload(sessionId, amount);

    const [insertRes] = await connection.execute(
      `INSERT INTO transactions (
        registration_id, amount, payment_method, gateway_session_id,
        idempotency_key, payment_date, payment_status
      ) VALUES (?, ?, 'Card', ?, ?, NOW(6), 'Pending')`,
      [registrationId, amount, sessionId, idempotencyKey]
    );

    await connection.commit();

    return res.status(201).json({
      transaction_id: insertRes.insertId,
      session_id: sessionId,
      signature,
      amount,
      event_name: reg.event_name,
      mode: 'sandbox_test',
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function handleCardGatewayWebhook(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const sessionId = sanitizeText(req.body.session_id || '', 150);
    const signature = String(req.body.signature || '');
    const outcome = String(req.body.outcome || '').toLowerCase();

    if (!sessionId || !['verified', 'failed'].includes(outcome)) {
      return res.status(400).json({ error: 'Valid session_id and outcome (verified|failed) are required.' });
    }

    await connection.beginTransaction();

    const [rows] = await connection.execute(
      'SELECT * FROM transactions WHERE gateway_session_id = ? FOR UPDATE',
      [sessionId]
    );
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Gateway checkout session not found.' });
    }
    const tx = rows[0];

    if (!verifyGatewaySignature(sessionId, tx.amount, signature)) {
      await connection.rollback();
      return res.status(401).json({ error: 'Invalid payment gateway signature.' });
    }

    if (tx.payment_status !== 'Pending' && tx.payment_status !== 'pending') {
      await connection.rollback();
      return res.status(409).json({ error: `Transaction is already ${tx.payment_status}.` });
    }

    if (outcome === 'verified') {
      const gatewayRef = `GW-TEST-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      await connection.execute(
        `UPDATE transactions
         SET payment_status = 'Verified', transaction_reference = ?, verified_at = NOW(6), rejection_reason = NULL
         WHERE transaction_id = ?`,
        [gatewayRef, tx.transaction_id]
      );
      await connection.execute(
        "UPDATE registrations SET status = 'confirmed' WHERE registration_id = ?",
        [tx.registration_id]
      );
    } else {
      await connection.execute(
        `UPDATE transactions
         SET payment_status = 'Failed', rejection_reason = 'Test gateway card authorization failed.'
         WHERE transaction_id = ?`,
        [tx.transaction_id]
      );
    }

    await connection.commit();
    return res.json({
      message: outcome === 'verified' ? 'Test card payment verified.' : 'Test card payment marked Failed.',
      transaction_id: tx.transaction_id,
      payment_status: outcome === 'verified' ? 'Verified' : 'Failed',
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function getMyPayments(req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT
        tx.transaction_id,
        tx.registration_id,
        tx.amount,
        tx.payment_method,
        tx.sender_mobile,
        tx.bank_name,
        tx.account_holder_name,
        tx.transaction_reference,
        tx.payment_date,
        CASE WHEN tx.payment_status = 'successful' THEN 'Verified'
             WHEN tx.payment_status = 'pending' THEN 'Pending'
             WHEN tx.payment_status = 'failed' THEN 'Failed'
             ELSE tx.payment_status END AS payment_status,
        tx.verified_at,
        tx.rejection_reason,
        r.status AS registration_status,
        e.event_id,
        e.event_name,
        e.event_start
       FROM transactions tx
       INNER JOIN registrations r ON tx.registration_id = r.registration_id
       INNER JOIN events e ON r.event_id = e.event_id
       WHERE r.participant_id = ?
       ORDER BY tx.transaction_id DESC`,
      [req.user.id]
    );
    return res.json({ payments: rows });
  } catch (err) {
    return next(err);
  }
}

export async function getAdminPayments(req, res, next) {
  try {
    const statusFilter = sanitizeText(req.query.status || '', 30);

    let query = `
      SELECT
        tx.transaction_id,
        tx.registration_id,
        tx.amount,
        tx.payment_method,
        tx.sender_mobile,
        tx.bank_name,
        tx.account_holder_name,
        tx.transaction_reference,
        tx.payment_date,
        CASE WHEN tx.payment_status = 'successful' THEN 'Verified'
             WHEN tx.payment_status = 'pending' THEN 'Pending'
             WHEN tx.payment_status = 'failed' THEN 'Failed'
             ELSE tx.payment_status END AS payment_status,
        tx.verified_by_admin_id,
        a.name AS verified_by_admin_name,
        tx.verified_at,
        tx.rejection_reason,
        r.status AS registration_status,
        p.participant_id,
        p.name AS participant_name,
        p.student_id,
        p.email AS participant_email,
        e.event_id,
        e.event_name
      FROM transactions tx
      INNER JOIN registrations r ON tx.registration_id = r.registration_id
      INNER JOIN participants p ON r.participant_id = p.participant_id
      INNER JOIN events e ON r.event_id = e.event_id
      LEFT JOIN admins a ON tx.verified_by_admin_id = a.admin_id
    `;
    const params = [];

    if (statusFilter && statusFilter !== 'All') {
      if (statusFilter === 'Verified') {
        query += " WHERE tx.payment_status IN ('Verified', 'successful')";
      } else if (statusFilter === 'Pending') {
        query += " WHERE tx.payment_status IN ('Pending', 'pending')";
      } else if (statusFilter === 'Failed') {
        query += " WHERE tx.payment_status IN ('Failed', 'failed')";
      } else {
        query += ' WHERE tx.payment_status = ?';
        params.push(statusFilter);
      }
    }

    query += ' ORDER BY tx.transaction_id DESC';
    const [rows] = await pool.execute(query, params);
    return res.json({ payments: rows });
  } catch (err) {
    return next(err);
  }
}

export async function getPaymentById(req, res, next) {
  try {
    const txId = Number(req.params.id);
    if (!Number.isInteger(txId) || txId <= 0) {
      return res.status(400).json({ error: 'Invalid payment ID.' });
    }

    const [rows] = await pool.execute(
      `SELECT tx.*, r.participant_id, r.status AS registration_status, e.event_name
       FROM transactions tx
       INNER JOIN registrations r ON tx.registration_id = r.registration_id
       INNER JOIN events e ON r.event_id = e.event_id
       WHERE tx.transaction_id = ? LIMIT 1`,
      [txId]
    );
    if (!rows.length) {
      return res.status(404).json({ error: 'Payment not found.' });
    }

    const tx = rows[0];
    if (req.user.role !== 'Admin' && tx.participant_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied. You can only view your own payments.' });
    }

    return res.json({ payment: tx });
  } catch (err) {
    return next(err);
  }
}

export async function verifyPayment(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const txId = Number(req.params.id);
    if (!Number.isInteger(txId) || txId <= 0) {
      return res.status(400).json({ error: 'Invalid payment ID.' });
    }

    await connection.beginTransaction();

    const [rows] = await connection.execute(
      'SELECT * FROM transactions WHERE transaction_id = ? FOR UPDATE',
      [txId]
    );
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Payment not found.' });
    }
    const tx = rows[0];

    if (tx.payment_status !== 'Pending' && tx.payment_status !== 'pending') {
      await connection.rollback();
      return res.status(409).json({
        error: `Only Pending payments can be verified (current status: ${tx.payment_status}).`,
      });
    }

    await connection.execute(
      `UPDATE transactions
       SET payment_status = 'Verified', verified_by_admin_id = ?, verified_at = NOW(6), rejection_reason = NULL
       WHERE transaction_id = ?`,
      [req.user.id, txId]
    );

    await connection.execute(
      "UPDATE registrations SET status = 'confirmed' WHERE registration_id = ?",
      [tx.registration_id]
    );

    await connection.commit();
    return res.json({
      message: 'Payment verified and registration confirmed.',
      transaction_id: txId,
      payment_status: 'Verified',
      verified_by_admin_id: req.user.id,
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}

export async function rejectPayment(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const txId = Number(req.params.id);
    const reason = sanitizeText(req.body.rejection_reason || '', 255);

    if (!Number.isInteger(txId) || txId <= 0) {
      return res.status(400).json({ error: 'Invalid payment ID.' });
    }
    if (reason.length < 3) {
      return res.status(400).json({ error: 'A rejection reason (at least 3 characters) is required.' });
    }

    await connection.beginTransaction();

    const [rows] = await connection.execute(
      'SELECT * FROM transactions WHERE transaction_id = ? FOR UPDATE',
      [txId]
    );
    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'Payment not found.' });
    }
    const tx = rows[0];

    if (tx.payment_status !== 'Pending' && tx.payment_status !== 'pending') {
      await connection.rollback();
      return res.status(409).json({
        error: `Only Pending payments can be rejected (current status: ${tx.payment_status}).`,
      });
    }

    await connection.execute(
      `UPDATE transactions
       SET payment_status = 'Rejected', verified_by_admin_id = ?, verified_at = NOW(6), rejection_reason = ?
       WHERE transaction_id = ?`,
      [req.user.id, reason, txId]
    );

    await connection.commit();
    return res.json({
      message: 'Payment rejected.',
      transaction_id: txId,
      payment_status: 'Rejected',
      rejection_reason: reason,
    });
  } catch (err) {
    await connection.rollback();
    return next(err);
  } finally {
    connection.release();
  }
}
