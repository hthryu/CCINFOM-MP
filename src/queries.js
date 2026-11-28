
import { connection } from './db.js';

// ============================================================
// 1. GENERAL QUERY FUNCTIONS
// ============================================================

export async function selectQuery(table, columns = '*', conditions = '', values = []) {
  const allowedTables = [
    'profiles',
    'interests',
    'finances',
    'tickets'
  ];

  if (!allowedTables.includes(table)) {
    throw new Error('Invalid table');
  }

  // Only allow predefined column names.
  const allowedColumns = {
    profiles: [
      'user_id', 'display_name', 'email', 'password_hash',
      'birthyear', 'gender', 'school', 'account_status',
      'premium_status', 'access'
    ],
    interests: [
      'user_id', 'sexual_orientation', 'preferred_school',
      'sport', 'hobby', 'family_preferences',
      'relationship_goals', 'date_updated'
    ],
    finances: [
      'payment_id', 'user_id', 'amount', 'payment_status',
      'payment_method', 'date_paid', 'purpose'
    ],
    tickets: [
      'ticket_id', 'reporter_id', 'reported_id', 'category',
      'reason', 'ticket_status', 'date_issued',
      'date_resolved', 'action_taken'
    ]
  };

  const requestedColumns = columns === '*'
    ? '*'
    : columns.split(',').map(column => column.trim());

  if (
    requestedColumns !== '*' &&
    requestedColumns.some(column => !allowedColumns[table].includes(column))
  ) {
    throw new Error('Invalid column');
  }

  const columnSQL = requestedColumns === '*'
    ? '*'
    : requestedColumns.join(', ');

  const sql = `SELECT ${columnSQL} FROM ${table} ${conditions}`;

  const [rows] = await connection.execute(sql, values);

  return rows;
}

// ============================================================
// 2. INSERT FUNCTION
// ============================================================

export async function insertQuery(table, columns, values) {
  const allowedTables = [
    'profiles',
    'interests',
    'finances',
    'tickets'
  ];

  if (!allowedTables.includes(table)) {
    throw new Error('Invalid table');
  }

  if (!Array.isArray(columns) || !Array.isArray(values) ||
      columns.length !== values.length || columns.length === 0) {
    throw new Error('Invalid insert data');
  }

  const placeholders = columns.map(() => '?').join(', ');

  const sql = `
    INSERT INTO ${table} (${columns.join(', ')})
    VALUES (${placeholders})
  `;

  const [result] = await connection.execute(sql, values);

  return result;
}

// ============================================================
// 3. UPDATE FUNCTION
// ============================================================

export async function updateQuery(table, idColumn, id, fields) {
  const allowedTables = {
    profiles: {
      id: 'user_id',
      columns: [
        'display_name', 'email', 'birthyear', 'gender',
        'school', 'account_status', 'premium_status', 'access'
      ]
    },
    interests: {
      id: 'user_id',
      columns: [
        'sexual_orientation', 'preferred_school', 'sport',
        'hobby', 'family_preferences', 'relationship_goals',
        'date_updated'
      ]
    },
    finances: {
      id: 'payment_id',
      columns: [
        'amount', 'payment_status', 'payment_method',
        'date_paid', 'purpose'
      ]
    },
    tickets: {
      id: 'ticket_id',
      columns: [
        'category', 'reason', 'ticket_status',
        'date_resolved', 'action_taken'
      ]
    }
  };

  const config = allowedTables[table];

  if (!config || config.id !== idColumn) {
    throw new Error('Invalid table or ID column');
  }

  const entries = Object.entries(fields);

  if (!entries.length) {
    throw new Error('No fields to update');
  }

  for (const [column] of entries) {
    if (!config.columns.includes(column)) {
      throw new Error('Invalid update column');
    }
  }

  const assignments = entries
    .map(([column]) => `${column} = ?`)
    .join(', ');

  const values = entries.map(([, value]) => value);

  const sql = `
    UPDATE ${table}
    SET ${assignments}
    WHERE ${idColumn} = ?
  `;

  const [result] = await connection.execute(sql, [...values, id]);

  return result;
}

// ============================================================
// 4. DELETE FUNCTION
// ============================================================

export async function deleteQuery(table, idColumn, id) {
  const allowedTables = {
    profiles: 'user_id',
    interests: 'user_id',
    finances: 'payment_id',
    tickets: 'ticket_id'
  };

  if (allowedTables[table] !== idColumn) {
    throw new Error('Invalid table or ID column');
  }

  const [result] = await connection.execute(
    `DELETE FROM ${table} WHERE ${idColumn} = ?`,
    [id]
  );

  return result;
}
