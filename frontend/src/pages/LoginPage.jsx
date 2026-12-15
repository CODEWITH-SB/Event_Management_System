import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import './AuthPages.css';

export default function LoginPage() {
  const { loginUser } = useAppData();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: '',
    password: '',
    role: 'Participant',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      nextErrors.email = 'Enter a valid university email address.';
    }
    if (!form.password) {
      nextErrors.password =
        form.role === 'Volunteer'
          ? 'Enter your phone passcode or linked student password.'
          : 'Password is required.';
    }
    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    setServerError('');
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      const user = await loginUser({
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      if (user.role === 'Admin') navigate('/admin');
      else if (user.role === 'Volunteer') navigate('/volunteer');
      else navigate('/participant');
    } catch (err) {
      setServerError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="container auth-container">
        <div className="auth-card card">
          <div className="auth-header">
            <span className="auth-kicker">UniEvents Account</span>
            <h1 className="page-title">Sign In</h1>
            <p className="page-subtitle">
              Authenticate with your university account stored in MySQL.
            </p>
          </div>

          {form.role === 'Volunteer' && (
            <div className="notice-banner notice-info">
              <span>
                Volunteers sign in with their registered email and phone number (or linked
                participant password if registered with the same email).
              </span>
            </div>
          )}

          {serverError && <div className="notice-banner notice-warning">{serverError}</div>}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-role">
                Account Role
              </label>
              <select
                id="login-role"
                className="form-control"
                value={form.role}
                onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))}
              >
                <option value="Participant">Participant (Student)</option>
                <option value="Volunteer">Volunteer</option>
                <option value="Admin">Administrator</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-email">
                University Email
              </label>
              <input
                id="login-email"
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                placeholder="name@university.edu"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              />
              {errors.email && <span className="form-error">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">
                {form.role === 'Volunteer' ? 'Phone / Password' : 'Password'}
              </label>
              <div className="password-input-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                  placeholder={
                    form.role === 'Volunteer'
                      ? 'Registered phone or student password'
                      : 'Enter your password'
                  }
                  value={form.password}
                  onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg auth-submit"
              disabled={submitting}
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="auth-footer">
            <span>New to UniEvents?</span>
            <Link to="/register">Create an account</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
