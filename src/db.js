import dotenv from 'dotenv';
import mysql from 'mysql2';

dotenv.config();

export const connection = mysql.createConnection({
  host: 'localhost',
  user: process.env.MYSQL_USERNAME,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE
}).promise();