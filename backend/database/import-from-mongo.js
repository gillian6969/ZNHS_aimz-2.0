/**
 * Import MongoDB JSON exports into MySQL (znhs_aims).
 * Run from backend folder: node database/import-from-mongo.js
 * Requires: DB_HOST, DB_USER, DB_PASSWORD, DB_NAME in .env
 * JSON files in: backend/database/mongo-export/
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const IMPORT_DIR = path.join(__dirname, 'mongo-export');

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'znhs_aims',
};

function getOid(doc) {
  if (!doc) return null;
  if (typeof doc === 'string') return doc;
  if (doc.$oid) return doc.$oid;
  return null;
}

function getDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (typeof val === 'string') return new Date(val);
  if (val && val.$date) {
    const d = val.$date;
    if (typeof d === 'string') return new Date(d);
    if (d && d.$numberLong) return new Date(parseInt(d.$numberLong, 10));
  }
  return null;
}

function toMySQLDate(d) {
  if (!d) return null;
  const date = getDate(d);
  return date ? date.toISOString().slice(0, 19).replace('T', ' ') : null;
}

function readJsonLines(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const content = fs.readFileSync(filePath, 'utf8').trim();
  if (!content) return [];
  if (content.startsWith('[')) return JSON.parse(content);
  return content.split('\n').filter(Boolean).map((line) => JSON.parse(line));
}

let conn;
const idMap = { staff: {}, classes: {}, students: {}, materials: {} };

async function run() {
  console.log('Connecting to MySQL...');
  conn = await mysql.createConnection(dbConfig);
  console.log('Reading JSON from:', IMPORT_DIR);

  if (!fs.existsSync(IMPORT_DIR)) {
    console.error('Folder not found:', IMPORT_DIR);
    process.exit(1);
  }

  try {
    // --- 1. Staff (or create placeholder if missing) ---
    const staffPath = path.join(IMPORT_DIR, 'staff.json');
    const staffsPath = path.join(IMPORT_DIR, 'staffs.json');
    let staffRows = readJsonLines(staffPath);
    if (staffRows.length === 0) {
      staffRows = readJsonLines(staffsPath);
    }
    let placeholderStaffId = null;

    if (staffRows.length === 0) {
      console.log('No staff.json/staffs.json: creating placeholder staff for FKs...');
      const bcrypt = (await import('bcryptjs')).default;
      const hash = await bcrypt.hash('ChangeMe123', 10);
      const [r] = await conn.execute(
        `INSERT INTO staff (name, email, id_number, password_hash, role, contact) VALUES (?, ?, ?, ?, ?, ?)`,
        ['Import System', 'import@znhs.local', 'IMPORT001', hash, 'admin', null]
      );
      placeholderStaffId = r.insertId;
      idMap.staff['placeholder'] = placeholderStaffId;
    } else {
      for (const row of staffRows) {
        const oid = getOid(row._id);
        const subjects = Array.isArray(row.subjects) ? JSON.stringify(row.subjects) : null;
        const [result] = await conn.execute(
          `INSERT INTO staff (name, email, id_number, password_hash, role, subjects, contact, avatar, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            row.name || '',
            row.email || '',
            row.idNumber || row.id_number || '',
            row.passwordHash || row.password_hash || '',
            row.role || 'teacher',
            subjects,
            row.contact || null,
            row.avatar || null,
            toMySQLDate(row.createdAt || row.created_at),
            toMySQLDate(row.updatedAt || row.updated_at),
          ]
        );
        if (oid) idMap.staff[oid] = result.insertId;
      }
    }
    console.log('Staff:', staffRows.length || 1);

    // --- 2. Classes (or create placeholder if missing but we need it) ---
    const classesPath = path.join(IMPORT_DIR, 'classes.json');
    const classesRows = readJsonLines(classesPath);
    let placeholderClassId = null;

    if (classesRows.length === 0) {
      const needClass = fs.existsSync(path.join(IMPORT_DIR, 'materials.json'));
      if (needClass) {
        const adviserId = placeholderStaffId || Object.values(idMap.staff)[0];
        const [r] = await conn.execute(
          `INSERT INTO classes (grade_level, section, school_year, adviser_id) VALUES (?, ?, ?, ?)`,
          ['Grade 7', 'Import', '2024-2025', adviserId]
        );
        placeholderClassId = r.insertId;
      }
    } else {
      for (const row of classesRows) {
        const oid = getOid(row._id);
        const adviserOid = getOid(row.adviser);
        const adviserId = adviserOid ? idMap.staff[adviserOid] ?? null : (placeholderStaffId || null);
        const [result] = await conn.execute(
          `INSERT INTO classes (grade_level, section, room, school_year, adviser_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            row.gradeLevel || row.grade_level || '',
            row.section || '',
            row.room || null,
            row.schoolYear || row.school_year || '2024-2025',
            adviserId,
            toMySQLDate(row.createdAt || row.created_at),
            toMySQLDate(row.updatedAt || row.updated_at),
          ]
        );
        const classId = result.insertId;
        if (oid) idMap.classes[oid] = classId;
        const teachers = row.teachers || [];
        for (const t of teachers) {
          const tid = getOid(t.teacherId || t.teacher_id);
          if (tid && idMap.staff[tid]) {
            await conn.execute('INSERT INTO class_teachers (class_id, staff_id, subject) VALUES (?, ?, ?)', [classId, idMap.staff[tid], t.subject || '']);
          }
        }
        for (const t of teachers) {
          const tid = getOid(t.teacherId || t.teacher_id);
          if (tid && idMap.staff[tid]) {
            await conn.execute('INSERT IGNORE INTO staff_assigned_classes (staff_id, class_id) VALUES (?, ?)', [idMap.staff[tid], classId]);
          }
        }
      }
    }
    console.log('Classes:', classesRows.length);

    // If staffRows has assignedClasses, import them now that we have class ID map
    if (staffRows.length > 0 && Object.keys(idMap.classes).length > 0) {
      for (const row of staffRows) {
        const staffOid = getOid(row._id);
        const staffId = staffOid ? idMap.staff[staffOid] : null;
        if (!staffId) continue;
        const assigned = Array.isArray(row.assignedClasses) ? row.assignedClasses : [];
        for (const classRef of assigned) {
          const classOid = getOid(classRef);
          const classId = classOid ? idMap.classes[classOid] : null;
          if (classId) {
            await conn.execute(
              'INSERT IGNORE INTO staff_assigned_classes (staff_id, class_id) VALUES (?, ?)',
              [staffId, classId]
            );
          }
        }
      }
    }

    // --- 3. Students ---
    const studentsPath = path.join(IMPORT_DIR, 'students.json');
    const studentsRows = readJsonLines(studentsPath);
    for (const row of studentsRows) {
      const oid = getOid(row._id);
      const classOid = getOid(row.classId || row.class_id);
      const classId = classOid ? idMap.classes[classOid] ?? null : null;
      const [result] = await conn.execute(
        `INSERT INTO students (name, email, id_number, password_hash, grade_level, section, class_id, contact, address, avatar, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.name || '',
          row.email || '',
          row.idNumber || row.id_number || '',
          row.passwordHash || row.password_hash || '',
          row.gradeLevel || row.grade_level || '',
          row.section || '',
          classId,
          row.contact || null,
          row.address || null,
          row.avatar || null,
          row.role || 'student',
          toMySQLDate(row.createdAt || row.created_at),
          toMySQLDate(row.updatedAt || row.updated_at),
        ]
      );
      if (oid) idMap.students[oid] = result.insertId;
    }
    console.log('Students:', studentsRows.length);

    // --- 4. Grades ---
    const gradesPath = path.join(IMPORT_DIR, 'grades.json');
    const gradesRows = readJsonLines(gradesPath);
    const createdById = placeholderStaffId || null;
    for (const row of gradesRows) {
      const studentId = idMap.students[getOid(row.studentId || row.student_id)] ?? null;
      const createdBy = getOid(row.createdBy || row.created_by);
      const cb = createdBy ? idMap.staff[createdBy] ?? createdById : createdById;
      if (studentId == null) continue;
      await conn.execute(
        `INSERT INTO grades (student_id, subject, q1, q2, q3, q4, final, school_year, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          studentId,
          row.subject || '',
          row.q1 ?? null,
          row.q2 ?? null,
          row.q3 ?? null,
          row.q4 ?? null,
          row.final ?? null,
          row.schoolYear || row.school_year || '',
          cb,
          toMySQLDate(row.createdAt || row.created_at),
          toMySQLDate(row.updatedAt || row.updated_at),
        ]
      );
    }
    console.log('Grades:', gradesRows.length);

    // --- 5. Attendances ---
    const attendancesPath = path.join(IMPORT_DIR, 'attendances.json');
    const attendancesRows = readJsonLines(attendancesPath);
    const markedById = placeholderStaffId || null;
    for (const row of attendancesRows) {
      const studentId = idMap.students[getOid(row.studentId || row.student_id)] ?? null;
      const mb = getOid(row.markedBy || row.marked_by) ? idMap.staff[getOid(row.markedBy || row.marked_by)] ?? markedById : markedById;
      if (studentId == null) continue;
      await conn.execute(
        `INSERT INTO attendances (student_id, date, status, subject, remarks, marked_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          studentId,
          toMySQLDate(row.date),
          row.status || 'present',
          row.subject || null,
          row.remarks || null,
          mb,
          toMySQLDate(row.createdAt || row.created_at),
        ]
      );
    }
    console.log('Attendances:', attendancesRows.length);

    // --- 6. Announcements ---
    const announcementsPath = path.join(IMPORT_DIR, 'announcements.json');
    const announcementsRows = readJsonLines(announcementsPath);
    const annCreatedBy = placeholderStaffId || Object.values(idMap.staff)[0];
    for (const row of announcementsRows) {
      const classId = getOid(row.classId || row.class_id) ? idMap.classes[getOid(row.classId || row.class_id)] ?? null : null;
      const cb = idMap.staff[getOid(row.createdBy || row.created_by)] ?? annCreatedBy;
      await conn.execute(
        `INSERT INTO announcements (title, body, date, priority, class_id, visibility, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.title || '',
          row.body || '',
          toMySQLDate(row.date || row.createdAt),
          row.priority || 'normal',
          classId,
          row.visibility || 'all',
          cb,
          toMySQLDate(row.createdAt || row.created_at),
          toMySQLDate(row.updatedAt || row.updated_at),
        ]
      );
    }
    console.log('Announcements:', announcementsRows.length);

    // --- 7. Events ---
    const eventsPath = path.join(IMPORT_DIR, 'events.json');
    const eventsRows = readJsonLines(eventsPath);
    const evCreatedBy = placeholderStaffId || Object.values(idMap.staff)[0];
    for (const row of eventsRows) {
      const cb = idMap.staff[getOid(row.createdBy || row.created_by)] ?? evCreatedBy;
      await conn.execute(
        `INSERT INTO events (title, description, date, created_by, visibility, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          row.title || '',
          row.description || '',
          toMySQLDate(row.date),
          cb,
          row.visibility || 'all',
          toMySQLDate(row.createdAt || row.created_at),
          toMySQLDate(row.updatedAt || row.updated_at),
        ]
      );
    }
    console.log('Events:', eventsRows.length);

    // --- 8. Materials ---
    const materialsPath = path.join(IMPORT_DIR, 'materials.json');
    const materialsRows = readJsonLines(materialsPath);
    const matClassId = placeholderClassId || Object.values(idMap.classes)[0];
    const matUploadedBy = placeholderStaffId || Object.values(idMap.staff)[0];
    for (const row of materialsRows) {
      const oid = getOid(row._id);
      const classId = idMap.classes[getOid(row.classId || row.class_id)] ?? matClassId;
      const uploadedBy = idMap.staff[getOid(row.uploadedBy || row.uploaded_by)] ?? matUploadedBy;
      if (!classId) continue;
      const [result] = await conn.execute(
        `INSERT INTO materials (title, description, type, file_url, file_name, file_size, subject, class_id, uploaded_by, due_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.title || '',
          row.description || null,
          row.type || 'document',
          row.fileUrl || row.file_url || '',
          row.fileName || row.file_name || null,
          row.fileSize ?? row.file_size ?? null,
          row.subject || '',
          classId,
          uploadedBy,
          toMySQLDate(row.dueDate || row.due_date),
          toMySQLDate(row.createdAt || row.created_at),
        ]
      );
      if (oid) idMap.materials[oid] = result.insertId;
    }
    console.log('Materials:', materialsRows.length);

    // --- 9. Submissions (if file exists) ---
    const submissionsPath = path.join(IMPORT_DIR, 'submissions.json');
    const submissionsRows = readJsonLines(submissionsPath);
    for (const row of submissionsRows) {
      const materialId = idMap.materials[getOid(row.materialId || row.material_id)] ?? null;
      const studentId = idMap.students[getOid(row.studentId || row.student_id)] ?? null;
      const gradedBy = getOid(row.gradedBy || row.graded_by) ? idMap.staff[getOid(row.gradedBy || row.graded_by)] ?? null : null;
      if (materialId == null || studentId == null) continue;
      await conn.execute(
        `INSERT INTO submissions (material_id, student_id, file_url, file_name, file_size, comments, status, score, feedback, submitted_at, graded_at, graded_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          materialId,
          studentId,
          row.fileUrl || row.file_url || '',
          row.fileName || row.file_name || '',
          row.fileSize ?? row.file_size ?? null,
          row.comments || null,
          row.status || 'submitted',
          row.score ?? null,
          row.feedback || null,
          toMySQLDate(row.submittedAt || row.submitted_at || row.createdAt),
          toMySQLDate(row.gradedAt || row.graded_at),
          gradedBy,
          toMySQLDate(row.createdAt || row.created_at),
          toMySQLDate(row.updatedAt || row.updated_at),
        ]
      );
    }
    console.log('Submissions:', submissionsRows.length);

    // --- 10. Password resets ---
    const prPath = path.join(IMPORT_DIR, 'passwordresets.json');
    const prRows = readJsonLines(prPath);
    for (const row of prRows) {
      await conn.execute(`INSERT INTO password_resets (email, otp_hash, expires_at, created_at) VALUES (?, ?, ?, ?)`, [
        row.email || '',
        row.otpHash || row.otp_hash || '',
        toMySQLDate(row.expiresAt || row.expires_at),
        toMySQLDate(row.createdAt || row.created_at),
      ]);
    }
    console.log('Password resets:', prRows.length);

    console.log('\nImport done. Check phpMyAdmin -> znhs_aims -> tables.');
  } catch (err) {
    console.error('Import error:', err.message);
    throw err;
  } finally {
    if (conn) await conn.end();
  }
}

run().catch(() => process.exit(1));
