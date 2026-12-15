import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import pool from '../config/db.js';
import { signAuthToken } from '../middleware/authMiddleware.js';

const BCRYPT_HASH_RE = /^\$2[aby]\$\d{2}\$/;

async function verifyPassword(plainText, storedValue) {
  if (!plainText || !storedValue) return false;
  if (BCRYPT_HASH_RE.test(storedValue)) {
    return bcrypt.compare(plainText, storedValue);
  }
  // Supports pre-seeded non-bcrypt records if present in the existing DB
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
      email,
      password,
      student_id,
      department,
      phone,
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

    if (!isValidEmail(email) || String(email).trim().length > 150) {
      return res.status(400).json({
        error: 'A valid email address (150 characters or fewer) is required.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();

    // Prevent duplicate email across all user tables
    const [existingEmailRows] = await pool.execute(
      `SELECT 1 FROM admins WHERE email = ?
       UNION ALL
       SELECT 1 FROM participants WHERE email = ?
       UNION ALL
       SELECT 1 FROM volunteers WHERE email = ?
       LIMIT 1`,
      [cleanEmail, cleanEmail, cleanEmail]
    );
    if (existingEmailRows.length > 0) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
      });
    }

    if (role === 'Volunteer') {
      const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
      if (!cleanPhone || cleanPhone.length > 20) {
        return res.status(400).json({
          error: 'Phone number is required (20 characters or fewer) for volunteer registration.',
        });
      }
      const [result] = await pool.execute(
        'INSERT INTO volunteers (name, email, phone) VALUES (?, ?, ?)',
        [cleanName, cleanEmail, cleanPhone]
      );
      const user = {
        id: result.insertId,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'Volunteer',
      };
      const token = signAuthToken(user);
      return res.status(201).json({ token, user });
    }

    // Participant
    const cleanStudentId = typeof student_id === 'string' ? student_id.trim() : '';
    if (!cleanStudentId || cleanStudentId.length > 50) {
      return res.status(400).json({
        error: 'Student ID is required and must be 50 characters or fewer.',
      });
    }

    const trimmedPassword = typeof password === 'string' ? password.trim() : '';
    if (trimmedPassword.length < 6) {
      return res.status(400).json({
        error: 'Password must be at least 6 non-whitespace characters.',
      });
    }

    const cleanDepartment =
      typeof department === 'string' && department.trim()
        ? department.trim().slice(0, 100)
        : null;
    const passwordHash = await bcrypt.hash(String(password), 10);

    const [result] = await pool.execute(
      'INSERT INTO participants (name, email, password_hash, student_id, department) VALUES (?, ?, ?, ?, ?)',
      [cleanName, cleanEmail, passwordHash, cleanStudentId, cleanDepartment]
    );

    const user = {
      id: result.insertId,
      name: cleanName,
      email: cleanEmail,
      student_id: cleanStudentId,
      department: cleanDepartment,
      role: 'Participant',
    };
    const token = signAuthToken(user);
    return res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'An account with this email or student ID already exists.',
      });
    }
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, role } = req.body;

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password/passcode are required.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const plainPassword = String(password);

    const tryAdmin = async () => {
      const [rows] = await pool.execute(
        'SELECT admin_id, name, email, password_hash FROM admins WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (!rows.length) return null;
      const admin = rows[0];
      const valid = await verifyPassword(plainPassword, admin.password_hash);
      if (!valid) return false;
      return {
        id: admin.admin_id,
        name: admin.name,
        email: admin.email,
        role: 'Admin',
      };
    };

    const tryParticipant = async () => {
      const [rows] = await pool.execute(
        'SELECT participant_id, name, email, password_hash, student_id, department FROM participants WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (!rows.length) return null;
      const participant = rows[0];
      const valid = await verifyPassword(plainPassword, participant.password_hash);
      if (!valid) return false;
      return {
        id: participant.participant_id,
        name: participant.name,
        email: participant.email,
        student_id: participant.student_id,
        department: participant.department,
        role: 'Participant',
      };
    };

    const tryVolunteer = async () => {
      const [rows] = await pool.execute(
        'SELECT volunteer_id, name, email, phone FROM volunteers WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      if (!rows.length) return null;
      const volunteer = rows[0];

      // Check linked participant password first if same email exists in participants
      const [pRows] = await pool.execute(
        'SELECT password_hash FROM participants WHERE email = ? LIMIT 1',
        [cleanEmail]
      );
      let valid = false;
      if (pRows.length) {
        valid = await verifyPassword(plainPassword, pRows[0].password_hash);
      } else if (volunteer.phone) {
        valid = await verifyPassword(plainPassword, volunteer.phone);
      }
      if (!valid) return false;

      return {
        id: volunteer.volunteer_id,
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
      return res.status(401).json({ error: 'Invalid email or credentials.' });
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
        'SELECT admin_id AS id, name, email FROM admins WHERE admin_id = ? LIMIT 1',
        [id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Admin account not found.' });
      return res.json({ user: { ...rows[0], role: 'Admin' } });
    }

    if (role === 'Volunteer') {
      const [rows] = await pool.execute(
        'SELECT volunteer_id AS id, name, email, phone FROM volunteers WHERE volunteer_id = ? LIMIT 1',
        [id]
      );
      if (!rows.length) return res.status(404).json({ error: 'Volunteer account not found.' });
      return res.json({ user: { ...rows[0], role: 'Volunteer' } });
    }

    const [rows] = await pool.execute(
      'SELECT participant_id AS id, name, email, student_id, department FROM participants WHERE participant_id = ? LIMIT 1',
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Participant account not found.' });
    return res.json({ user: { ...rows[0], role: 'Participant' } });
  } catch (err) {
    return next(err);
  }
}
