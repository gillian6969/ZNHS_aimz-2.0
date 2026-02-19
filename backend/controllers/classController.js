import { Op } from 'sequelize';
import { Class, ClassTeacher, Staff, StaffAssignedClass, Student } from '../models/index.js';

async function classToResponse(classRow, options = {}) {
  const includeTeachers = options.includeTeachers !== false;
  const includeStudents = options.includeStudents !== false;
  const includeAdviser = options.includeAdviser !== false;
  const data = classRow.toJSON ? classRow.toJSON() : Object.assign({}, classRow.get ? classRow.get() : classRow);
  data.className = `${data.gradeLevel || ''} - ${data.section || ''}`.trim() || 'Class';
  // Normalize id to _id for frontend compatibility
  if (data.id && !data._id) {
    data._id = data.id;
  }
  if (includeTeachers) {
    const cts = await ClassTeacher.findAll({
      where: { classId: classRow.id },
      include: [{ model: Staff, as: 'teacher', attributes: ['id', 'name', 'email', 'subjects'] }],
    });
    data.teachers = cts.map((ct) => ({
      teacherId: ct.teacher ? (ct.teacher.toJSON ? ct.teacher.toJSON() : ct.teacher) : { id: ct.staffId },
      subject: ct.subject,
    }));
  }
  if (includeStudents) {
    const students = await Student.findAll({
      // Primary source: students explicitly assigned to this classId.
      // Fallback: students whose gradeLevel/section match this class but classId is null,
      // so newly added students still appear for the adviser/subject teachers.
      where: {
        [Op.or]: [
          { classId: classRow.id },
          {
            classId: null,
            gradeLevel: classRow.gradeLevel,
            section: classRow.section,
          },
        ],
      },
      attributes: ['id', 'name', 'idNumber', 'email', 'gradeLevel', 'section'],
    });
    data.students = students.map((s) => {
      const student = s.toJSON ? s.toJSON() : s;
      // Normalize id to _id for frontend compatibility
      if (student.id && !student._id) {
        student._id = student.id;
      }
      return student;
    });
  }
  if (includeAdviser && classRow.adviser) data.adviser = classRow.adviser.toJSON ? classRow.adviser.toJSON() : classRow.adviser;
  delete data.class_teachers;
  delete data.teacherList;
  return data;
}

