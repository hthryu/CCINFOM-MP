import { connection } from './db.js';

export async function sampleQuery(table, column) {
  const allowedTables = ['profiles', 'interests', 'finances', 'tickets'];
  const allowedColumns = ['birthyear', 'display_name', 'email'];

  if (!allowedTables.includes(table) || !allowedColumns.includes(column)) {
    throw new Error('Invalid table or column');
  }

  const [rows] = await connection.query(
    `SELECT ${column} FROM ${table}`
  );

  return rows;
}