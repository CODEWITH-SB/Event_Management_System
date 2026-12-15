import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import './AuthPages.css';

export default function RegisterPage() {
  const { authUser, registerUser, logoutUser } = useAppData();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    student_id: '',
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
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    const nextErrors = {};
    const cleanName = form.name.trim();
    const cleanEmail = form.email.trim();

    if (!cleanName) {
      nextErrors.name = 'Full name is required.';
    } else if (cleanName.length > 100) {
      nextErrors.name = 'Full name must be 100 characters or fewer.';
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = 'Enter a valid university email.';
    } else if (cleanEmail.length > 150) {
      nextErrors.email = 'Email must be 150 characters or fewer.';
    }

    if (form.role === 'Participant') {
      const cleanStudentId = form.student_id.trim();
      if (!cleanStudentId) {
        nextErrors.student_id = 'Student ID is required.';
      } else if (cleanStudentId.length > 50) {
        nextErrors.student_id = 'Student ID must be 50 characters or fewer.';
      }

      if (form.password.trim().length < 6) {
        nextErrors.password = 'Password must be at least 6 non-whitespace characters.';
      }
      if (form.confirmPassword !== form.password) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    } else if (form.role === 'Volunteer') {
      const cleanPhone = form.phone.trim();
      if (!cleanPhone) {
        nextErrors.phone = 'Phone number is required for volunteers.';
      } else if (cleanPhone.length > 20) {
        nextErrors.phone = 'Phone number must be 20 characters or fewer.';
      }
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
      const user = await registerUser({
        role: form.role,
        name: form.name.trim(),
        email: form.email.trim(),
        student_id: form.student_id.trim(),
        department: form.department,
        phone: form.phone.trim(),
        password: form.password,
      });
      if (user.role === 'Volunteer') navigate('/volunteer');
      else navigate('/participant');
    } catch (err) {
      setServerError(err.message || 'Registration failed.');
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

                <div className="form-group">
                  <label className="form-label" htmlFor="reg-email">
                    University Email
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    maxLength={150}
                    className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                    placeholder="student@university.edu"
                    value={form.email}
                    onChange={handleChange}
                  />
                  {errors.email && <span className="form-error">{errors.email}</span>}
                </div>

                {form.role === 'Participant' && (
                  <div className="auth-two-col">
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-uid">
                        Student ID
                      </label>
                      <input
                        id="reg-uid"
                        name="student_id"
                        maxLength={50}
                        className={`form-control ${errors.student_id ? 'is-invalid' : ''}`}
                        placeholder="e.g., STU-2026-0418"
                        value={form.student_id}
                        onChange={handleChange}
                      />
                      {errors.student_id && <span className="form-error">{errors.student_id}</span>}
                    </div>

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
                  </div>
                )}

                {form.role === 'Volunteer' ? (
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-phone">
                      Phone Number (Used for volunteer check-in &amp; login)
                    </label>
                    <input
                      id="reg-phone"
                      name="phone"
                      maxLength={20}
                      className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                      placeholder="e.g., 01712345678"
                      value={form.phone}
                      onChange={handleChange}
                    />
                    {errors.phone && <span className="form-error">{errors.phone}</span>}
                  </div>
                ) : (
                  <div className="auth-two-col">
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-pass">
                        Password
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
                )}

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
