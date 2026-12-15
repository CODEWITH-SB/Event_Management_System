import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppData } from '../../context/AppDataContext';
import Modal from '../common/Modal';

export default function PaymentModal({ isOpen, registration, onClose, onSuccess }) {
  const { submitManualPayment, createCardCheckout } = useAppData();
  const navigate = useNavigate();

  const [method, setMethod] = useState('bKash');
  const [senderMobile, setSenderMobile] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!registration) return null;

  const fee = Number(registration.registration_fee || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (method === 'Card') {
      setSubmitting(true);
      try {
        const session = await createCardCheckout(registration.registration_id);
        onClose();
        navigate('/payment-gateway', { state: { session } });
      } catch (err) {
        setError(err.message || 'Could not start test card checkout.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const cleanRef = transactionRef.trim();
    if (!/^[A-Za-z0-9_/-]{4,60}$/.test(cleanRef)) {
      setError('Enter a valid Transaction ID / Reference (4–60 alphanumeric characters).');
      return;
    }

    if ((method === 'bKash' || method === 'Nagad') && !/^01[3-9]\d{8}$/.test(senderMobile.trim())) {
      setError(`Enter a valid 11-digit ${method} mobile number (e.g., 01712345678).`);
      return;
    }

    if (
      method === 'Bank Transfer' &&
      (bankName.trim().length < 2 || accountHolderName.trim().length < 2)
    ) {
      setError('Enter both Bank Name and Account Holder Name.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitManualPayment({
        registration_id: registration.registration_id,
        payment_method: method,
        sender_mobile: senderMobile.trim(),
        bank_name: bankName.trim(),
        account_holder_name: accountHolderName.trim(),
        transaction_reference: cleanRef,
      });
      setSenderMobile('');
      setBankName('');
      setAccountHolderName('');
      setTransactionRef('');
      if (onSuccess) onSuccess(res.message);
      onClose();
    } catch (err) {
      setError(err.message || 'Payment submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} title="Submit Event Payment" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div className="card card-body" style={{ backgroundColor: 'var(--color-surface-muted)' }}>
          <strong>{registration.event_name}</strong>
          <div style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
            Registration #REG-{registration.registration_id} • Amount:{' '}
            <strong>${fee.toFixed(2)}</strong>
          </div>
        </div>

        {error && <div className="notice-banner notice-warning">{error}</div>}

        <div className="form-group">
          <label className="form-label" htmlFor="pay-method-select">
            Payment Method
          </label>
          <select
            id="pay-method-select"
            className="form-control"
            value={method}
            onChange={(e) => {
              setMethod(e.target.value);
              setError('');
            }}
          >
            <option value="bKash">bKash (Manual Verification)</option>
            <option value="Nagad">Nagad (Manual Verification)</option>
            <option value="Bank Transfer">Bank Transfer (Manual Verification)</option>
            <option value="Card">Card Payment (Test-Mode Gateway)</option>
          </select>
        </div>

        {(method === 'bKash' || method === 'Nagad') && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="sender-mobile">
                {method} Sender Mobile Number
              </label>
              <input
                id="sender-mobile"
                className="form-control"
                placeholder="017XXXXXXXX"
                value={senderMobile}
                onChange={(e) => setSenderMobile(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="txn-ref">
                {method} Transaction ID
              </label>
              <input
                id="txn-ref"
                className="form-control"
                placeholder="e.g., BKH8A92K10"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
              />
            </div>

            <div className="notice-banner notice-info">
              <span>
                Manual {method} payments remain <strong>Pending</strong> until verified by an
                Administrator.
              </span>
            </div>
          </>
        )}

        {method === 'Bank Transfer' && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-name">
                Bank Name
              </label>
              <input
                id="bank-name"
                className="form-control"
                placeholder="e.g., Dutch-Bangla Bank"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="holder-name">
                Account Holder Name
              </label>
              <input
                id="holder-name"
                className="form-control"
                placeholder="Full name on bank account"
                value={accountHolderName}
                onChange={(e) => setAccountHolderName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="bank-ref">
                Transaction Reference
              </label>
              <input
                id="bank-ref"
                className="form-control"
                placeholder="e.g., DBBL-2026-88412"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
              />
            </div>

            <div className="notice-banner notice-info">
              <span>
                Bank transfers remain <strong>Pending</strong> until verified by an Administrator.
              </span>
            </div>
          </>
        )}

        {method === 'Card' && (
          <div className="notice-banner notice-info">
            <span>
              <strong>Sandbox Card Gateway:</strong> For security, raw card numbers and CVV are
              never collected or stored here. Continue to the HMAC-signed test-mode checkout
              simulator.
            </span>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Processing...'
              : method === 'Card'
              ? 'Continue to Test Gateway'
              : 'Submit Payment Reference'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
