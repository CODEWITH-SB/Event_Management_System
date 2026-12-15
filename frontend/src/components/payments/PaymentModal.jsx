import { useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { useNotification } from '../../context/NotificationContext';
import Modal from '../common/Modal';

export default function PaymentModal({ isOpen, registration, onClose, onSuccess }) {
  const { submitManualPayment } = useAppData();
  const { notifySuccess, notifyError } = useNotification();

  const [method, setMethod] = useState('bKash');
  const [senderMobile, setSenderMobile] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [transactionRef, setTransactionRef] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!registration) return null;

  const fee = Number(registration.registration_fee || 0);

  const handlePhoneChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 11);
    setSenderMobile(digitsOnly);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanRef = transactionRef.trim();
    const failValidation = (msg) => {
      setError(msg);
      notifyError(msg, 'Invalid Payment Input');
    };
    if (!cleanRef) {
      failValidation('Transaction ID is required.');
      return;
    }
    if (!/^[A-Za-z0-9_/-]{4,60}$/.test(cleanRef)) {
      failValidation('Enter a valid Transaction ID / Reference (4–60 alphanumeric characters).');
      return;
    }

    if ((method === 'bKash' || method === 'Nagad') && !/^01\d{9}$/.test(senderMobile.trim())) {
      failValidation('Phone number must be exactly 11 digits (starting with 01).');
      return;
    }

    if (
      method === 'Bank Transfer' &&
      (bankName.trim().length < 2 || accountHolderName.trim().length < 2)
    ) {
      failValidation('Enter both Bank Name and Account Holder Name.');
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
      notifySuccess(res.message || 'Payment information submitted for admin verification.', 'Payment Submitted');
      if (onSuccess) onSuccess(res.message);
      onClose();
    } catch (err) {
      const msg = err.message || 'Payment submission failed.';
      setError(msg);
      notifyError(msg, 'Payment Submission Failed');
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
            Registration #REG-{registration.registration_id}
          </div>
        </div>

        {error && <div className="notice-banner notice-warning">{error}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: '0.85rem' }}>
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
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="pay-amount-readonly">
              Payment Amount
            </label>
            <input
              id="pay-amount-readonly"
              className="form-control"
              value={`$${fee.toFixed(2)}`}
              readOnly
              disabled
            />
          </div>
        </div>

        {(method === 'bKash' || method === 'Nagad') && (
          <>
            <div className="form-group">
              <label className="form-label" htmlFor="sender-mobile">
                {method} Sender Mobile Number
              </label>
              <input
                id="sender-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={11}
                className="form-control"
                placeholder="01712345678"
                value={senderMobile}
                onChange={handlePhoneChange}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="txn-ref">
                Transaction ID
              </label>
              <input
                id="txn-ref"
                className="form-control"
                maxLength={60}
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
                Transaction ID / Reference
              </label>
              <input
                id="bank-ref"
                className="form-control"
                maxLength={60}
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

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Processing...' : 'Submit Payment Information'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
