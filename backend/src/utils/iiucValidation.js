export const IIUC_ID_RE = /^[A-Z]\d{6}$/;
export const IIUC_EMAIL_RE = /^([a-z]\d{6})@ugrad\.iiuc\.ac\.bd$/;
export const MOBILE_11_RE = /^01\d{9}$/;

/**
 * Validate that the institutional ID is an exact 7-character ID (1 letter + 6 digits, e.g., C251010)
 * and that the email matches `<id>@ugrad.iiuc.ac.bd` with exact case-insensitive prefix match.
 */
export function validateIiucIdAndEmail(rawId, rawEmail) {
  const id = typeof rawId === 'string' ? rawId.trim().toUpperCase() : '';
  const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';

  if (!IIUC_ID_RE.test(id)) {
    return {
      valid: false,
      error: 'ID must be 7 characters: 1 letter followed by 6 digits (e.g., C251010).',
    };
  }

  if (!email || email.length > 150) {
    return {
      valid: false,
      error: 'Institutional email is required and must be 150 characters or fewer.',
    };
  }

  const match = IIUC_EMAIL_RE.exec(email);
  if (!match) {
    return {
      valid: false,
      error: 'Email must follow the exact IIUC format: c251010@ugrad.iiuc.ac.bd.',
    };
  }

  if (match[1].toUpperCase() !== id) {
    return {
      valid: false,
      error: 'Email prefix must exactly match your 7-character ID (e.g., c251010@ugrad.iiuc.ac.bd).',
    };
  }

  return { valid: true, id, email };
}

/**
 * Check uniqueness of `iiuc_id` (and `participants.student_id`) and `email` across all three user tables,
 * optionally excluding a single existing account during updates.
 */
export async function checkCrossTableIdentityConflicts(
  executor,
  { id, email, phone, excludeRole = null, excludeId = null }
) {
  const exId = excludeId !== null && excludeId !== undefined ? Number(excludeId) : -1;

  const [emailRows] = await executor.execute(
    `SELECT 'Admin' AS role FROM admins WHERE email = ? AND NOT (? = 'Admin' AND admin_id = ?)
     UNION ALL
     SELECT 'Participant' AS role FROM participants WHERE email = ? AND NOT (? = 'Participant' AND participant_id = ?)
     UNION ALL
     SELECT 'Volunteer' AS role FROM volunteers WHERE email = ? AND NOT (? = 'Volunteer' AND volunteer_id = ?)
     LIMIT 1`,
    [email, excludeRole, exId, email, excludeRole, exId, email, excludeRole, exId]
  );
  if (emailRows.length > 0) {
    return { conflict: true, error: 'An account with this email already exists.' };
  }

  const [idRows] = await executor.execute(
    `SELECT 'Admin' AS role FROM admins WHERE iiuc_id = ? AND NOT (? = 'Admin' AND admin_id = ?)
     UNION ALL
     SELECT 'Participant' AS role FROM participants WHERE (iiuc_id = ? OR student_id = ?) AND NOT (? = 'Participant' AND participant_id = ?)
     UNION ALL
     SELECT 'Volunteer' AS role FROM volunteers WHERE iiuc_id = ? AND NOT (? = 'Volunteer' AND volunteer_id = ?)
     LIMIT 1`,
    [id, excludeRole, exId, id, id, excludeRole, exId, id, excludeRole, exId]
  );
  if (idRows.length > 0) {
    return { conflict: true, error: 'This 6-digit ID is already assigned to another account.' };
  }

  if (phone) {
    const [phoneRows] = await executor.execute(
      `SELECT 'Participant' AS role FROM participants WHERE phone = ? AND NOT (? = 'Participant' AND participant_id = ?)
       UNION ALL
       SELECT 'Volunteer' AS role FROM volunteers WHERE phone = ? AND NOT (? = 'Volunteer' AND volunteer_id = ?)
       LIMIT 1`,
      [phone, excludeRole, exId, phone, excludeRole, exId]
    );
    if (phoneRows.length > 0) {
      return { conflict: true, error: 'This mobile number is already registered.' };
    }
  }

  return { conflict: false };
}
