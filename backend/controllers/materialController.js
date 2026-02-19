import { Class, Material, Staff, Student, Submission } from '../models/index.js';

export const getAllMaterials = async (req, res) => {
  try {
    const { classId, subject, type } = req.query;
    const where = {};
    if (classId) where.classId = classId;
    if (subject) where.subject = subject;
    if (type) where.type = type;
    const materials = await Material.findAll({
      where,
      include: [
        { model: Staff, as: 'uploader', attributes: ['id', 'name', 'email'] },
        { model: Class, attributes: ['id', 'gradeLevel', 'section'] },
      ],
      order: [['createdAt', 'DESC']],
    });
    const list = materials.map((m) => {
      const j = m.toJSON ? m.toJSON() : m.get();
      if (j.Class) j.classId = j.Class;
      if (j.uploader) j.uploadedBy = j.uploader;
      delete j.uploader;
      return j;
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMaterialById = async (req, res) => {
  try {
    const material = await Material.findByPk(req.params.id, {
      include: [
        { model: Staff, as: 'uploader', attributes: ['id', 'name', 'email'] },
        { model: Class, attributes: ['id', 'gradeLevel', 'section'] },
      ],
    });
    if (!material) return res.status(404).json({ message: 'Material not found' });
    const j = material.toJSON ? material.toJSON() : material.get();
    if (j.Class) j.classId = j.Class;
    if (j.uploader) j.uploadedBy = j.uploader;
    delete j.uploader;
    res.json(j);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createMaterial = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please upload a file' });
    const { title, description, materialType, subject, classId, dueDate } = req.body;
    const fileUrl = `/uploads/materials/${req.file.filename}`;
    const material = await Material.create({
      title,
      description,
      type: materialType || 'document',
      fileUrl,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      subject,
      classId,
      uploadedBy: req.user.id,
      dueDate: dueDate || null,
    });
    res.status(201).json(material.toJSON ? material.toJSON() : material);
  } catch (error) {
    console.error('Material creation error:', error);
    res.status(500).json({ message: error.message });
  }
};

export const updateMaterial = async (req, res) => {
  try {
    const material = await Material.findByPk(req.params.id);
    if (!material) return res.status(404).json({ message: 'Material not found' });
    if (String(material.uploadedBy) !== String(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to update this material' });
    }
    const { title, description, type, fileUrl, fileName, fileSize, dueDate } = req.body;
    await material.update({
      title: title ?? material.title,
      description: description !== undefined ? description : material.description,
      type: type ?? material.type,
      fileUrl: fileUrl ?? material.fileUrl,
      fileName: fileName ?? material.fileName,
      fileSize: fileSize !== undefined ? fileSize : material.fileSize,
      dueDate: dueDate !== undefined ? dueDate : material.dueDate,
    });
    const updated = await material.reload();
    res.json(updated.toJSON ? updated.toJSON() : updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteMaterial = async (req, res) => {
  try {
    const material = await Material.findByPk(req.params.id);
    if (!material) return res.status(404).json({ message: 'Material not found' });
    if (String(material.uploadedBy) !== String(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to delete this material' });
    }
    await material.destroy();
    res.json({ message: 'Material removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMaterialSubmissions = async (req, res) => {
  try {
    const submissions = await Submission.findAll({
      where: { materialId: req.params.id },
      include: [{ model: Student, attributes: ['id', 'name', 'idNumber', 'email'] }],
      order: [['submittedAt', 'DESC']],
    });
    const list = submissions.map((s) => {
      const j = s.toJSON ? s.toJSON() : s.get();
      if (j.Student) j.studentId = j.Student;
      return j;
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
