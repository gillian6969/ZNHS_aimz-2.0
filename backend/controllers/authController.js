import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { PasswordReset, Staff, Student, Class, ClassTeacher, StaffAssignedClass, StudentRegistry, StaffRegistry } from '../models/index.js';
import generateToken from '../utils/generateToken.js';

export const registerStudent = async (req, res) => {
  try {
    const { name, email, idNumber, password, gradeLevel, section, contact } = req.body;
    if (!idNumber || !password) return res.status(400).json({ message: 'ID number and password are required' });
    const reg = await StudentRegistry.findOne({ where: { idNumber: idNumber.trim() } });
    if (!reg) return res.status(403).json({ message: 'Your ID number is not in the allowed list. Contact the school admin.' });
    const studentExists = await Student.findOne({ where: { idNumber: idNumber.trim() } });
    if (studentExists) return res.status(400).json({ message: 'This ID is already registered' });
    const finalName = (name && String(name).trim()) || reg.name || 'Student';
    const finalGrade = (gradeLevel && String(gradeLevel).trim()) || reg.yearLevel || null;
    const finalSection = (section && String(section).trim()) || reg.section || null;
    if (!finalGrade || !finalSection) return res.status(400).json({ message: 'Grade level and section are required' });
    if (!email || !String(email).trim()) return res.status(400).json({ message: 'Email is required' });
    const emailTrim = String(email).trim();
    const emailExists = await Student.findOne({ where: { email: emailTrim } });
    if (emailExists) return res.status(400).json({ message: 'Email already in use' });
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const student = await Student.create({
      name: finalName,
      email: emailTrim,
      idNumber: idNumber.trim(),
      passwordHash,
      gradeLevel: finalGrade,
      section: finalSection,
      contact: contact ? String(contact).trim() : null,
      role: 'student',
    });
    if (student) {
      res.status(201).json({
        _id: student.id, name: student.name, email: student.email, idNumber: student.idNumber,
        gradeLevel: student.gradeLevel, section: student.section, role: student.role,
        token: generateToken(student.id, student.role),
      });
    } else res.status(400).json({ message: 'Invalid student data' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const SCHOOL_YEAR = '2024-2025';

export const registerStaff = async (req, res) => {
  try {
    const { name, email, idNumber, password, contact, subjectAssignments = [], advisory } = req.body;
    if (!idNumber || !password) return res.status(400).json({ message: 'ID number and password are required' });
    const reg = await StaffRegistry.findOne({ where: { idNumber: idNumber.trim() } });
    if (!reg) return res.status(403).json({ message: 'Your ID number is not in the allowed list. Contact the school admin.' });
    const staffExists = await Staff.findOne({ where: { idNumber: idNumber.trim() } });
    if (staffExists) return res.status(400).json({ message: 'This ID is already registered' });
    const finalName = (name && String(name).trim()) || reg.name || 'Faculty';
    if (!email || !String(email).trim()) return res.status(400).json({ message: 'Email is required' });
    const emailTrim = String(email).trim();
    const emailExists = await Staff.findOne({ where: { email: emailTrim } });
    if (emailExists) return res.status(400).json({ message: 'Email already in use' });
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const subjectNames = [...new Set((subjectAssignments || []).map((a) => a.subject).filter(Boolean))];
    const staff = await Staff.create({
      name: finalName,
      email: emailTrim,
      idNumber: idNumber.trim(),
      passwordHash,
      role: 'teacher',
      subjects: subjectNames.length ? subjectNames : ['Administration'],
      contact: contact ? String(contact).trim() : null,
    });
    if (!staff) return res.status(400).json({ message: 'Invalid faculty data' });

    // 1. Advisory first: create class only if no adviser yet, set adviser, assign teacher to advisory class, assign students
    if (advisory && advisory.gradeLevel && advisory.section) {
      let cls = await Class.findOne({
        where: { gradeLevel: advisory.gradeLevel, section: advisory.section, schoolYear: SCHOOL_YEAR },
      });
      if (cls && cls.adviserId) return res.status(400).json({ message: 'This advisory class already has an adviser.' });
      if (!cls) cls = await Class.create({ gradeLevel: advisory.gradeLevel, section: advisory.section, schoolYear: SCHOOL_YEAR });
      await cls.update({ adviserId: staff.id });
      const advisorySubject = (advisory.subject && String(advisory.subject).trim()) || 'Advisory';
      const existingAdvisoryTeacher = await ClassTeacher.findOne({ where: { classId: cls.id, subject: advisorySubject } });
      if (!existingAdvisoryTeacher) {
        await ClassTeacher.create({ classId: cls.id, staffId: staff.id, subject: advisorySubject });
        await StaffAssignedClass.findOrCreate({ where: { staffId: staff.id, classId: cls.id }, defaults: { staffId: staff.id, classId: cls.id } });
      }
      const newSubjects = [...new Set([...(staff.subjects || []), advisorySubject])].filter(Boolean);
      await staff.update({ subjects: newSubjects });
      await Student.update(
        { classId: cls.id },
        { where: { gradeLevel: advisory.gradeLevel, section: advisory.section } },
      );
    }

    // 2. Subject assignments: find or create class, avoid duplicate (class+subject), then assign teacher
    for (const row of subjectAssignments || []) {
      if (row.subject && row.gradeLevel && row.section) {
        let cls = await Class.findOne({
          where: { gradeLevel: row.gradeLevel, section: row.section, schoolYear: SCHOOL_YEAR },
        });
        if (!cls) cls = await Class.create({ gradeLevel: row.gradeLevel, section: row.section, schoolYear: SCHOOL_YEAR });
        const existing = await ClassTeacher.findOne({ where: { classId: cls.id, subject: row.subject } });
        if (existing) continue;
        await ClassTeacher.create({ classId: cls.id, staffId: staff.id, subject: row.subject });
        await StaffAssignedClass.findOrCreate({ where: { staffId: staff.id, classId: cls.id }, defaults: { staffId: staff.id, classId: cls.id } });
      }
    }

    await staff.reload();
    const payload = {
      _id: staff.id,
      name: staff.name,
      email: staff.email,
      idNumber: staff.idNumber,
      role: staff.role,
      subjects: staff.subjects,
      contact: staff.contact || undefined,
      avatar: staff.avatar || null,
      token: generateToken(staff.id, staff.role),
    };
    res.status(201).json(payload);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const login = async (req, res) => {
  try {
    const { identifier, password, userType } = req.body;
    if (!identifier || !password || !userType) return res.status(400).json({ message: 'Please provide all fields' });
    let user, role;
    if (userType === 'student') {
      user = await Student.findOne({ where: { [Op.or]: [{ email: identifier }, { idNumber: identifier }] } });
      role = 'student';
    } else if (userType === 'staff') {
      user = await Staff.findOne({
        where: { [Op.or]: [{ email: identifier }, { idNumber: identifier }] },
        include: [{ model: Class, as: 'assignedClasses', attributes: ['id'], through: { attributes: [] } }],
      });
      role = user?.role;
    }
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) return res.status(401).json({ message: 'Invalid credentials' });
    const payload = {
      _id: user.id, name: user.name, email: user.email, idNumber: user.idNumber, role,
      gradeLevel: user.gradeLevel || undefined, section: user.section || undefined,
      subjects: user.subjects || undefined, classId: user.classId || undefined,
      assignedClasses: user.assignedClasses ? user.assignedClasses.map((c) => c.id) : undefined,
      avatar: user.avatar || null,
      contact: user.contact || undefined,
      createdAt: user.createdAt || undefined,
      token: generateToken(user.id, role),
    };
    res.json(payload);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = req.user;
    const data = typeof user.get === 'function' ? user.get({ plain: true }) : (user.toJSON ? user.toJSON() : user);
    if (data && data.id !== undefined && !('_id' in data)) data._id = data.id;
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });
    const user = (await Staff.findOne({ where: { email } })) || (await Student.findOne({ where: { email } }));
    if (!user) return res.status(404).json({ message: 'No account found with that email' });
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const salt = await bcrypt.genSalt(10);
    const otpHash = await bcrypt.hash(otp, salt);
    await PasswordReset.destroy({ where: { email } });
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await PasswordReset.create({ email, otpHash, expiresAt });
    return res.json({ message: 'OTP generated (local only)', otp, expiresAt });
  } catch (error) {
    console.error('requestPasswordReset error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) return res.status(400).json({ message: 'Email, otp and newPassword are required' });
    const record = await PasswordReset.findOne({ where: { email } });
    if (!record) return res.status(400).json({ message: 'No password reset request found' });
    if (record.expiresAt < new Date()) {
      await PasswordReset.destroy({ where: { email } });
      return res.status(400).json({ message: 'OTP expired' });
    }
    const isValid = await bcrypt.compare(otp, record.otpHash);
    if (!isValid) return res.status(400).json({ message: 'Invalid OTP' });
    const staffUser = await Staff.findOne({ where: { email } });
    const studentUser = await Student.findOne({ where: { email } });
    const userType = staffUser ? 'staff' : studentUser ? 'student' : null;
    if (!userType) return res.status(404).json({ message: 'User not found' });
    const passwordSalt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, passwordSalt);
    if (userType === 'staff') await Staff.update({ passwordHash: newHash }, { where: { email } });
    else await Student.update({ passwordHash: newHash }, { where: { email } });
    await PasswordReset.destroy({ where: { email } });
    return res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('resetPassword error', error);
    return res.status(500).json({ message: 'Server error' });
  }
};
