import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { Staff } from '../models/index.js';

export const getAllStaff = async (req, res) => {
  try {
    const staff = await Staff.findAll({
      attributes: { exclude: ['passwordHash'] },
      order: [['name', 'ASC']],
    });
    res.json(staff);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStaffById = async (req, res) => {
  try {
    const staff = await Staff.findByPk(req.params.id, { attributes: { exclude: ['passwordHash'] } });
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    res.json(staff.toJSON ? staff.toJSON() : staff);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createStaff = async (req, res) => {
  try {
    const { name, email, idNumber, password, role, subjects, contact } = req.body;
    const staffExists = await Staff.findOne({ where: { [Op.or]: [{ email }, { idNumber }] } });
    if (staffExists) return res.status(400).json({ message: 'Staff already exists' });
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const subjectsArray = Array.isArray(subjects) ? subjects : (subjects ? [subjects] : ['Administration']);
    const staff = await Staff.create({
      name, email, idNumber, passwordHash, role, subjects: subjectsArray, contact,
    });
    res.status(201).json(staff.toJSON ? staff.toJSON() : staff);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateStaff = async (req, res) => {
  try {
    const staff = await Staff.findByPk(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    const { name, email, role, subjects, contact } = req.body;
    await staff.update({
      name: name ?? staff.name, email: email ?? staff.email, role: role ?? staff.role,
      subjects: subjects ? (Array.isArray(subjects) ? subjects : [subjects]) : staff.subjects,
      contact: contact !== undefined ? contact : staff.contact,
    });
    const updatedStaff = await staff.reload();
    res.json(updatedStaff.toJSON ? updatedStaff.toJSON() : updatedStaff);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteStaff = async (req, res) => {
  try {
    const staff = await Staff.findByPk(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    await staff.destroy();
    res.json({ message: 'Staff removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const changeStaffPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Please provide current password and new password' });
    if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    const staff = await Staff.findByPk(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    if (req.user.role !== 'admin' && String(req.user.id) !== String(staff.id)) {
      return res.status(403).json({ message: 'You can only change your own password' });
    }
    const isPasswordValid = await bcrypt.compare(currentPassword, staff.passwordHash);
    if (!isPasswordValid) return res.status(401).json({ message: 'Current password is incorrect' });
    const salt = await bcrypt.genSalt(10);
    await staff.update({ passwordHash: await bcrypt.hash(newPassword, salt) });
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const uploadStaffAvatar = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please upload an image' });
    const staffId = parseInt(req.params.id, 10);
    if (Number.isNaN(staffId)) return res.status(400).json({ message: 'Invalid user id' });
    const staff = await Staff.findByPk(staffId);
    if (!staff) return res.status(404).json({ message: 'Staff not found' });
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    await staff.update({ avatar: avatarUrl });
    const updated = await Staff.findByPk(staffId, { attributes: { exclude: ['passwordHash'] } });
    const userJson = updated.toJSON ? updated.toJSON() : updated.get({ plain: true });
    res.json({ avatar: avatarUrl, success: true, message: 'Avatar uploaded successfully', user: userJson });
  } catch (error) {
    console.error('Avatar upload error:', error);
    res.status(500).json({ message: error.message || 'Failed to upload avatar', success: false });
  }
};
