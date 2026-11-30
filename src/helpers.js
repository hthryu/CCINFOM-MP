import { connection } from './db.js';

// FORMAT DATE AS YYYY-MM-DD
export function formatDateOnly(value) {
  if (!value) return null;

  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  return String(value).slice(0, 10);
}

// Helper: safely convert frontend boolean values.
export function parseBoolean(value) {
  if (value === true || value === 1 || value === '1' || value === 'true') {
    return true;
  }

  if (value === false || value === 0 || value === '0' || value === 'false') {
    return false;
  }

  return null;
}

// Returns the row for an active, non-admin user, or null otherwise.
export async function getRegularUser(userId) {
  const [rows] = await connection.query(`
    SELECT user_id, access, account_status
    FROM profiles
    WHERE user_id = ?
  `, [userId]);

  if (rows.length === 0) return null;

  const user = rows[0];

  if (user.account_status !== 'Active' || user.access) {
    return null;
  }

  return user;
}

// Returns the row for an active admin, or null otherwise.
export async function getAdminUser(userId) {
  const [rows] = await connection.execute(`
    SELECT user_id, access, account_status
    FROM profiles
    WHERE user_id = ?
  `, [userId]);

  if (rows.length === 0 || !rows[0].access || rows[0].account_status !== 'Active') {
    return null;
  }

  return rows[0];
}