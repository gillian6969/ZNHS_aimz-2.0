/**
 * One-time migration: add `subject` column to announcements table if it doesn't exist.
 * Run from backend folder: node database/add-announcement-subject.js
 */
import { sequelize } from '../config/database.js';
import dotenv from 'dotenv';

dotenv.config();

async function run() {
  try {
    await sequelize.authenticate();
    const table = 'announcements';
    const [rows] = await sequelize.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = '${table}' AND COLUMN_NAME = 'subject'`
    );
    if (rows.length === 0) {
      await sequelize.query(`ALTER TABLE ${table} ADD COLUMN subject VARCHAR(100) NULL AFTER class_id`);
      console.log('Added column "subject" to announcements table.');
    } else {
      console.log('Column "subject" already exists in announcements table.');
    }
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

run();
