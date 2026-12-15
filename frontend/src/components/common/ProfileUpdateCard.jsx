import { useEffect, useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { useNotification } from '../../context/NotificationContext';
import { sanitizeSixDigitId, validateIiucIdAndEmail } from '../../utils/iiucValidation';

export default function ProfileUpdateCard() {
  const { authUser, updateProfile } = useAppData();
  const { notifySuccess, notifyError } = useNotification();
  const [form, setForm] = useState({
    name: '',
    iiuc_id: '',
    email: '',
    phone: '',
    department: '',
  });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!authUser) return;
    setForm({
      name: authUser.name || '',
      iiuc_id: authUser.iiuc_id || (authUser.student_id && /^[A-Za-z]\d{6}$/.test(authUser.student_id) ? authUser.student_id.toUpperCase() : ''),
      email: authUser.email || '',
      phone: authUser.phone || '',
      department: authUser.department || 'Computer Science & Engineering',
    });
  }, [authUser]);

  if (!authUser) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'iiuc_id') {
      setForm((prev) => ({ ...prev, iiuc_id: sanitizeSixDigitId(value) }));
      return;
    }
    if (name === 'phone') {
      setForm((prev) => ({ ...prev, phone: value.replace(/\D/g, '').slice(0, 11) }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length > 100) {
      nextErrors.name = 'Full name is required (max 100 characters).';
    }
    Object.assign(nextErrors, validateIiucIdAndEmail(form.iiuc_id, form.email));
    if (authUser.role !== 'Admin' && !/^01\d{9}$/.test(form.phone.trim())) {
      nextErrors.phone = 'Phone number must be exactly 11 digits (starting with 01).';
    }

    setErrors(nextErrors);
    setNotice('');
    setErrorMsg('');
    if (Object.keys(nextErrors).length > 0) {
      notifyError(Object.values(nextErrors)[0], 'Invalid Profile Input');
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        name: form.name.trim(),
        iiuc_id: form.iiuc_id.trim(),
        email: form.email.trim().toLowerCase(),
        phone: authUser.role !== 'Admin' ? form.phone.trim() : undefined,
        department: authUser.role === 'Participant' ? form.department : undefined,
      });
      setNotice('Profile updated successfully.');
      notifySuccess('Profile updated successfully.', 'Profile Updated');
    } catch (err) {
      const msg = err.message || 'Failed to update profile.';
      setErrorMsg(msg);
      notifyError(msg, 'Profile Update Failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ marginTop: '1.5rem' }}>
      <div className="card-header">
        <strong>My Account Profile ({authUser.role})</strong>
      </div>
      <div className="card-body">
        {notice && <div className="notice-banner notice-success" style={{ marginBottom: '1rem' }}>{notice}</div>}
        {errorMsg && <div className="notice-banner notice-warning" style={{ marginBottom: '1rem' }}>{errorMsg}</div>}
        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="auth-two-col">
            <div className="form-group">
              <label className="form-label" htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                name="name"
                maxLength={100}
                className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                value={form.name}
                onChange={handleChange}
              />
              {errors.name && <span className="form-error">{errors.name}</span>}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="prof-id">7-Character IIUC ID</label>
              <input
                id="prof-id"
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
          </div>

          <div className="auth-two-col">
            <div className="form-group">
              <label className="form-label" htmlFor="prof-email">IIUC Institutional Email</label>
              <input
                id="prof-email"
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
            {authUser.role !== 'Admin' && (
              <div className="form-group">
                <label className="form-label" htmlFor="prof-phone">Mobile Number</label>
                <input
                  id="prof-phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                  placeholder="01712345678"
                  value={form.phone}
                  onChange={handleChange}
                />
                {errors.phone && <span className="form-error">{errors.phone}</span>}
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? 'Saving...' : 'Update Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
