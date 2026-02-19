import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { Attendance, Class, Grade, Student } from '../models/index.js';

export const getAllStudents = async (req, res) => {
  try {
    const students = await Student.findAll({
      attributes: { exclude: ['passwordHash'] },
      order: [['name', 'ASC']],
    });
    res.json(students);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStudentById = async (req, res) => {
  try {
    const student = await Student.findByPk(req.params.id, { attributes: { exclude: ['passwordHash'] } });
    if (!student) return res.status(404).json({ message: 'Student not found' });
    res.json(student.toJSON ? student.toJSON() : student);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createStudent = async (req, res) => {
  try {
    const { name, email, idNumber, password, gradeLevel, section, contact, address } = req.body;
    const studentExists = await Student.findOne({ where: { [Op.or]: [{ email }, { idNumber }] } });
    if (studentExists) return res.status(400).json({ message: 'Student already exists' });
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const matchingClass = await Class.findOne({ where: { gradeLevel, section, schoolYear: '2024-2025' } });
    const student = await Student.create({
      name, email, idNumber, passwordHash, gradeLevel, section, contact, address,
      classId: matchingClass ? matchingClass.id : null, role: 'student',
    });
    res.status(201).json(student.toJSON ? student.toJSON() : student);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const student = await Student.findByPk(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const { name, email, gradeLevel, section, contact, address } = req.body;
    const gradeOrSectionChanged =
      (gradeLevel && gradeLevel !== student.gradeLevel) || (section && section !== student.section);
    await student.update({
      name: name ?? student.name, email: email ?? student.email,
      gradeLevel: gradeLevel ?? student.gradeLevel, section: section ?? student.section,
      contact: contact !== undefined ? contact : student.contact,
      address: address !== undefined ? address : student.address,
    });
    if (gradeOrSectionChanged) {
      const updated = await student.reload();
      const matchingClass = await Class.findOne({
        where: { gradeLevel: updated.gradeLevel, section: updated.section, schoolYear: '2024-2025' },
      });
      await student.update({ classId: matchingClass ? matchingClass.id : null });
    }
    const updatedStudent = await student.reload();
    res.json(updatedStudent.toJSON ? updatedStudent.toJSON() : updatedStudent);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const student = await Student.findByPk(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    await student.destroy();
    res.json({ message: 'Student removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStudentGrades = async (req, res) => {
  try {
    const grades = await Grade.findAll({ where: { studentId: req.params.id }, order: [['subject', 'ASC']] });
    res.json(grades);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStudentAttendance = async (req, res) => {
  try {
    const attendance = await Attendance.findAll({
      where: { studentId: req.params.id },
      order: [['date', 'DESC']],
    });
    res.json(attendance);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const resetStudentPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword) return res.status(400).json({ message: 'Please provide new password' });
    const student = await Student.findByPk(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const salt = await bcrypt.genSalt(10);
    await student.update({ passwordHash: await bcrypt.hash(newPassword, salt) });
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const changeStudentPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Please provide current password and new password' });
    if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    const student = await Student.findByPk(req.params.id);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    if (req.user.role !== 'admin' && String(req.user.id) !== String(student.id)) {
      return res.status(403).json({ message: 'You can only change your own password' });
    }
    const isPasswordValid = await bcrypt.compare(currentPassword, student.passwordHash);
    if (!isPasswordValid) return res.status(401).json({ message: 'Current password is incorrect' });
    const salt = await bcrypt.genSalt(10);
    await student.update({ passwordHash: await bcrypt.hash(newPassword, salt) });
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadStudentAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please upload an image' });
    const studentId = parseInt(req.params.id, 10);
    if (Number.isNaN(studentId)) return res.status(400).json({ message: 'Invalid user id' });
    const student = await Student.findByPk(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    await student.update({ avatar: avatarUrl });
    const updated = await Student.findByPk(studentId, { attributes: { exclude: ['passwordHash'] } });
    const userJson = updated.toJSON ? updated.toJSON() : updated.get({ plain: true });
    res.json({ avatar: avatarUrl, success: true, message: 'Avatar uploaded successfully', user: userJson });
  } catch (error) {
    console.error('Avatar upload error:', error);
    res.status(500).json({ message: error.message || 'Failed to upload avatar', success: false });
  }
};
