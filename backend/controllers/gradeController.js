import { Grade, Staff, Student } from '../models/index.js';

export const getAllGrades = async (req, res) => {
  try {
    const { subject, schoolYear, studentId } = req.query;
    const where = {};
    if (subject) where.subject = subject;
    if (schoolYear) where.schoolYear = schoolYear;
    if (studentId) where.studentId = studentId;
    const grades = await Grade.findAll({
      where,
      include: [
        { model: Student, attributes: ['id', 'name', 'idNumber', 'section', 'gradeLevel'] },
        { model: Staff, as: 'creator', attributes: ['id', 'name'], required: false },
      ],
      order: [['subject', 'ASC']],
    });
    const list = grades.map((g) => {
      const j = g.toJSON ? g.toJSON() : g.get();
      if (j.Student) j.studentId = j.Student;
      if (j.creator) j.createdBy = j.creator;
      delete j.creator;
      return j;
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getGradeById = async (req, res) => {
  try {
    const grade = await Grade.findByPk(req.params.id, {
      include: [{ model: Student, attributes: ['id', 'name', 'idNumber', 'section'] }],
    });
    if (!grade) return res.status(404).json({ message: 'Grade not found' });
    const j = grade.toJSON ? grade.toJSON() : grade.get();
    if (j.Student) j.studentId = j.Student;
    res.json(j);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createGrade = async (req, res) => {
  try {
    const { studentId, subject, q1, q2, q3, q4, final, schoolYear } = req.body;
    const student = await Student.findByPk(studentId);
    if (!student) return res.status(404).json({ message: 'Student not found' });
    const gradeExists = await Grade.findOne({ where: { studentId, subject, schoolYear } });
    if (gradeExists) return res.status(400).json({ message: 'Grade already exists for this student and subject' });
    // Store null for empty quarters so they stay blank; final only when all quarters filled
    const num = (v) => (v !== undefined && v !== null && v !== '' ? Number(v) : null);
    const grade = await Grade.create({
      studentId, subject,
      q1: num(q1), q2: num(q2), q3: num(q3), q4: num(q4), final: num(final),
      schoolYear, createdBy: req.user.id,
    });
    res.status(201).json(grade.toJSON ? grade.toJSON() : grade);
  } catch (error) {
    console.error('Grade creation error:', error);
    res.status(500).json({ message: error.message });
  }
};

export const updateGrade = async (req, res) => {
  try {
    const grade = await Grade.findByPk(req.params.id);
    if (!grade) return res.status(404).json({ message: 'Grade not found' });
    const { q1, q2, q3, q4, final } = req.body;
    const num = (v) => (v !== undefined && v !== null && v !== '' ? Number(v) : null);
    await grade.update({
      q1: q1 !== undefined ? num(q1) : grade.q1,
      q2: q2 !== undefined ? num(q2) : grade.q2,
      q3: q3 !== undefined ? num(q3) : grade.q3,
      q4: q4 !== undefined ? num(q4) : grade.q4,
      final: final !== undefined ? num(final) : grade.final,
    });
    const updated = await grade.reload();
    res.json(updated.toJSON ? updated.toJSON() : updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteGrade = async (req, res) => {
  try {
    const grade = await Grade.findByPk(req.params.id);
    if (!grade) return res.status(404).json({ message: 'Grade not found' });
    await grade.destroy();
    res.json({ message: 'Grade removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const bulkUpdateGrades = async (req, res) => {
  try {
    const { grades: gradesData } = req.body;
    for (const gd of gradesData || []) {
      const id = gd._id ?? gd.id;
      const grade = await Grade.findByPk(id);
      if (grade) {
        const upd = {};
        if (gd.q1 !== undefined) upd.q1 = gd.q1;
        if (gd.q2 !== undefined) upd.q2 = gd.q2;
        if (gd.q3 !== undefined) upd.q3 = gd.q3;
        if (gd.q4 !== undefined) upd.q4 = gd.q4;
        if (gd.final !== undefined) upd.final = gd.final;
        await grade.update(upd);
      }
    }
    res.json({ message: 'Grades updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
