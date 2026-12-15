import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';
import { signAuthToken } from '../middleware/authMiddleware.js';
import {
  MOBILE_11_RE,
  checkCrossTableIdentityConflicts,
  validateIiucIdAndEmail,
} from '../utils/iiucValidation.js';

const BCRYPT_HASH_RE = /^\$2[aby]\$\d{2}\$/;

async function verifyPassword(plainText, storedValue) {
  if (!plainText || !storedValue) return false;
  if (BCRYPT_HASH_RE.test(storedValue)) {
    return bcrypt.compare(plainText, storedValue);
  }
  const a = Buffer.from(String(plainText), 'utf8');
  const b = Buffer.from(String(storedValue), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export async function register(req, res, next) {
  try {
    const {
      role = 'Participant',
      name,
      iiuc_id,
      email,
      password,
      confirmPassword,
      student_id,
      department,
      phone,
      mobile_number,
    } = req.body;

    if (role === 'Admin') {
      return res.status(403).json({
        error: 'Public registration is only available for Participant and Volunteer accounts.',
      });
    }

    if (!['Participant', 'Volunteer'].includes(role)) {
      return res.status(400).json({
        error: 'Invalid role. Must be Participant or Volunteer.',
      });
    }

    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (!cleanName || cleanName.length > 100) {
      return res.status(400).json({
        error: 'Full name is required and must be 100 characters or fewer.',
      });
    }

    const rawIiucId = iiuc_id !== undefined ? iiuc_id : student_id;
    const idEmailCheck = validateIiucIdAndEmail(rawIiucId, email);
    if (!idEmailCheck.valid) {
      return res.status(400).json({ error: idEmailCheck.error });
    }
    const cleanIiucId = idEmailCheck.id;
    const cleanEmail = idEmailCheck.email;

    const rawPhone = phone !== undefined ? phone : mobile_number;
    const cleanPhone = typeof rawPhone === 'string' ? rawPhone.trim() : '';
    if (!MOBILE_11_RE.test(cleanPhone)) {
      return res.status(400).json({
        error: 'Phone number must be exactly 11 digits (starting with 01).',
      });
    }

    const trimmedPassword = typeof password === 'string' ? password.trim() : '';
    if (trimmedPassword.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 non-whitespace characters.',
      });
    }
    if (confirmPassword !== undefined && confirmPassword !== password) {
      return res.status(400).json({ error: 'Passwords do not match.' });
    }

    const conflictCheck = await checkCrossTableIdentityConflicts(pool, {
      id: cleanIiucId,
      email: cleanEmail,
      phone: cleanPhone,
    });
    if (conflictCheck.conflict) {
      return res.status(409).json({ error: conflictCheck.error });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    if (role === 'Volunteer') {
      const [result] = await pool.execute(
        'INSERT INTO volunteers (iiuc_id, name, email, password_hash, phone) VALUES (?, ?, ?, ?, ?)',
        [cleanIiucId, cleanName, cleanEmail, passwordHash, cleanPhone]
      );
      const user = {
        id: result.insertId,
        iiuc_id: cleanIiucId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'Volunteer',
      };
      const token = signAuthToken(user);
      return res.status(201).json({ token, user });
    }

    // Participant
    const cleanDepartment =
      typeof department === 'string' && department.trim()
        ? department.trim().slice(0, 100)
        : null;

    const [result] = await pool.execute(
      'INSERT INTO participants (iiuc_id, name, email, phone, password_hash, student_id, department) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [cleanIiucId, cleanName, cleanEmail, cleanPhone, passwordHash, cleanIiucId, cleanDepartment]
    );

    const user = {
      id: result.insertId,
      iiuc_id: cleanIiucId,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      student_id: cleanIiucId,
      department: cleanDepartment,
      role: 'Participant',
    };
    const token = signAuthToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'An account with this email, mobile number, or student ID already exists.',
      });
    }
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, role } = req.body;

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'University email and password are required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const plainPassword = String(password);

    const tryAdmin = async () => {
      const [rows] = await pool.execute(
        'SELECT admin_id, iiuc_id, name, email, password_hash FROM admins WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (!rows.length) return null;
      const admin = rows[0];
      const valid = await verifyPassword(plainPassword, admin.password_hash);
      if (!valid) return false;
      return {
        id: admin.admin_id,
        iiuc_id: admin.iiuc_id || null,
        name: admin.name,
        email: admin.email,
        role: 'Admin',
      };
    };

    const tryParticipant = async () => {
      const [rows] = await pool.execute(
        'SELECT participant_id, iiuc_id, name, email, phone, password_hash, student_id, department FROM participants WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (!rows.length) return null;
      const participant = rows[0];
      const valid = await verifyPassword(plainPassword, participant.password_hash);
      if (!valid) return false;
      return {
        id: participant.participant_id,
        iiuc_id: participant.iiuc_id || null,
        name: participant.name,
        email: participant.email,
        phone: participant.phone,
        student_id: participant.student_id,
        department: participant.department,
        role: 'Participant',
      };
    };

    const tryVolunteer = async () => {
      const [rows] = await pool.execute(
        'SELECT volunteer_id, iiuc_id, name, email, phone, password_hash FROM volunteers WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (!rows.length) return null;
      const volunteer = rows[0];

      let hashToVerify = volunteer.password_hash;
      if (!hashToVerify) {
        const [pRows] = await pool.execute(
          'SELECT password_hash FROM participants WHERE email = ? LIMIT 1',
          [cleanEmail]
        );
        hashToVerify = pRows.length ? pRows[0].password_hash : null;
      }

      if (!hashToVerify) return false;
      const valid = await verifyPassword(plainPassword, hashToVerify);
      if (!valid) return false;

      return {
        id: volunteer.volunteer_id,
        iiuc_id: volunteer.iiuc_id || null,
        name: volunteer.name,
        email: volunteer.email,
        phone: volunteer.phone,
        role: 'Volunteer',
      };
    };

    let authenticatedUser = null;

    if (role === 'Admin') {
      authenticatedUser = await tryAdmin();
    } else if (role === 'Participant') {
      authenticatedUser = await tryParticipant();
    } else if (role === 'Volunteer') {
      authenticatedUser = await tryVolunteer();
    } else {
      authenticatedUser =
        (await tryAdmin()) || (await tryParticipant()) || (await tryVolunteer());
    }

    if (!authenticatedUser) {
      return res.status(401).json({ error: 'Invalid university email or password.' });
    }

    const token = signAuthToken(authenticatedUser);
    return res.json({ token, user: authenticatedUser });
  } catch (err) {
    return next(err);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const { id, role } = req.user;

    if (role === 'Admin') {
      const [rows] = await pool.execute(
        'SELECT admin_id AS id, iiuc_id, name, email FROM admins WHERE admin_id = ? LIMIT 1',
        [id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Admin account not found.' });
      return res.json({ user: { ...rows[0], role: 'Admin' } });
    }

    if (role === 'Volunteer') {
      const [rows] = await pool.execute(
        'SELECT volunteer_id AS id, iiuc_id, name, email, phone FROM volunteers WHERE volunteer_id = ? LIMIT 1',
        [id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Volunteer account not found.' });
      return res.json({ user: { ...rows[0], role: 'Volunteer' } });
    }

    const [rows] = await pool.execute(
      'SELECT participant_id AS id, iiuc_id, name, email, phone, student_id, department FROM participants WHERE participant_id = ? LIMIT 1',
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Participant account not found.' });
    return res.json({ user: { ...rows[0], role: 'Participant' } });
  } catch (err) {
    return next(err);
  }
}

async function performAccountUpdate({ targetRole, targetId, body }) {
  const { name, iiuc_id, student_id, email, phone, mobile_number, department } = body;

  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (!cleanName || cleanName.length > 100) {
    return { status: 400, error: 'Full name is required and must be 100 characters or fewer.' };
  }

  const rawIiucId = iiuc_id !== undefined ? iiuc_id : student_id;
  const idEmailCheck = validateIiucIdAndEmail(rawIiucId, email);
  if (!idEmailCheck.valid) {
    return { status: 400, error: idEmailCheck.error };
  }
  const cleanIiucId = idEmailCheck.id;
  const cleanEmail = idEmailCheck.email;

  let cleanPhone = null;
  if (targetRole !== 'Admin') {
    const rawPhone = phone !== undefined ? phone : mobile_number;
    cleanPhone = typeof rawPhone === 'string' ? rawPhone.trim() : '';
    if (!MOBILE_11_RE.test(cleanPhone)) {
      return { status: 400, error: 'Phone number must be exactly 11 digits (starting with 01).' };
    }
  }

  const conflictCheck = await checkCrossTableIdentityConflicts(pool, {
    id: cleanIiucId,
    email: cleanEmail,
    phone: cleanPhone,
    excludeRole: targetRole,
    excludeId: targetId,
  });
  if (conflictCheck.conflict) {
    return { status: 409, error: conflictCheck.error };
  }

  if (targetRole === 'Admin') {
    const [result] = await pool.execute(
      'UPDATE admins SET iiuc_id = ?, name = ?, email = ? WHERE admin_id = ?',
      [cleanIiucId, cleanName, cleanEmail, targetId]
    );
    if (result.affectedRows === 0) {
      return { status: 404, error: 'Admin account not found.' };
    }
    return {
      status: 200,
      user: { id: targetId, iiuc_id: cleanIiucId, name: cleanName, email: cleanEmail, role: 'Admin' },
    };
  }

  if (targetRole === 'Volunteer') {
    const [result] = await pool.execute(
      'UPDATE volunteers SET iiuc_id = ?, name = ?, email = ?, phone = ? WHERE volunteer_id = ?',
      [cleanIiucId, cleanName, cleanEmail, cleanPhone, targetId]
    );
    if (result.affectedRows === 0) {
      return { status: 404, error: 'Volunteer account not found.' };
    }
    return {
      status: 200,
      user: {
        id: targetId,
        iiuc_id: cleanIiucId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'Volunteer',
      },
    };
  }

  const cleanDepartment =
    typeof department === 'string' && department.trim() ? department.trim().slice(0, 100) : null;

  const [result] = await pool.execute(
    'UPDATE participants SET iiuc_id = ?, student_id = ?, name = ?, email = ?, phone = ?, department = COALESCE(?, department) WHERE participant_id = ?',
    [cleanIiucId, cleanIiucId, cleanName, cleanEmail, cleanPhone, cleanDepartment, targetId]
  );
  if (result.affectedRows === 0) {
    return { status: 404, error: 'Participant account not found.' };
  }
  const [rows] = await pool.execute(
    'SELECT participant_id AS id, iiuc_id, name, email, phone, student_id, department FROM participants WHERE participant_id = ? LIMIT 1',
    [targetId]
  );
  return {
    status: 200,
    user: { ...rows[0], role: 'Participant' },
  };
}

export async function updateProfile(req, res, next) {
  try {
    const { id, role } = req.user;
    const outcome = await performAccountUpdate({
      targetRole: role,
      targetId: Number(id),
      body: req.body,
    });
    if (outcome.error) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    return res.json({ user: outcome.user, message: 'Profile updated successfully.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account with this email, mobile number, or ID already exists.' });
    }
    return next(err);
  }
}

export async function listAccounts(_req, res, next) {
  try {
    const [admins] = await pool.execute(
      "SELECT admin_id AS id, iiuc_id, name, email, NULL AS phone, NULL AS department, 'Admin' AS role FROM admins ORDER BY admin_id ASC"
    );
    const [participants] = await pool.execute(
      "SELECT participant_id AS id, iiuc_id, name, email, phone, department, student_id, 'Participant' AS role FROM participants ORDER BY participant_id ASC"
    );
    const [volunteers] = await pool.execute(
      "SELECT volunteer_id AS id, iiuc_id, name, email, phone, NULL AS department, 'Volunteer' AS role FROM volunteers ORDER BY volunteer_id ASC"
    );

    return res.json({
      accounts: [...admins, ...participants, ...volunteers],
    });
  } catch (err) {
    return next(err);
  }
}

export async function createAccountAsAdmin(req, res, next) {
  try {
    const {
      role = 'Admin',
      name,
      iiuc_id,
      student_id,
      email,
      password,
      phone,
      mobile_number,
      department,
    } = req.body;

    if (!['Admin', 'Participant', 'Volunteer'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role. Must be Admin, Participant, or Volunteer.' });
    }

    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (!cleanName || cleanName.length > 100) {
      return res.status(400).json({ error: 'Full name is required and must be 100 characters or fewer.' });
    }

    const rawIiucId = iiuc_id !== undefined ? iiuc_id : student_id;
    const idEmailCheck = validateIiucIdAndEmail(rawIiucId, email);
    if (!idEmailCheck.valid) {
      return res.status(400).json({ error: idEmailCheck.error });
    }
    const cleanIiucId = idEmailCheck.id;
    const cleanEmail = idEmailCheck.email;

    let cleanPhone = null;
    if (role !== 'Admin') {
      const rawPhone = phone !== undefined ? phone : mobile_number;
      cleanPhone = typeof rawPhone === 'string' ? rawPhone.trim() : '';
      if (!MOBILE_11_RE.test(cleanPhone)) {
        return res.status(400).json({ error: 'Phone number must be exactly 11 digits (starting with 01).' });
      }
    }

    const trimmedPassword = typeof password === 'string' ? password.trim() : '';
    if (trimmedPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 non-whitespace characters.' });
    }

    const conflictCheck = await checkCrossTableIdentityConflicts(pool, {
      id: cleanIiucId,
      email: cleanEmail,
      phone: cleanPhone,
    });
    if (conflictCheck.conflict) {
      return res.status(409).json({ error: conflictCheck.error });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    if (role === 'Admin') {
      const [result] = await pool.execute(
        'INSERT INTO admins (iiuc_id, name, email, password_hash) VALUES (?, ?, ?, ?)',
        [cleanIiucId, cleanName, cleanEmail, passwordHash]
      );
      return res.status(201).json({
        user: {
          id: result.insertId,
          iiuc_id: cleanIiucId,
          name: cleanName,
          email: cleanEmail,
          role: 'Admin',
        },
      });
    }

    if (role === 'Volunteer') {
      const [result] = await pool.execute(
        'INSERT INTO volunteers (iiuc_id, name, email, password_hash, phone) VALUES (?, ?, ?, ?, ?)',
        [cleanIiucId, cleanName, cleanEmail, passwordHash, cleanPhone]
      );
      return res.status(201).json({
        user: {
          id: result.insertId,
          iiuc_id: cleanIiucId,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          role: 'Volunteer',
        },
      });
    }

    const cleanDepartment =
      typeof department === 'string' && department.trim() ? department.trim().slice(0, 100) : null;
    const [result] = await pool.execute(
      'INSERT INTO participants (iiuc_id, name, email, phone, password_hash, student_id, department) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [cleanIiucId, cleanName, cleanEmail, cleanPhone, passwordHash, cleanIiucId, cleanDepartment]
    );
    return res.status(201).json({
      user: {
        id: result.insertId,
        iiuc_id: cleanIiucId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        student_id: cleanIiucId,
        department: cleanDepartment,
        role: 'Participant',
      },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account with this email, mobile number, or ID already exists.' });
    }
    return next(err);
  }
}

export async function updateAccountAsAdmin(req, res, next) {
  try {
    const targetRole = req.params.role;
    const targetId = Number(req.params.id);
    if (!['Admin', 'Participant', 'Volunteer'].includes(targetRole)) {
      return res.status(400).json({ error: 'Invalid account role.' });
    }
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({ error: 'Invalid account ID.' });
    }

    const outcome = await performAccountUpdate({
      targetRole,
      targetId,
      body: req.body,
    });
    if (outcome.error) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    return res.json({ user: outcome.user, message: 'Account updated successfully.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An account with this email, mobile number, or ID already exists.' });
    }
    return next(err);
  }
}
