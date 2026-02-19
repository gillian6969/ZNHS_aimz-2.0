import { sequelize } from '../config/database.js';
import { DataTypes } from 'sequelize';

function withId(model) {
  model.prototype.toJSON = function () {
    const values = Object.assign({}, this.get());
    values._id = values.id;
    return values;
  };
  return model;
}

const Staff = sequelize.define('Staff', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(255), allowNull: false },
  email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  idNumber: { type: DataTypes.STRING(255), allowNull: false, field: 'id_number' },
  passwordHash: { type: DataTypes.STRING(255), allowNull: false, field: 'password_hash' },
  role: { type: DataTypes.ENUM('teacher', 'admin'), allowNull: false },
  subjects: { type: DataTypes.JSON },
  contact: { type: DataTypes.STRING(255) },
  avatar: { type: DataTypes.STRING(500) },
}, { tableName: 'staff', underscored: true });
withId(Staff);

const Class = sequelize.define('Class', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  gradeLevel: { type: DataTypes.STRING(20), allowNull: false, field: 'grade_level' },
  section: { type: DataTypes.STRING(30), allowNull: false },
  room: { type: DataTypes.STRING(50) },
  schoolYear: { type: DataTypes.STRING(20), allowNull: false, defaultValue: '2024-2025', field: 'school_year' },
  adviserId: { type: DataTypes.INTEGER, field: 'adviser_id' },
}, { tableName: 'classes', underscored: true });
withId(Class);

const Student = sequelize.define('Student', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(255), allowNull: false },
  email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  idNumber: { type: DataTypes.STRING(255), allowNull: false, field: 'id_number' },
  passwordHash: { type: DataTypes.STRING(255), allowNull: false, field: 'password_hash' },
  gradeLevel: { type: DataTypes.STRING(20), allowNull: false, field: 'grade_level' },
  section: { type: DataTypes.STRING(30), allowNull: false },
  classId: { type: DataTypes.INTEGER, field: 'class_id' },
  contact: { type: DataTypes.STRING(255) },
  address: { type: DataTypes.STRING(500) },
  avatar: { type: DataTypes.STRING(500) },
  role: { type: DataTypes.STRING(20), defaultValue: 'student' },
}, { tableName: 'students', underscored: true });
withId(Student);

const ClassTeacher = sequelize.define('ClassTeacher', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  classId: { type: DataTypes.INTEGER, allowNull: false, field: 'class_id' },
  staffId: { type: DataTypes.INTEGER, allowNull: false, field: 'staff_id' },
  subject: { type: DataTypes.STRING(100), allowNull: false },
}, { tableName: 'class_teachers', underscored: true, timestamps: false });

const StaffAssignedClass = sequelize.define('StaffAssignedClass', {
  staffId: { type: DataTypes.INTEGER, primaryKey: true, field: 'staff_id' },
  classId: { type: DataTypes.INTEGER, primaryKey: true, field: 'class_id' },
}, { tableName: 'staff_assigned_classes', underscored: true, timestamps: false });

const Grade = sequelize.define('Grade', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  studentId: { type: DataTypes.INTEGER, allowNull: false, field: 'student_id' },
  subject: { type: DataTypes.STRING(100), allowNull: false },
  q1: { type: DataTypes.DECIMAL(5, 2) },
  q2: { type: DataTypes.DECIMAL(5, 2) },
  q3: { type: DataTypes.DECIMAL(5, 2) },
  q4: { type: DataTypes.DECIMAL(5, 2) },
  final: { type: DataTypes.DECIMAL(5, 2) },
  schoolYear: { type: DataTypes.STRING(20), allowNull: false, field: 'school_year' },
  createdBy: { type: DataTypes.INTEGER, field: 'created_by' },
}, { tableName: 'grades', underscored: true });
withId(Grade);

const Attendance = sequelize.define('Attendance', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  studentId: { type: DataTypes.INTEGER, allowNull: false, field: 'student_id' },
  date: { type: DataTypes.DATE, allowNull: false },
  status: { type: DataTypes.ENUM('present', 'absent', 'late', 'excused'), allowNull: false },
  subject: { type: DataTypes.STRING(100) },
  remarks: { type: DataTypes.STRING(500) },
  markedBy: { type: DataTypes.INTEGER, field: 'marked_by' },
}, { tableName: 'attendances', underscored: true, timestamps: true, updatedAt: false });
withId(Attendance);

const Announcement = sequelize.define('Announcement', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  title: { type: DataTypes.STRING(255), allowNull: false },
  body: { type: DataTypes.TEXT, allowNull: false },
  date: { type: DataTypes.DATE },
  priority: { type: DataTypes.ENUM('normal', 'high', 'urgent'), defaultValue: 'normal' },
  classId: { type: DataTypes.INTEGER, field: 'class_id' },
  subject: { type: DataTypes.STRING(100), allowNull: true },
  visibility: { type: DataTypes.ENUM('students', 'staff', 'all'), defaultValue: 'all' },
  createdBy: { type: DataTypes.INTEGER, allowNull: false, field: 'created_by' },
}, { tableName: 'announcements', underscored: true });
withId(Announcement);

const Event = sequelize.define('Event', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  title: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  date: { type: DataTypes.DATE, allowNull: false },
  createdBy: { type: DataTypes.INTEGER, allowNull: false, field: 'created_by' },
  visibility: { type: DataTypes.ENUM('students', 'staff', 'all'), defaultValue: 'all' },
}, { tableName: 'events', underscored: true });
withId(Event);

