import bcrypt from 'bcrypt';
import { connection } from './db.js';

async function seedAdmin() {
  try {
    const passwordHash = await bcrypt.hash('123', 10);

    await connection.execute(
      `INSERT INTO profiles (
        display_name,
        email,
        password_hash,
        birthyear,
        gender,
        school,
        account_status,
        premium_status,
        access
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        email = VALUES(email)`,
      [
        'admin',
        'admin@gmail.com',
        passwordHash,
        2000,
        'Non-binary',
        'OTHERS',
        'Active',
        null,
        true
      ]
    );

    console.log('Admin account initialized.');
  } catch (error) {
    console.error('Unable to initialize admin:', error);
  } finally {
    await connection.end();
  }
}

seedAdmin();