import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/apiClient';
import { useAppData } from '../context/AppDataContext';
import EmptyState from '../components/common/EmptyState';

export default function PaymentGatewayPage() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { refreshAll } = useAppData();

  const session = state?.session;
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  if (!session) {
    return (
      <div className="page-section">
        <div className="container">
          <EmptyState
            title="No Active Gateway Session"
            description="Start a card payment from your Participant Dashboard or Event Details page."
            action={
              <Link to="/participant" className="btn btn-primary btn-sm">
                Back to Participant Portal
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const sendWebhook = async (outcome) => {
    setProcessing(true);
    setError('');
    try {
      await apiRequest('/payments/card/webhook', {
        method: 'POST',
        body: JSON.stringify({
          session_id: session.session_id,
          signature: session.signature,
          outcome,
        }),
      });
      await refreshAll();
      navigate('/participant');
    } catch (err) {
      setError(err.message || 'Gateway callback failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="page-section">
      <div className="container" style={{ maxWidth: '540px' }}>
        <div className="card card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              color: 'var(--color-primary)',
            }}
          >
            Sandbox Test-Mode Card Gateway
          </span>
          <h1 className="page-title">Hosted Checkout Simulator</h1>
          <p className="page-subtitle">
            This test gateway verifies payments using a backend HMAC-SHA256 webhook signature. No
            real card numbers or CVV are ever collected or stored.
          </p>

          <div className="card card-body" style={{ backgroundColor: 'var(--color-surface-muted)' }}>
            <div>
              <strong>Event:</strong> {session.event_name}
            </div>
            <div>
              <strong>Amount:</strong> ${Number(session.amount).toFixed(2)}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.35rem' }}>
              Session: {session.session_id}
            </div>
          </div>

          {error && <div className="notice-banner notice-warning">{error}</div>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={processing}
              onClick={() => sendWebhook('verified')}
            >
              {processing ? 'Processing...' : 'Authorize Test Card Payment (Success)'}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={processing}
              onClick={() => sendWebhook('failed')}
            >
              Simulate Failed / Declined Card Payment
            </button>
            <Link to="/participant" className="btn btn-secondary">
              Return Without Paying
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
