import { Op } from 'sequelize';
import { StaffRegistry, Staff } from '../models/index.js';

/** Detect delimiter from first line: tab, semicolon, or comma */
function detectDelimiter(line) {
  if (line.includes('\t')) return '\t';
  if (line.includes(';')) return ';';
  return ',';
}

/** Parse one CSV line into fields, handling quoted values */
function parseCsvLine(line, delimiter) {
  const re = delimiter === ',' ? /("([^"]*)"|[^,]*)/g : delimiter === ';' ? /("([^"]*)"|[^;]*)/g : /("([^"]*)"|[^\t]*)/g;
  const parts = line.match(re) || [];
  return parts.map((p) => (p || '').replace(/^"|"$/g, '').trim());
}

function parseStaffCsv(text) {
  const raw = (text || '').replace(/^\uFEFF/, '').trim();
  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const delimiter = detectDelimiter(lines[0]);
  const headerCells = parseCsvLine(lines[0].trim(), delimiter);
  const header = headerCells.map((h) => h.toLowerCase().replace(/\s+/g, '_').replace(/^["']|["']$/g, ''));
  const col = (row, names) => {
    for (const name of names) {
      const i = header.findIndex((h) => h === name || h === name.replace(/_/g, ''));
      if (i >= 0 && row[i] !== undefined) {
        const v = (row[i] || '').trim().replace(/^["']|["']$/g, '');
        if (v) return v;
      }
    }
    return '';
  };
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const row = parseCsvLine(lines[i].trim(), delimiter);
    const id_number = col(row, ['id_number', 'idnumber', 'id']) || (row[0] || '').trim();
    if (!id_number) continue;
    const nameVal = col(row, ['name']);
    rows.push({ id_number, name: nameVal || null });
  }
  return rows;
}

export const getNotRegistered = async (req, res) => {
  try {
    const { sortBy = 'idNumber', sortOrder = 'asc', search } = req.query;
    const registeredIds = (await Staff.findAll({ attributes: ['idNumber'], raw: true })).map((s) => s.idNumber);
    const where = registeredIds.length > 0 ? { idNumber: { [Op.notIn]: registeredIds } } : {};
    if (search) {
      where[Op.or] = [
        { idNumber: { [Op.like]: `%${search}%` } },
        { name: { [Op.like]: `%${search}%` } },
      ];
    }
    const order = [[sortBy === 'id_number' ? 'idNumber' : sortBy, sortOrder === 'desc' ? 'DESC' : 'ASC']];
    const list = await StaffRegistry.findAll({ where, order, raw: true });
    res.json(list.map((r) => ({
      id: r.id,
      idNumber: r.idNumber ?? r.id_number,
      name: r.name ?? '',
      _id: r.id,
    })));
  } catch (error) {
    console.error('staff-registry getNotRegistered:', error.message);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

export const getRegistered = async (req, res) => {
  try {
    const { sortBy = 'name', sortOrder = 'asc', search } = req.query;
    const where = {};
    if (search) {
      where[Op.or] = [
        { idNumber: { [Op.like]: `%${search}%` } },
        { name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
      ];
    }
    const order = [[sortBy === 'id_number' ? 'idNumber' : sortBy, sortOrder === 'desc' ? 'DESC' : 'ASC']];
    const list = await Staff.findAll({
      attributes: ['id', 'idNumber', 'name', 'email', 'role', 'createdAt'],
      where,
      order,
    });
    res.json(list.map((s) => (s.toJSON ? s.toJSON() : { ...s.get(), _id: s.id })));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const lookup = async (req, res) => {
  try {
    const idNumber = (req.params.idNumber || '').trim();
    if (!idNumber) return res.json({ found: false });
    const reg = await StaffRegistry.findOne({ where: { idNumber }, raw: true });
    if (!reg) return res.json({ found: false });
    const existing = await Staff.findOne({ where: { idNumber }, attributes: ['id'] });
    if (existing) return res.json({ found: false, alreadyRegistered: true });
    res.json({ found: true, name: reg.name || '' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const addOne = async (req, res) => {
  try {
    const { id_number, name } = req.body;
    if (!id_number || !String(id_number).trim()) return res.status(400).json({ message: 'ID number is required' });
    const idNumber = String(id_number).trim();
    const existing = await StaffRegistry.findOne({ where: { idNumber } });
    if (existing) return res.status(400).json({ message: 'ID number already in registry' });
    const staff = await Staff.findOne({ where: { idNumber } });
    if (staff) return res.status(400).json({ message: 'This ID is already registered' });
    const row = await StaffRegistry.create({
      idNumber,
      name: name ? String(name).trim() : null,
    });
    res.status(201).json(row.toJSON ? row.toJSON() : { ...row.get(), _id: row.id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const removeOne = async (req, res) => {
  try {
    const row = await StaffRegistry.findByPk(req.params.id);
    if (!row) return res.status(404).json({ message: 'Not found' });
    await row.destroy();
    res.json({ message: 'Removed from registry' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const importCsv = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) return res.status(400).json({ message: 'CSV file is required' });
    const text = req.file.buffer.toString('utf8');
    const rows = parseStaffCsv(text);
    if (!rows.length) return res.status(400).json({ message: 'No valid rows in CSV. Use header: id_number,name' });
    const registeredIds = (await Staff.findAll({ attributes: ['idNumber'], raw: true })).map((s) => s.idNumber);
    const inserted = [];
    const skipped = [];
    for (const r of rows) {
      if (registeredIds.includes(r.id_number)) {
        skipped.push(r.id_number);
        continue;
      }
      const [row] = await StaffRegistry.findOrCreate({
        where: { idNumber: r.id_number },
        defaults: { name: r.name || null },
      });
      if (row.isNewRecord) inserted.push(row.idNumber);
    }
    res.json({ message: 'Import done', imported: inserted.length, skipped: skipped.length, totalRows: rows.length });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