/** Public: list classes for registration dropdowns (id, gradeLevel, section only) */
export const getClassesList = async (req, res) => {
  try {
    const classes = await Class.findAll({
      attributes: ['id', 'gradeLevel', 'section'],
      order: [
        ['gradeLevel', 'ASC'],
        ['section', 'ASC'],
      ],
    });
    const list = classes.map((c) => ({
      id: c.id,
      gradeLevel: c.gradeLevel,
      section: c.section,
      label: `${c.gradeLevel} - ${c.section}`,
    }));
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/** Public: (gradeLevel, section) that already have an adviser - for faculty registration */
export const getAdvisoryTaken = async (req, res) => {
  try {
    const classes = await Class.findAll({
      where: { adviserId: { [Op.ne]: null } },
      attributes: ['gradeLevel', 'section'],
      raw: true,
    });
    res.json(classes.map((c) => ({ gradeLevel: c.gradeLevel, section: c.section })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/** Public: (gradeLevel, section, subject) already assigned - for faculty registration */
export const getSubjectAssignmentsTaken = async (req, res) => {
  try {
    const cts = await ClassTeacher.findAll({
      attributes: ['subject'],
      include: [{ model: Class, attributes: ['gradeLevel', 'section'], required: true }],
    });
    const taken = cts.map((ct) => ({
      gradeLevel: ct.Class?.gradeLevel,
      section: ct.Class?.section,
      subject: ct.subject,
    })).filter((t) => t.gradeLevel && t.section && t.subject);
    res.json(taken);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getAllClasses = async (req, res) => {
  try {
    const { schoolYear, gradeLevel } = req.query;
    const where = {};
    if (schoolYear) where.schoolYear = schoolYear;
    if (gradeLevel) where.gradeLevel = gradeLevel;
    const classes = await Class.findAll({
      where,
      include: [
        { model: Staff, as: 'adviser', attributes: ['id', 'name', 'email', 'idNumber'] },
        { model: ClassTeacher, include: [{ model: Staff, as: 'teacher', attributes: ['id', 'name', 'email', 'subjects'] }] },
      ],
      order: [
        ['gradeLevel', 'ASC'],
        ['section', 'ASC'],
      ],
    });
    const result = await Promise.all(classes.map((c) => classToResponse(c, { includeTeachers: true, includeStudents: true, includeAdviser: true })));
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getClassById = async (req, res) => {
  try {
    const classData = await Class.findByPk(req.params.id, {
      include: [
        { model: Staff, as: 'adviser', attributes: ['id', 'name', 'email', 'idNumber'] },
        { model: ClassTeacher, include: [{ model: Staff, as: 'teacher', attributes: ['id', 'name', 'email', 'subjects'] }] },
      ],
    });
    if (!classData) return res.status(404).json({ message: 'Class not found' });
    const data = await classToResponse(classData, { includeTeachers: true, includeStudents: true, includeAdviser: true });
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createClass = async (req, res) => {
  try {
    const { gradeLevel, section, schoolYear, teachers, students, adviser } = req.body;
    const classExists = await Class.findOne({ where: { gradeLevel, section, schoolYear: schoolYear || '2024-2025' } });
    if (classExists) return res.status(400).json({ message: 'Class already exists for this grade, section, and school year' });
    const newClass = await Class.create({
      gradeLevel, section, schoolYear: schoolYear || '2024-2025',
      adviserId: adviser || null,
    });
    if (teachers && teachers.length > 0) {
      for (const t of teachers) {
        const teacherId = t.teacherId || t.teacher_id;
        if (teacherId) {
          await ClassTeacher.create({ classId: newClass.id, staffId: teacherId, subject: t.subject || '' });
          await StaffAssignedClass.findOrCreate({ where: { staffId: teacherId, classId: newClass.id }, defaults: { staffId: teacherId, classId: newClass.id } });
        }
      }
    }
    if (students && students.length > 0) {
      await Student.update({ classId: newClass.id }, { where: { id: students } });
    }
    const withAssocs = await Class.findByPk(newClass.id, {
      include: [
        { model: Staff, as: 'adviser', attributes: ['id', 'name', 'email', 'idNumber'] },
        { model: ClassTeacher, include: [{ model: Staff, as: 'teacher', attributes: ['id', 'name', 'email', 'subjects'] }] },
      ],
    });
    const data = await classToResponse(withAssocs, { includeStudents: true });
    res.status(201).json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateClass = async (req, res) => {
  try {
    const classData = await Class.findByPk(req.params.id, {
      include: [{ model: ClassTeacher, include: [{ model: Staff, as: 'teacher' }] }],
    });
    if (!classData) return res.status(404).json({ message: 'Class not found' });
    const { gradeLevel, section, teachers, students, adviser } = req.body;
    await classData.update({
      gradeLevel: gradeLevel ?? classData.gradeLevel,
      section: section ?? classData.section,
      adviserId: adviser !== undefined ? (adviser || null) : classData.adviserId,
    });
    if (teachers) {
      const oldCts = await ClassTeacher.findAll({ where: { classId: classData.id } });
      const oldStaffIds = oldCts.map((ct) => ct.staffId);
      await ClassTeacher.destroy({ where: { classId: classData.id } });
      for (const sid of oldStaffIds) {
        const count = await ClassTeacher.count({ where: { staffId: sid } });
        if (count === 0) await StaffAssignedClass.destroy({ where: { staffId: sid, classId: classData.id } });
      }
      for (const t of teachers) {
        const teacherId = t.teacherId || t.teacher_id;
        if (teacherId) {
          await ClassTeacher.create({ classId: classData.id, staffId: teacherId, subject: t.subject || '' });
          await StaffAssignedClass.findOrCreate({ where: { staffId: teacherId, classId: classData.id }, defaults: { staffId: teacherId, classId: classData.id } });
        }
      }
    }
    if (students) {
      await Student.update({ classId: null }, { where: { classId: classData.id } });
      if (students.length > 0) await Student.update({ classId: classData.id }, { where: { id: students } });
    }
    const updated = await Class.findByPk(classData.id, {
      include: [
        { model: Staff, as: 'adviser', attributes: ['id', 'name', 'email', 'idNumber'] },
        { model: ClassTeacher, include: [{ model: Staff, as: 'teacher', attributes: ['id', 'name', 'email', 'subjects'] }] },
      ],
    });
    const data = await classToResponse(updated, { includeStudents: true });
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteClass = async (req, res) => {
  try {
    const classData = await Class.findByPk(req.params.id, { include: [{ model: ClassTeacher }] });
    if (!classData) return res.status(404).json({ message: 'Class not found' });
    await Student.update({ classId: null }, { where: { classId: classData.id } });
    const teacherIds = (classData.class_teachers || []).map((ct) => ct.staffId);
    await ClassTeacher.destroy({ where: { classId: classData.id } });
    await StaffAssignedClass.destroy({ where: { classId: classData.id } });
    await classData.destroy();
    res.json({ message: 'Class removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const addStudentToClass = async (req, res) => {
  try {
    const { studentId } = req.body;
    const classData = await Class.findByPk(req.params.id);
    if (!classData) return res.status(404).json({ message: 'Class not found' });
    const student = await Student.findByPk(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const inClass = await Student.findOne({ where: { id: studentId, classId: classData.id } });
    if (inClass) return res.status(400).json({ message: 'Student already in this class' });
    await student.update({ classId: classData.id });
    const data = await classToResponse(await classData.reload(), { includeStudents: true });
    res.json({ message: 'Student added to class', class: data });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const removeStudentFromClass = async (req, res) => {
  try {
    const classData = await Class.findByPk(req.params.id);
    if (!classData) return res.status(404).json({ message: 'Class not found' });
    await Student.update({ classId: null }, { where: { id: req.params.studentId, classId: classData.id } });
    res.json({ message: 'Student removed from class' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTeacherClasses = async (req, res) => {
  try {
    const classes = await Class.findAll({
      include: [
        { model: ClassTeacher, where: { staffId: req.params.teacherId }, required: true, include: [{ model: Staff, as: 'teacher', attributes: ['id', 'name', 'email'] }] },
        { model: Staff, as: 'adviser', attributes: ['id', 'name', 'email', 'idNumber'] },
      ],
    });
    const result = await Promise.all(classes.map((c) => classToResponse(c, { includeTeachers: true, includeStudents: true, includeAdviser: true })));
    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
