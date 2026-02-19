import { Material, Staff, Student, Submission } from '../models/index.js';

export const getAllSubmissions = async (req, res) => {
  try {
    const { studentId, materialId, status } = req.query;
    const where = {};
    if (studentId) where.studentId = studentId;
    if (materialId) where.materialId = materialId;
    if (status) where.status = status;
    const submissions = await Submission.findAll({
      where,
      include: [
        { model: Student, attributes: ['id', 'name', 'idNumber', 'email'] },
        { model: Material, attributes: ['id', 'title', 'subject', 'dueDate'] },
        { model: Staff, as: 'grader', attributes: ['id', 'name', 'email'], required: false },
      ],
      order: [['submittedAt', 'DESC']],
    });
    const list = submissions.map((s) => {
      const j = s.toJSON ? s.toJSON() : s.get();
      if (j.Student) j.studentId = j.Student;
      if (j.Material) j.materialId = j.Material;
      if (j.grader) j.gradedBy = j.grader;
      delete j.grader;
      return j;
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getSubmissionById = async (req, res) => {
  try {
    const submission = await Submission.findByPk(req.params.id, {
      include: [
        { model: Student, attributes: ['id', 'name', 'idNumber', 'email'] },
        { model: Material, attributes: ['id', 'title', 'subject', 'dueDate'] },
        { model: Staff, as: 'grader', attributes: ['id', 'name', 'email'], required: false },
      ],
    });
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    const j = submission.toJSON ? submission.toJSON() : submission.get();
    if (j.Student) j.studentId = j.Student;
    if (j.Material) j.materialId = j.Material;
    if (j.grader) j.gradedBy = j.grader;
    delete j.grader;
    res.json(j);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createSubmission = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please upload a file' });
    const { materialId, comments } = req.body;
    const material = await Material.findByPk(materialId);
    if (!material) return res.status(404).json({ message: 'Material not found' });
    const existing = await Submission.findOne({ where: { materialId, studentId: req.user.id } });
    if (existing) return res.status(400).json({ message: 'You have already submitted this assignment' });
    const isLate = material.dueDate && new Date() > new Date(material.dueDate);
    const fileUrl = `/uploads/submissions/${req.file.filename}`;
    const submission = await Submission.create({
      materialId,
      studentId: req.user.id,
      fileUrl,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      comments: comments || '',
      status: isLate ? 'late' : 'submitted',
    });
    res.status(201).json(submission.toJSON ? submission.toJSON() : submission);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateSubmission = async (req, res) => {
  try {
    const submission = await Submission.findByPk(req.params.id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    if (String(submission.studentId) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not authorized to update this submission' });
    }
    const { fileUrl, fileName, fileSize, comments } = req.body;
    await submission.update({
      fileUrl: fileUrl ?? submission.fileUrl,
      fileName: fileName ?? submission.fileName,
      fileSize: fileSize !== undefined ? fileSize : submission.fileSize,
      comments: comments !== undefined ? comments : submission.comments,
      submittedAt: new Date(),
    });
    const updated = await submission.reload();
    res.json(updated.toJSON ? updated.toJSON() : updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const gradeSubmission = async (req, res) => {
  try {
    const submission = await Submission.findByPk(req.params.id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    const { score, feedback } = req.body;
    await submission.update({
      score,
      feedback: feedback || '',
      status: 'graded',
      gradedAt: new Date(),
      gradedBy: req.user.id,
    });
    const graded = await Submission.findByPk(submission.id, {
      include: [
        { model: Material, attributes: ['id', 'title', 'subject', 'dueDate', 'type'] },
        { model: Student, attributes: ['id', 'name', 'idNumber', 'email'] },
        { model: Staff, as: 'grader', attributes: ['id', 'name', 'email'] },
      ],
    });
    const j = graded.toJSON ? graded.toJSON() : graded.get();
    if (j.Material) j.materialId = j.Material;
    if (j.Student) j.studentId = j.Student;
    if (j.grader) j.gradedBy = j.grader;
    delete j.grader;
    res.json(j);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteSubmission = async (req, res) => {
  try {
    const submission = await Submission.findByPk(req.params.id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });
    if (String(submission.studentId) !== String(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this submission' });
    }
    await submission.destroy();
    res.json({ message: 'Submission removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStudentSubmissions = async (req, res) => {
  try {
    const submissions = await Submission.findAll({
      where: { studentId: req.params.studentId },
      include: [
        { model: Material, attributes: ['id', 'title', 'subject', 'dueDate', 'type'] },
        { model: Staff, as: 'gradedBy', attributes: ['id', 'name'], required: false },
      ],
      order: [['submittedAt', 'DESC']],
    });
    const list = submissions.map((s) => {
      const j = s.toJSON ? s.toJSON() : s.get();
      if (j.Material) j.materialId = j.Material;
      return j;
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
