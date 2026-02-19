import { Op } from 'sequelize';
import { StudentRegistry, Student } from '../models/index.js';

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

function parseStudentCsv(text) {
  const raw = (text || '').replace(/^\uFEFF/, '').trim();
  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const delimiter = detectDelimiter(lines[0]);
  const headerLine = lines[0].trim();
  const headerCells = parseCsvLine(headerLine, delimiter);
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
    rows.push({
      id_number,
      name: col(row, ['name']) || null,
      year_level: col(row, ['year_level', 'yearlevel', 'grade_level']) || null,
      section: col(row, ['section']) || null,
    });
  }
  return rows;
}

export const getNotRegistered = async (req, res) => {
  try {
    const { sortBy = 'year_level', sortOrder = 'asc', yearLevel, section, search } = req.query;
    const registeredIds = (await Student.findAll({ attributes: ['idNumber'], raw: true })).map((s) => s.idNumber);
    const where = registeredIds.length > 0 ? { idNumber: { [Op.notIn]: registeredIds } } : {};
    if (yearLevel) where.yearLevel = yearLevel;
    if (section) where.section = section;
    if (search) {
      where[Op.or] = [
        { idNumber: { [Op.like]: `%${search}%` } },
        { name: { [Op.like]: `%${search}%` } },
      ];
    }
    const orderField = sortBy === 'year_level' ? 'yearLevel' : sortBy === 'id_number' ? 'idNumber' : sortBy;
    const order = [[orderField, sortOrder === 'desc' ? 'DESC' : 'ASC']];
    const list = await StudentRegistry.findAll({ where, order, raw: true });
    res.json(list.map((r) => ({
      id: r.id,
      idNumber: r.idNumber ?? r.id_number,
      name: r.name,
      yearLevel: r.yearLevel ?? r.year_level,
      section: r.section,
      _id: r.id,
    })));
  } catch (error) {
    console.error('student-registry getNotRegistered:', error.message);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

export const getRegistered = async (req, res) => {
  try {
    const { sortBy = 'gradeLevel', sortOrder = 'asc', yearLevel, section, search } = req.query;
    const where = {};
    if (yearLevel) where.gradeLevel = yearLevel;
    if (section) where.section = section;
    if (search) {
      where[Op.or] = [
        { idNumber: { [Op.like]: `%${search}%` } },
        { name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
      ];
    }
    const orderField = sortBy === 'gradeLevel' ? 'gradeLevel' : sortBy === 'id_number' ? 'idNumber' : sortBy;
    const order = [[orderField, sortOrder === 'desc' ? 'DESC' : 'ASC']];
    const list = await Student.findAll({
      attributes: ['id', 'idNumber', 'name', 'email', 'gradeLevel', 'section', 'createdAt'],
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
    const reg = await StudentRegistry.findOne({ where: { idNumber }, raw: true });
    if (!reg) return res.json({ found: false });
    const existing = await Student.findOne({ where: { idNumber }, attributes: ['id'] });
    if (existing) return res.json({ found: false, alreadyRegistered: true });
    res.json({
      found: true,
      name: reg.name || '',
      year_level: reg.yearLevel || '',
      section: reg.section || '',
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const addOne = async (req, res) => {
  try {
    const { id_number, name, year_level, section } = req.body;
    if (!id_number || !String(id_number).trim()) return res.status(400).json({ message: 'ID number is required' });
    const idNumber = String(id_number).trim();
    const existing = await StudentRegistry.findOne({ where: { idNumber } });
    if (existing) return res.status(400).json({ message: 'ID number already in registry' });
    const student = await Student.findOne({ where: { idNumber } });
    if (student) return res.status(400).json({ message: 'This ID is already registered' });
    const row = await StudentRegistry.create({
      idNumber,
      name: name ? String(name).trim() : null,
      yearLevel: year_level ? String(year_level).trim() : null,
      section: section ? String(section).trim() : null,
    });
    res.status(201).json(row.toJSON ? row.toJSON() : { ...row.get(), _id: row.id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const removeOne = async (req, res) => {
  try {
    const row = await StudentRegistry.findByPk(req.params.id);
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
    const rows = parseStudentCsv(text);
    if (!rows.length) return res.status(400).json({ message: 'No valid rows in CSV. Use header: id_number,name,year_level,section' });
    const registeredIds = (await Student.findAll({ attributes: ['idNumber'], raw: true })).map((s) => s.idNumber);
    const inserted = [];
    const skipped = [];
    for (const r of rows) {
      if (registeredIds.includes(r.id_number)) {
        skipped.push(r.id_number);
        continue;
      }
      const [row] = await StudentRegistry.findOrCreate({
        where: { idNumber: r.id_number },
        defaults: { name: r.name || null, yearLevel: r.year_level || null, section: r.section || null },
      });
      if (row.isNewRecord) inserted.push(row.idNumber);
    }
    res.json({ message: 'Import done', imported: inserted.length, skipped: skipped.length, totalRows: rows.length });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
