import { useEffect, useState } from 'react';
import { useAppData } from '../../context/AppDataContext';
import { useNotification } from '../../context/NotificationContext';
import { sanitizeSixDigitId, validateIiucIdAndEmail } from '../../utils/iiucValidation';
import StatusBadge from './StatusBadge';

export default function AdminAccountManager() {
  const { fetchAccounts, createAccountAsAdmin, updateAccountAsAdmin } = useAppData();
  const { notifySuccess, notifyError } = useNotification();
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [editing, setEditing] = useState(null);

  const [form, setForm] = useState({
    role: 'Admin',
    name: '',
    iiuc_id: '',
    email: '',
    phone: '',
    department: 'Computer Science & Engineering',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const list = await fetchAccounts();
      setAccounts(list);
    } catch (err) {
      const msg = err.message || 'Failed to load accounts.';
      setErrorMsg(msg);
      notifyError(msg, 'Account Load Failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const resetForm = () => {
    setEditing(null);
    setForm({
      role: 'Admin',
      name: '',
      iiuc_id: '',
      email: '',
      phone: '',
      department: 'Computer Science & Engineering',
      password: '',
    });
    setErrors({});
  };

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

  const handleEditClick = (acc) => {
    setEditing(acc);
    setForm({
      role: acc.role,
      name: acc.name || '',
      iiuc_id: acc.iiuc_id || (acc.student_id && /^[A-Za-z]\d{6}$/.test(acc.student_id) ? acc.student_id.toUpperCase() : ''),
      email: acc.email || '',
      phone: acc.phone || '',
      department: acc.department || 'Computer Science & Engineering',
      password: '',
    });
    setErrors({});
    setNotice('');
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim() || form.name.trim().length > 100) {
      nextErrors.name = 'Full name is required (max 100 characters).';
    }
    Object.assign(nextErrors, validateIiucIdAndEmail(form.iiuc_id, form.email));
    if (form.role !== 'Admin' && !/^01\d{9}$/.test(form.phone.trim())) {
      nextErrors.phone = 'Phone number must be exactly 11 digits (starting with 01).';
    }
    if (!editing && form.password.trim().length < 6) {
      nextErrors.password = 'Password must be at least 6 non-whitespace characters.';
    }

    setErrors(nextErrors);
    setNotice('');
    setErrorMsg('');
    if (Object.keys(nextErrors).length > 0) {
      notifyError(Object.values(nextErrors)[0], 'Invalid Account Input');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        role: form.role,
        name: form.name.trim(),
        iiuc_id: form.iiuc_id.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.role !== 'Admin' ? form.phone.trim() : undefined,
        department: form.role === 'Participant' ? form.department : undefined,
      };
      if (editing) {
        await updateAccountAsAdmin(editing.role, editing.id, payload);
        const msg = `${editing.role} account updated.`;
        setNotice(msg);
        notifySuccess(msg, 'Account Updated');
      } else {
        await createAccountAsAdmin({ ...payload, password: form.password });
        const msg = `${form.role} account created.`;
        setNotice(msg);
        notifySuccess(msg, 'Account Created');
      }
      resetForm();
      await loadAccounts();
    } catch (err) {
      const msg = err.message || 'Account operation failed.';
      setErrorMsg(msg);
      notifyError(msg, 'Account Error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="card">
        <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>{editing ? `Edit ${editing.role} Account #${editing.id}` : 'Create Account (Admin / Participant / Volunteer)'}</strong>
          {editing && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>
        <div className="card-body">
          {notice && <div className="notice-banner notice-success" style={{ marginBottom: '1rem' }}>{notice}</div>}
          {errorMsg && <div className="notice-banner notice-warning" style={{ marginBottom: '1rem' }}>{errorMsg}</div>}
          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="auth-two-col">
              <div className="form-group">
                <label className="form-label" htmlFor="adm-acc-role">Role</label>
                <select
                  id="adm-acc-role"
                  name="role"
                  className="form-control"
                  value={form.role}
                  disabled={Boolean(editing)}
                  onChange={handleChange}
                >
                  <option value="Admin">Admin</option>
                  <option value="Participant">Participant</option>
                  <option value="Volunteer">Volunteer</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="adm-acc-name">Full Name</label>
                <input
                  id="adm-acc-name"
                  name="name"
                  maxLength={100}
                  className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                  value={form.name}
                  onChange={handleChange}
                />
                {errors.name && <span className="form-error">{errors.name}</span>}
              </div>
            </div>

            <div className="auth-two-col">
              <div className="form-group">
                <label className="form-label" htmlFor="adm-acc-id">7-Character IIUC ID</label>
                <input
                  id="adm-acc-id"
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
              <div className="form-group">
                <label className="form-label" htmlFor="adm-acc-email">IIUC Institutional Email</label>
                <input
                  id="adm-acc-email"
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
            </div>

            <div className="auth-two-col">
              {form.role !== 'Admin' && (
                <div className="form-group">
                  <label className="form-label" htmlFor="adm-acc-phone">Mobile Number</label>
                  <input
                    id="adm-acc-phone"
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
              {!editing && (
                <div className="form-group">
                  <label className="form-label" htmlFor="adm-acc-pass">Password</label>
                  <input
                    id="adm-acc-pass"
                    name="password"
                    type="password"
                    className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                    placeholder="Min 6 characters"
                    value={form.password}
                    onChange={handleChange}
                  />
                  {errors.password && <span className="form-error">{errors.password}</span>}
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? 'Saving...' : editing ? 'Save Account Changes' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <strong>All User Accounts ({accounts.length})</strong>
        </div>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>IIUC ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6}>Loading accounts...</td></tr>
              ) : (
                accounts.map((acc) => (
                  <tr key={`${acc.role}-${acc.id}`}>
                    <td><StatusBadge status={acc.role} /></td>
                    <td><code>{acc.iiuc_id || acc.student_id || 'Legacy'}</code></td>
                    <td>{acc.name}</td>
                    <td>{acc.email}</td>
                    <td>{acc.phone || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleEditClick(acc)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
