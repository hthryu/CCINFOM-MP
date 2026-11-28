import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

dotenv.config();

export const connection = mysql.createPool({
  host: 'localhost',
  user: process.env.MYSQL_USERNAME,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});