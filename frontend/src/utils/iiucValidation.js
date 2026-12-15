export const IIUC_ID_RE = /^[A-Z]\d{6}$/;
export const IIUC_EMAIL_RE = /^([a-z]\d{6})@ugrad\.iiuc\.ac\.bd$/;

export function sanitizeSixDigitId(value) {
  const clean = String(value || '').replace(/[^a-zA-Z0-9]/g, '');
  if (!clean) return '';
  const first = clean[0];
  if (!/[a-zA-Z]/.test(first)) return '';
  const digits = clean.slice(1).replace(/\D/g, '').slice(0, 6);
  return `${first.toUpperCase()}${digits}`;
}

export function validateIiucIdAndEmail(rawId, rawEmail) {
  const id = String(rawId || '').trim().toUpperCase();
  const email = String(rawEmail || '').trim().toLowerCase();
  const errors = {};

  if (!IIUC_ID_RE.test(id)) {
    errors.iiuc_id = 'ID must be 7 characters: 1 letter followed by 6 digits (e.g., C251010).';
  }

  const emailMatch = IIUC_EMAIL_RE.exec(email);
  if (!email) {
    errors.email = 'Institutional email (e.g., c251010@ugrad.iiuc.ac.bd) is required.';
  } else if (email.length > 150) {
    errors.email = 'Email must be 150 characters or fewer.';
  } else if (!emailMatch) {
    errors.email = 'Email must follow the exact IIUC format: c251010@ugrad.iiuc.ac.bd.';
  } else if (IIUC_ID_RE.test(id) && emailMatch[1].toUpperCase() !== id) {
    errors.email = 'Email prefix must exactly match your 7-character ID.';
  }

  return errors;
}
