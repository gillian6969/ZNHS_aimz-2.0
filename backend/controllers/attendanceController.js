import { Op } from 'sequelize';
import { Attendance, Staff, Student } from '../models/index.js';

// Parse YYYY-MM-DD as UTC noon so the calendar day is correct in all timezones
// (avoids "one day off" when server/frontend are in different timezones)
const parseDate = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0));
};

// For date-range queries: start of day UTC to start of next day UTC
const parseDateRange = (dateString) => {
  const [year, month, day] = dateString.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month - 1, day + 1, 0, 0, 0, 0));
  return { start, end };
};

export const getAllAttendance = async (req, res) => {
  try {
    const { studentId, date, status, startDate, endDate, subject } = req.query;
    const where = {};
    if (studentId) where.studentId = studentId;
    if (status) where.status = status;
    // CRITICAL: Filter by subject with exact match - normalize subject if provided
    if (subject && typeof subject === 'string' && subject.trim() !== '') {
      where.subject = { [Op.eq]: subject.trim() }; // Explicit exact match - won't match NULL or different subjects
    }
    if (date) {
      const { start, end } = parseDateRange(date);
      where.date = { [Op.gte]: start, [Op.lt]: end };
    } else if (startDate && endDate) {
      where.date = { [Op.gte]: new Date(startDate), [Op.lte]: new Date(endDate) };
    }
    const attendance = await Attendance.findAll({
      where,
      include: [
        { model: Student, attributes: ['id', 'name', 'idNumber', 'section', 'gradeLevel'] },
        { model: Staff, as: 'marker', attributes: ['id', 'name'], required: false },
      ],
      order: [['date', 'DESC']],
    });
    const list = attendance.map((a) => {
      const j = a.toJSON ? a.toJSON() : a.get();
      if (j.Student) j.studentId = j.Student;
      if (j.marker) j.markedBy = j.marker;
      delete j.marker;
      return j;
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAttendanceById = async (req, res) => {
  try {
    const attendance = await Attendance.findByPk(req.params.id, {
      include: [
        { model: Student, attributes: ['id', 'name', 'idNumber', 'section', 'gradeLevel'] },
        { model: Staff, as: 'marker', attributes: ['id', 'name'], required: false },
      ],
    });
    if (!attendance) return res.status(404).json({ message: 'Attendance record not found' });
    const j = attendance.toJSON ? attendance.toJSON() : attendance.get();
    if (j.Student) j.studentId = j.Student;
    if (j.marker) j.markedBy = j.marker;
    delete j.marker;
    res.json(j);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createAttendance = async (req, res) => {
  try {
    const { studentId, date, status, subject, remarks } = req.body;
    const student = await Student.findByPk(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    
    // Require subject to prevent cross-teacher attendance issues
    if (!subject || typeof subject !== 'string' || subject.trim() === '') {
      return res.status(400).json({ message: 'Subject is required when marking attendance' });
    }
    
    // Normalize subject: trim whitespace and ensure consistent format
    const normalizedSubject = subject.trim();
    
    const dateStr = date || new Date().toISOString().split('T')[0];
    const attendanceDate = parseDate(dateStr);
    const { start, end } = parseDateRange(dateStr);
    
    // CRITICAL: Include subject in existing check - each (student, date, subject) has its own record
    // This ensures Teacher A's Filipino attendance doesn't overwrite Teacher B's Math attendance
    // Use Op.eq for explicit exact match and Op.ne for NULL to ensure we don't match old records without subject
    const existingWhere = { 
      studentId, 
      date: { [Op.gte]: start, [Op.lt]: end },
      subject: { [Op.eq]: normalizedSubject }, // Explicit exact match - won't match NULL or different subjects
    };
    
    const existing = await Attendance.findOne({
      where: existingWhere,
    });
    
    let attendance;
    if (existing) {
      // Verify the existing record has the correct subject before updating
      const existingSubject = existing.subject ? existing.subject.trim() : null;
      if (existingSubject !== normalizedSubject) {
        // This shouldn't happen if query is correct, but add safety check
        console.error(`Subject mismatch: existing=${existingSubject}, new=${normalizedSubject}`);
        return res.status(400).json({ message: 'Subject mismatch detected. Cannot update attendance.' });
      }
      
      // Update existing record - ensure subject is set correctly
      await existing.update({ 
        status, 
        subject: normalizedSubject, // Always set normalized subject
        remarks: remarks !== undefined ? remarks : existing.remarks, 
        markedBy: req.user.id 
      });
      attendance = await existing.reload();
    } else {
      // Create new record with normalized subject
      attendance = await Attendance.create({
        studentId, 
        date: attendanceDate, 
        status, 
        subject: normalizedSubject, // Always require normalized subject
        remarks, 
        markedBy: req.user.id,
      });
    }
    res.status(201).json(attendance.toJSON ? attendance.toJSON() : attendance);
  } catch (error) {
    console.error('Error creating/updating attendance:', error);
    res.status(500).json({ message: error.message });
  }
};

export const updateAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.findByPk(req.params.id);
    if (!attendance) return res.status(404).json({ message: 'Attendance record not found' });
    const { status, remarks } = req.body;
    await attendance.update({ status: status ?? attendance.status, remarks: remarks !== undefined ? remarks : attendance.remarks });
    const updated = await attendance.reload();
    res.json(updated.toJSON ? updated.toJSON() : updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.findByPk(req.params.id);
    if (!attendance) return res.status(404).json({ message: 'Attendance record not found' });
    await attendance.destroy();
    res.json({ message: 'Attendance record removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const bulkCreateAttendance = async (req, res) => {
  try {
    const { studentIds, date, status, subject } = req.body;
    if (!studentIds || !Array.isArray(studentIds)) return res.status(400).json({ message: 'Please provide student IDs array' });
    const attendanceDate = date ? parseDate(date) : parseDate(new Date().toISOString().split('T')[0]);
    const records = studentIds.map((studentId) => ({
      studentId, date: attendanceDate, status: status || 'present', subject, markedBy: req.user.id,
    }));
    const created = await Attendance.bulkCreate(records);
    res.status(201).json(created.map((c) => (c.toJSON ? c.toJSON() : c)));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAttendanceStats = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { startDate, endDate } = req.query;
    const where = { studentId };
    if (startDate && endDate) where.date = { [Op.gte]: new Date(startDate), [Op.lte]: new Date(endDate) };
    const attendance = await Attendance.findAll({ where });
    const total = attendance.length;
    const present = attendance.filter((a) => a.status === 'present').length;
    const absent = attendance.filter((a) => a.status === 'absent').length;
    const late = attendance.filter((a) => a.status === 'late').length;
    const excused = attendance.filter((a) => a.status === 'excused').length;
    const attendanceRate = total > 0 ? ((present + late) / total * 100).toFixed(2) : 0;
    res.json({ total, present, absent, late, excused, attendanceRate });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
