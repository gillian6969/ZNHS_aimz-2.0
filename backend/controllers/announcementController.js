import { Op } from 'sequelize';
import { Announcement, Class, Staff } from '../models/index.js';

export const getAllAnnouncements = async (req, res) => {
  try {
    const { visibility, classId } = req.query;
    const where = {};
    
    // Handle visibility filter
    if (visibility) {
      where.visibility = visibility;
    } else {
      if (req.user.role === 'student') {
        where.visibility = { [Op.in]: ['students', 'all'] };
      } else if (req.user.role === 'teacher' || req.user.role === 'admin') {
        where.visibility = { [Op.in]: ['staff', 'all'] };
      }
    }
    
    // Handle classId filter - students see announcements for their class OR general (null) announcements
    // Teachers/admins can filter by specific classId query parameter
    if (req.user.role === 'student') {
      // Students: show announcements for their class OR general announcements (classId = null)
      // Handle both classId (camelCase) and class_id (snake_case) from Sequelize
      const studentClassId = req.user.classId || req.user.class_id;
      if (studentClassId) {
        const classIdInt = typeof studentClassId === 'number' ? studentClassId : parseInt(studentClassId, 10);
        if (!isNaN(classIdInt)) {
          where[Op.or] = [
            { classId: classIdInt },
            { classId: null }
          ];
        } else {
          // If classId is invalid, only show general announcements
          where.classId = null;
        }
      } else {
        // If student has no classId, only show general announcements
        where.classId = null;
      }
    } else if (classId) {
      // For teachers/admins: if classId query param provided, show that class OR general announcements
      const classIdInt = parseInt(classId, 10);
      if (!isNaN(classIdInt)) {
        where[Op.or] = [
          { classId: classIdInt },
          { classId: null }
        ];
      }
    }
    const announcements = await Announcement.findAll({
      where,
      include: [
        { model: Staff, as: 'creator', attributes: ['id', 'name', 'role'] },
        { model: Class, attributes: ['id', 'gradeLevel', 'section'], required: false },
      ],
      order: [['createdAt', 'DESC']],
    });
    const list = announcements.map((a) => {
      const j = a.toJSON ? a.toJSON() : a.get();
      if (j.Class) {
        j.classId = j.Class;
        delete j.Class;
      }
      if (j.creator) {
        j.createdBy = j.creator;
        delete j.creator;
      }
      if (j.id && !j._id) j._id = j.id;
      j.subject = j.subject ?? null;
      return j;
    });
    res.json(list);
  } catch (error) {
    console.error('getAllAnnouncements error:', error);
    res.status(500).json({ message: error.message || 'Failed to load announcements' });
  }
};

export const getAnnouncementById = async (req, res) => {
  try {
    const announcement = await Announcement.findByPk(req.params.id, {
      include: [{ model: Staff, as: 'creator', attributes: ['id', 'name', 'role'] }],
    });
    if (!announcement) return res.status(404).json({ message: 'Announcement not found' });
    const j = announcement.toJSON ? announcement.toJSON() : announcement.get();
    if (j.creator) j.createdBy = j.creator;
    delete j.creator;
    res.json(j);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createAnnouncement = async (req, res) => {
  try {
    const { title, body, priority, classId, visibility, subject } = req.body;
    if (!title || !body) return res.status(400).json({ message: 'Please provide title and body' });
    const creatorId = req.user?.id ?? req.user?._id;
    if (!creatorId) return res.status(401).json({ message: 'Not authorized' });
    const parsedClassId = classId && String(classId).trim() && String(classId) !== 'all'
      ? parseInt(classId, 10)
      : null;
    const subjectVal = subject && String(subject).trim() ? String(subject).trim() : null;
    const announcement = await Announcement.create({
      title: String(title).trim(),
      body: String(body).trim(),
      priority: priority === 'high' || priority === 'urgent' ? priority : 'normal',
      classId: !isNaN(parsedClassId) ? parsedClassId : null,
      subject: subjectVal,
      visibility: visibility === 'students' || visibility === 'staff' ? visibility : 'all',
      createdBy: creatorId,
    });
    const withCreator = await Announcement.findByPk(announcement.id, {
      include: [
        { model: Staff, as: 'creator', attributes: ['id', 'name', 'role'] },
        { model: Class, attributes: ['id', 'gradeLevel', 'section'], required: false },
      ],
    });
    const j = withCreator.toJSON ? withCreator.toJSON() : withCreator.get();
    if (j.Class) j.classId = j.Class;
    if (j.creator) j.createdBy = j.creator;
    delete j.creator;
    if (j.id && !j._id) j._id = j.id;
    j.subject = j.subject ?? null;
    res.status(201).json(j);
  } catch (error) {
    console.error('createAnnouncement error:', error);
    res.status(500).json({ message: error.message || 'Failed to create announcement' });
  }
};

export const updateAnnouncement = async (req, res) => {
  try {
    const announcement = await Announcement.findByPk(req.params.id);
    if (!announcement) return res.status(404).json({ message: 'Announcement not found' });
    const { title, body, visibility } = req.body;
    await announcement.update({
      title: title ?? announcement.title,
      body: body ?? announcement.body,
      visibility: visibility ?? announcement.visibility,
    });
    const updated = await announcement.reload();
    res.json(updated.toJSON ? updated.toJSON() : updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteAnnouncement = async (req, res) => {
  try {
    const announcement = await Announcement.findByPk(req.params.id);
    if (!announcement) return res.status(404).json({ message: 'Announcement not found' });
    await announcement.destroy();
    res.json({ message: 'Announcement removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
