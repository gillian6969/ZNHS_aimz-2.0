import { Op } from 'sequelize';
import { Event, Staff } from '../models/index.js';

export const getAllEvents = async (req, res) => {
  try {
    const { visibility, upcoming } = req.query;
    const where = {};
    // Admin sees all events; others filter by visibility
    if (visibility) {
      where.visibility = visibility;
    } else if (req.user.role !== 'admin') {
      if (req.user.role === 'student') where.visibility = { [Op.in]: ['students', 'all'] };
      else if (req.user.role === 'teacher') where.visibility = { [Op.in]: ['staff', 'all'] };
    }
    if (upcoming === 'true') where.date = { [Op.gte]: new Date() };
    const events = await Event.findAll({
      where,
      include: [{ model: Staff, as: 'creator', attributes: ['id', 'name', 'role'] }],
      order: [['date', 'ASC']],
    });
    const list = events.map((e) => {
      const j = e.toJSON ? e.toJSON() : e.get();
      if (j.creator) j.createdBy = j.creator;
      delete j.creator;
      return j;
    });
    res.json(list);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getEventById = async (req, res) => {
  try {
    const event = await Event.findByPk(req.params.id, {
      include: [{ model: Staff, as: 'creator', attributes: ['id', 'name', 'role'] }],
    });
    if (!event) return res.status(404).json({ message: 'Event not found' });
    const j = event.toJSON ? event.toJSON() : event.get();
    if (j.creator) j.createdBy = j.creator;
    delete j.creator;
    res.json(j);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createEvent = async (req, res) => {
  try {
    const { title, description, date, visibility } = req.body;
    if (!title || !description || !date) return res.status(400).json({ message: 'Please provide all required fields' });
    const event = await Event.create({
      title, description, date, visibility: visibility || 'all', createdBy: req.user.id,
    });
    res.status(201).json(event.toJSON ? event.toJSON() : event);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateEvent = async (req, res) => {
  try {
    const event = await Event.findByPk(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    const { title, description, date, visibility } = req.body;
    await event.update({
      title: title ?? event.title,
      description: description ?? event.description,
      date: date ?? event.date,
      visibility: visibility ?? event.visibility,
    });
    const updated = await event.reload();
    res.json(updated.toJSON ? updated.toJSON() : updated);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findByPk(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    await event.destroy();
    res.json({ message: 'Event removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