const Material = sequelize.define('Material', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  title: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT },
  type: { type: DataTypes.ENUM('document', 'video', 'link', 'assignment'), allowNull: false },
  fileUrl: { type: DataTypes.STRING(500), allowNull: false, field: 'file_url' },
  fileName: { type: DataTypes.STRING(255), field: 'file_name' },
  fileSize: { type: DataTypes.INTEGER, field: 'file_size' },
  subject: { type: DataTypes.STRING(100), allowNull: false },
  classId: { type: DataTypes.INTEGER, allowNull: false, field: 'class_id' },
  uploadedBy: { type: DataTypes.INTEGER, allowNull: false, field: 'uploaded_by' },
  dueDate: { type: DataTypes.DATE, field: 'due_date' },
}, { tableName: 'materials', underscored: true, timestamps: true, updatedAt: false });
withId(Material);

const Submission = sequelize.define('Submission', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  materialId: { type: DataTypes.INTEGER, allowNull: false, field: 'material_id' },
  studentId: { type: DataTypes.INTEGER, allowNull: false, field: 'student_id' },
  fileUrl: { type: DataTypes.STRING(500), allowNull: false, field: 'file_url' },
  fileName: { type: DataTypes.STRING(255), allowNull: false, field: 'file_name' },
  fileSize: { type: DataTypes.INTEGER, field: 'file_size' },
  comments: { type: DataTypes.TEXT },
  status: { type: DataTypes.ENUM('submitted', 'graded', 'late'), defaultValue: 'submitted' },
  score: { type: DataTypes.DECIMAL(5, 2) },
  feedback: { type: DataTypes.TEXT },
  submittedAt: { type: DataTypes.DATE, field: 'submitted_at' },
  gradedAt: { type: DataTypes.DATE, field: 'graded_at' },
  gradedBy: { type: DataTypes.INTEGER, field: 'graded_by' },
}, { tableName: 'submissions', underscored: true, timestamps: false });
withId(Submission);

const PasswordReset = sequelize.define('PasswordReset', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  email: { type: DataTypes.STRING(255), allowNull: false },
  otpHash: { type: DataTypes.STRING(255), allowNull: false, field: 'otp_hash' },
  expiresAt: { type: DataTypes.DATE, allowNull: false, field: 'expires_at' },
}, { tableName: 'password_resets', underscored: true, timestamps: true, updatedAt: false });
withId(PasswordReset);

const StudentRegistry = sequelize.define('StudentRegistry', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  idNumber: { type: DataTypes.STRING(255), allowNull: false, unique: true, field: 'id_number' },
  name: { type: DataTypes.STRING(255), allowNull: true },
  yearLevel: { type: DataTypes.STRING(20), allowNull: true, field: 'year_level' },
  section: { type: DataTypes.STRING(30), allowNull: true },
}, { tableName: 'student_registry', underscored: true, timestamps: true });
withId(StudentRegistry);

const StaffRegistry = sequelize.define('StaffRegistry', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  idNumber: { type: DataTypes.STRING(255), allowNull: false, unique: true, field: 'id_number' },
  name: { type: DataTypes.STRING(255), allowNull: true },
}, { tableName: 'staff_registry', underscored: true, timestamps: true });
withId(StaffRegistry);

Class.belongsTo(Staff, { foreignKey: 'adviserId', as: 'adviser' });
Staff.hasMany(Class, { foreignKey: 'adviserId' });
Student.belongsTo(Class, { foreignKey: 'classId' });
Class.hasMany(Student, { foreignKey: 'classId' });
Class.hasMany(ClassTeacher, { foreignKey: 'classId' });
ClassTeacher.belongsTo(Class, { foreignKey: 'classId' });
Class.belongsToMany(Staff, { through: ClassTeacher, foreignKey: 'classId', otherKey: 'staffId', as: 'teacherList' });
Staff.belongsToMany(Class, { through: ClassTeacher, foreignKey: 'staffId', otherKey: 'classId' });
ClassTeacher.belongsTo(Class, { foreignKey: 'classId' });
ClassTeacher.belongsTo(Staff, { foreignKey: 'staffId', as: 'teacher' });
Staff.belongsToMany(Class, { through: StaffAssignedClass, foreignKey: 'staffId', otherKey: 'classId', as: 'assignedClasses' });
Class.belongsToMany(Staff, { through: StaffAssignedClass, foreignKey: 'classId', otherKey: 'staffId' });
Grade.belongsTo(Student, { foreignKey: 'studentId' });
Student.hasMany(Grade, { foreignKey: 'studentId' });
Grade.belongsTo(Staff, { foreignKey: 'createdBy', as: 'creator' });
Staff.hasMany(Grade, { foreignKey: 'createdBy' });
Attendance.belongsTo(Student, { foreignKey: 'studentId' });
Student.hasMany(Attendance, { foreignKey: 'studentId' });
Attendance.belongsTo(Staff, { foreignKey: 'markedBy', as: 'marker' });
Announcement.belongsTo(Class, { foreignKey: 'classId' });
Announcement.belongsTo(Staff, { foreignKey: 'createdBy', as: 'creator' });
Event.belongsTo(Staff, { foreignKey: 'createdBy', as: 'creator' });
Material.belongsTo(Class, { foreignKey: 'classId' });
Material.belongsTo(Staff, { foreignKey: 'uploadedBy', as: 'uploader' });
Submission.belongsTo(Material, { foreignKey: 'materialId' });
Submission.belongsTo(Student, { foreignKey: 'studentId' });
Submission.belongsTo(Staff, { foreignKey: 'gradedBy', as: 'grader' });

export {
  sequelize,
  Staff,
  Class,
  Student,
  ClassTeacher,
  StaffAssignedClass,
  Grade,
  Attendance,
  Announcement,
  Event,
  Material,
  Submission,
  PasswordReset,
  StudentRegistry,
  StaffRegistry,
};
