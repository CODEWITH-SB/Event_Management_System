import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { useNotification } from '../context/NotificationContext';
import { sanitizeSixDigitId, validateIiucIdAndEmail } from '../utils/iiucValidation';
import './AuthPages.css';

export default function RegisterPage() {
  const { authUser, registerUser, logoutUser } = useAppData();
  const { notifySuccess, notifyError } = useNotification();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    iiuc_id: '',
    email: '',
    department: 'Computer Science & Engineering',
    phone: '',
    role: 'Participant',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'phone') {
      const digitsOnly = value.replace(/\D/g, '').slice(0, 11);
      setForm((prev) => ({ ...prev, phone: digitsOnly }));
      return;
    }
    if (name === 'iiuc_id') {
      const digitsOnly = sanitizeSixDigitId(value);
      setForm((prev) => ({ ...prev, iiuc_id: digitsOnly }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    const nextErrors = {};
    const cleanName = form.name.trim();
    const cleanPhone = form.phone.trim();

    if (!cleanName) {
      nextErrors.name = 'Full name is required.';
    } else if (cleanName.length > 100) {
      nextErrors.name = 'Full name must be 100 characters or fewer.';
    }

    Object.assign(nextErrors, validateIiucIdAndEmail(form.iiuc_id, form.email));

    if (!/^01\d{9}$/.test(cleanPhone)) {
      nextErrors.phone = 'Phone number must be exactly 11 digits (starting with 01).';
    }

    if (form.password.trim().length < 6) {
      nextErrors.password = 'Password must be at least 6 non-whitespace characters.';
    }
    if (form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    setServerError('');
    if (Object.keys(validationErrors).length > 0) {
      const firstErr = Object.values(validationErrors)[0];
      notifyError(firstErr, 'Invalid Registration Input');
      return;
    }

    setSubmitting(true);
    try {
      const user = await registerUser({
        role: form.role,
        name: form.name.trim(),
        iiuc_id: form.iiuc_id.trim(),
        email: form.email.trim().toLowerCase(),
        student_id: form.iiuc_id.trim(),
        department: form.department,
        phone: form.phone.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      notifySuccess(`Account created for ${user.name} (${user.role}).`, 'Registration Successful');
      if (user.role === 'Volunteer') navigate('/volunteer');
      else navigate('/participant');
    } catch (err) {
      const msg = err.message || 'Registration failed.';
      setServerError(msg);
      notifyError(msg, 'Registration Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const dashboardPath =
    authUser?.role === 'Admin'
      ? '/admin'
      : authUser?.role === 'Volunteer'
      ? '/volunteer'
      : '/participant';

  return (
    <div className="auth-page">
      <div className="container auth-container">
        <div className="auth-card auth-card-wide card">
          <div className="auth-header">
            <span className="auth-kicker">Student &amp; Volunteer Onboarding</span>
            <h1 className="page-title">Create Account</h1>
            <p className="page-subtitle">
              Register into the MySQL Event Management database.
            </p>
          </div>

          {authUser ? (
            <div className="notice-banner notice-info" style={{ flexDirection: 'column', gap: '0.75rem' }}>
              <span>
                You are currently signed in as <strong>{authUser.name}</strong> ({authUser.role}).
                Log out first if you want to create a new account.
              </span>
              <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                <Link to={dashboardPath} className="btn btn-primary btn-sm">
                  Go to My Dashboard
                </Link>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={logoutUser}
                >
                  Log Out to Register
                </button>
              </div>
            </div>
          ) : (
            <>
              {serverError && <div className="notice-banner notice-warning">{serverError}</div>}

              <form onSubmit={handleSubmit} className="auth-form" noValidate>
                <div className="auth-two-col">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-role">
                      Register As
                    </label>
                    <select
                      id="reg-role"
                      name="role"
                      className="form-control"
                      value={form.role}
                      onChange={handleChange}
                    >
                      <option value="Participant">Participant (Student)</option>
                      <option value="Volunteer">Volunteer</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-name">
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      name="name"
                      maxLength={100}
                      className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                      placeholder="e.g., Nadia Rahman"
                      value={form.name}
                      onChange={handleChange}
                    />
                    {errors.name && <span className="form-error">{errors.name}</span>}
                  </div>
                </div>

                <div className="auth-two-col">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-email">
                      IIUC Institutional Email
                    </label>
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      maxLength={150}
                      className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                      placeholder="c251010@ugrad.iiuc.ac.bd"
                      value={form.email}
                      onChange={handleChange}
                    />
                    {errors.email && <span className="form-error">{errors.email}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-phone">
                      Mobile Number
                    </label>
                    <input
                      id="reg-phone"
                      name="phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                      placeholder="11-digit mobile (e.g., 01712345678)"
                      value={form.phone}
                      onChange={handleChange}
                    />
                    {errors.phone && <span className="form-error">{errors.phone}</span>}
                  </div>
                </div>

                <div className="auth-two-col">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-uid">
                      7-Character IIUC ID
                    </label>
                    <input
                      id="reg-uid"
                      name="iiuc_id"
                      inputMode="text"
                      maxLength={7}
                      className={`form-control ${errors.iiuc_id ? 'is-invalid' : ''}`}
                      placeholder="e.g., C251010"
                      value={form.iiuc_id}
                      onChange={handleChange}
                    />
                    {errors.iiuc_id && <span className="form-error">{errors.iiuc_id}</span>}
                  </div>

                  {form.role === 'Participant' && (
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-dept">
                        Department
                      </label>
                      <select
                        id="reg-dept"
                        name="department"
                        className="form-control"
                        value={form.department}
                        onChange={handleChange}
                      >
                        <option value="Computer Science & Engineering">
                          Computer Science &amp; Engineering
                        </option>
                        <option value="Software Engineering">Software Engineering</option>
                        <option value="Electrical & Electronic Engineering">
                          Electrical &amp; Electronic Engineering
                        </option>
                        <option value="Business Administration">Business Administration</option>
                        <option value="Data Science">Data Science</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="auth-two-col">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-pass">
                      Create Password
                    </label>
                    <input
                      id="reg-pass"
                      name="password"
                      type="password"
                      className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                      placeholder="Min 6 characters"
                      value={form.password}
                      onChange={handleChange}
                    />
                    {errors.password && <span className="form-error">{errors.password}</span>}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-confirm">
                      Confirm Password
                    </label>
                    <input
                      id="reg-confirm"
                      name="confirmPassword"
                      type="password"
                      className={`form-control ${errors.confirmPassword ? 'is-invalid' : ''}`}
                      placeholder="Re-enter password"
                      value={form.confirmPassword}
                      onChange={handleChange}
                    />
                    {errors.confirmPassword && (
                      <span className="form-error">{errors.confirmPassword}</span>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-lg auth-submit"
                  disabled={submitting}
                >
                  {submitting ? 'Creating Account...' : 'Create Account'}
                </button>
              </form>
            </>
          )}

          <div className="auth-footer">
            <span>Already have an account?</span>
            <Link to="/login">Sign in here</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
