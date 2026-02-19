'use client';

import ConfirmModal from '@/components/ConfirmModal';
import Icon from '@/components/Icon';
import Loading from '@/components/Loading';
import Modal from '@/components/Modal';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Toast from '@/components/Toast';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import { classAPI, staffAPI } from '@/utils/api';
import { GRADE_LEVELS, SECTIONS_BY_GRADE } from '@/utils/constants';
import { normalizeSubjects } from '@/utils/normalize';
import { useEffect, useState } from 'react';

const adminMenu = [
  { label: 'Dashboard', href: '/admin/dashboard', iconName: 'dashboard' },
  { label: 'Students', href: '/admin/students', iconName: 'users' },
  { label: 'Faculty', href: '/admin/staff', iconName: 'teacher' },
  { label: 'Classes', href: '/admin/classes', iconName: 'class' },
  { label: 'Events', href: '/admin/events', iconName: 'event' },
  { label: 'Grades', href: '/admin/grades', iconName: 'grades' },
  { label: 'Attendance', href: '/admin/attendance', iconName: 'calendar' },
  { label: 'Profile', href: '/admin/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function AdminClasses() {
  const [classes, setClasses] = useState([]);
  const [filteredClasses, setFilteredClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);
  const [filters, setFilters] = useState({
    grade: '',
    section: '',
    search: '',
  });
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [formData, setFormData] = useState({
    gradeLevel: 'Grade 7',
    section: '',
    teachers: [],
    adviser: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    applyFiltersAndSort();
  }, [filters, classes]);
  useEffect(() => { setPage(1); }, [filteredClasses.length]);

  const fetchData = async () => {
    try {
      const [classesRes, teachersRes] = await Promise.all([
        classAPI.getAll(),
        staffAPI.getAll(),
      ]);

      setClasses(classesRes.data);
      setFilteredClasses(classesRes.data);
      setTeachers(teachersRes.data.filter(s => s.role === 'teacher'));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFiltersAndSort = () => {
    let filtered = [...classes];

    // Apply filters
    if (filters.grade) {
      filtered = filtered.filter(c => c.gradeLevel === filters.grade);
    }

    if (filters.section) {
      filtered = filtered.filter(c => c.section === filters.section);
    }

    if (filters.search) {
      const q = filters.search.toLowerCase();
      filtered = filtered.filter(c =>
        c.className?.toLowerCase().includes(q) ||
        c.section?.toLowerCase().includes(q) ||
        c.adviser?.name?.toLowerCase().includes(q)
      );
    }

    // Default sort by class name A–Z
    filtered.sort((a, b) => ((a.className || '').toLowerCase()).localeCompare((b.className || '').toLowerCase()));

    setFilteredClasses(filtered);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleTeacherSubjectSelect = (teacherId, subject) => {
    if (!subject) {
      // If no subject selected, remove the teacher
      handleRemoveTeacher(teacherId);
      return;
    }

    // Normalize teacherId to string for comparison
    const normalizedTeacherId = typeof teacherId === 'object' ? teacherId._id || teacherId.toString() : teacherId;
    
    // Check if teacher already assigned (compare as strings)
    const existingIndex = formData.teachers.findIndex(t => {
      const tId = typeof t.teacherId === 'object' ? t.teacherId._id || t.teacherId.toString() : t.teacherId;
      return String(tId) === String(normalizedTeacherId);
    });
    
    if (existingIndex >= 0) {
      // Update subject for existing teacher
      const updated = [...formData.teachers];
      updated[existingIndex] = { teacherId: normalizedTeacherId, subject };
      setFormData({ ...formData, teachers: updated });
    } else {
      // Add new teacher with subject
      setFormData({
        ...formData,
        teachers: [...formData.teachers, { teacherId: normalizedTeacherId, subject }],
      });
    }
  };

  const handleRemoveTeacher = (teacherId) => {
    // Normalize teacherId to string for comparison
    const normalizedTeacherId = typeof teacherId === 'object' ? teacherId._id || teacherId.toString() : teacherId;
    
    setFormData({
      ...formData,
      teachers: formData.teachers.filter(t => {
        const tId = typeof t.teacherId === 'object' ? t.teacherId._id || t.teacherId.toString() : t.teacherId;
        return String(tId) !== String(normalizedTeacherId);
      }),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (formData.teachers.length === 0) {
      setToast({ isOpen: true, message: 'Please assign at least one teacher to this class', type: 'error' });
      return;
    }

    try {
      const payload = {
        gradeLevel: formData.gradeLevel,
        section: formData.section,
        teachers: formData.teachers,
        adviser: formData.adviser || null,
      };

      if (selectedClass) {
        await classAPI.update(selectedClass._id, payload);
        setToast({ isOpen: true, message: 'Class updated successfully! ✓', type: 'success' });
        setIsEditModalOpen(false);
      }
      resetForm();
      fetchData();
    } catch (error) {
      setToast({ isOpen: true, message: error.response?.data?.message || 'Failed to update class', type: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!selectedClass) return;
    
    try {
      await classAPI.delete(selectedClass._id);
      setToast({ isOpen: true, message: 'Class deleted successfully! ✓', type: 'success' });
      fetchData();
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to delete class', type: 'error' });
    }
  };

  const viewClassDetails = (cls) => {
    setSelectedClass(cls);
    setIsViewModalOpen(true);
  };

  const openEditModal = (cls) => {
    setSelectedClass(cls);
    // Normalize teachers array - ensure teacherId is always a string, not an object
    const normalizedTeachers = (cls.teachers || []).map(t => ({
      teacherId: typeof t.teacherId === 'object' ? t.teacherId._id || t.teacherId.toString() : t.teacherId,
      subject: t.subject || '',
    }));
    
    const adviserValue = cls.adviser ? (typeof cls.adviser === 'object' ? cls.adviser._id : cls.adviser) : '';
    
    setFormData({
      gradeLevel: cls.gradeLevel || 'Grade 7',
      section: cls.section || '',
      teachers: normalizedTeachers,
      adviser: adviserValue,
    });
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (cls) => {
    setSelectedClass(cls);
    setIsDeleteModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      gradeLevel: 'Grade 7',
      section: '',
      teachers: [],
      adviser: '',
    });
    setSelectedClass(null);
  };

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value,
    });
  };

  const clearFilters = () => {
    setFilters({ grade: '', section: '', search: '' });
  };

  // Section options: when grade selected use that grade's sections, else all sections
  const sectionOptions = filters.grade
    ? (SECTIONS_BY_GRADE[filters.grade] || [])
    : [...new Set(Object.values(SECTIONS_BY_GRADE).flat())];

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <ModernSidebar menuItems={adminMenu} pageTitle="Manage Classes">
        {loading ? (
          <Loading />
        ) : (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50/60">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <input
                      type="text"
                      name="search"
                      value={filters.search}
                      onChange={handleFilterChange}
                      className="input-field py-2 text-sm"
                      placeholder="Search class, section, or adviser..."
                    />
                  </div>
                  <div className="w-36">
                    <select name="grade" value={filters.grade} onChange={(e) => { handleFilterChange(e); setFilters((f) => ({ ...f, section: '' })); }} className="input-field py-2 text-sm">
                      <option value="">Grade</option>
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-36">
                    <select name="section" value={filters.section} onChange={handleFilterChange} className="input-field py-2 text-sm" disabled={!filters.grade && sectionOptions.length === 0}>
                      <option value="">Section</option>
                      {sectionOptions.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <button type="button" onClick={clearFilters} className="btn-outline py-2 px-3 text-sm">
                    Clear
                  </button>
                  <div className="w-20">
                    <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="input-field py-2 text-sm">
                      {ROWS_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80">
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Class</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Grade</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Section</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Adviser</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Students</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Teachers</th>
                      <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredClasses.length > 0 ? (
                      filteredClasses.slice((page - 1) * pageSize, page * pageSize).map((cls) => (
                        <tr key={cls._id} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3 px-4 font-medium text-gray-900">{cls.className}</td>
                          <td className="py-3 px-4"><span className="badge-info">{cls.gradeLevel}</span></td>
                          <td className="py-3 px-4 text-gray-700">{cls.section || '—'}</td>
                          <td className="py-3 px-4 text-gray-700">{cls.adviser?.name || '—'}</td>
                          <td className="py-3 px-4 text-gray-600">{cls.students?.length ?? 0}</td>
                          <td className="py-3 px-4 text-gray-600">{cls.teachers?.length ?? 0}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex gap-1 justify-end">
                              <button onClick={() => viewClassDetails(cls)} className="p-2 hover:bg-blue-50 rounded-lg transition-colors" title="View"><Icon name="view" className="w-4 h-4 text-blue-600" /></button>
                              <button onClick={() => openEditModal(cls)} className="p-2 hover:bg-green-50 rounded-lg transition-colors" title="Edit"><Icon name="edit" className="w-4 h-4 text-green-600" /></button>
                              <button onClick={() => openDeleteModal(cls)} className="p-2 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Icon name="delete" className="w-4 h-4 text-red-600" /></button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="text-center py-12 text-gray-500">No classes found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination totalItems={filteredClasses.length} pageSize={pageSize} currentPage={page} onPageChange={setPage} onPageSizeChange={setPageSize} showRowsPerPage={false} />
            </div>
          </>
        )}

        {/* Edit Class Modal */}
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            resetForm();
          }}
          title="Edit Class"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="input-label">Grade Level *</label>
                <select
                  name="gradeLevel"
                  value={formData.gradeLevel}
                  onChange={handleChange}
                  className="input-field"
                  required
                >
                  {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'].map(grade => (
                    <option key={grade} value={grade}>{grade}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="input-label">Section *</label>
                <select
                  name="section"
                  value={formData.section}
                  onChange={handleChange}
                  className="input-field"
                  required
                >
                  <option value="">Select Section</option>
                  {(SECTIONS_BY_GRADE[formData.gradeLevel] || []).map(section => (
                    <option key={section} value={section}>{section}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="input-label">Class Adviser</label>
              <select
                name="adviser"
                value={formData.adviser}
                onChange={handleChange}
                className="input-field"
              >
                <option value="">-- No Adviser --</option>
                {teachers.map((teacher) => (
                  <option key={teacher._id} value={teacher._id}>
                    {teacher.name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-600 mt-1">The adviser must also be assigned as a subject teacher above</p>
            </div>

            <div>
              <label className="input-label">Assign Teachers & Subjects *</label>
              <div className="border-2 border-gray-300 rounded-xl p-4 max-h-96 overflow-y-auto space-y-3 bg-gray-50">
                {teachers.length > 0 ? (
                  teachers.map((teacher) => {
                    // Normalize comparison - ensure we compare string IDs
                    const assigned = formData.teachers.find(t => {
                      const tId = typeof t.teacherId === 'object' ? t.teacherId._id || t.teacherId.toString() : t.teacherId;
                      return String(tId) === String(teacher._id);
                    });
                    return (
                      <div key={teacher._id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-200">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex-1">
                            <p className="text-base font-semibold text-gray-900">{teacher.name}</p>
                            <p className="text-sm text-gray-500">ID: {teacher.idNumber}</p>
                          </div>
                          {assigned && (
                            <button
                              type="button"
                              onClick={() => handleRemoveTeacher(teacher._id)}
                              className="text-red-600 hover:bg-red-50 p-1 rounded transition-colors"
                              title="Remove teacher"
                            >
                              <Icon name="close" className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-700 mb-2 block">
                            Select subject for this class:
                          </label>
                          <select
                            value={assigned?.subject || ''}
                            onChange={(e) => handleTeacherSubjectSelect(teacher._id, e.target.value)}
                            className="input-field"
                          >
                            <option value="">-- Select Subject --</option>
                            {normalizeSubjects(teacher.subjects).map(subj => (
                              <option key={subj} value={subj}>{subj}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-base text-gray-500 text-center py-8">No teachers available</p>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-2 font-medium">
                Assigned: {formData.teachers.length} teacher(s)
              </p>
            </div>

            <div className="bg-blue-50 p-3 rounded-lg">
              <p className="text-xs text-blue-800">
                <strong>Class Name Preview:</strong> {formData.gradeLevel} - {formData.section || '[Section]'}
              </p>
            </div>

            <div className="flex gap-3 pt-3">
              <button type="submit" className="btn-primary flex-1">
                Update Class
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditModalOpen(false);
                  resetForm();
                }}
                className="btn-outline flex-1"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>

        {/* View Class Details Modal */}
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title="Class Details"
        >
          {selectedClass && (
            <div className="space-y-4">
              <div className="pb-4 border-b">
                <h3 className="text-lg font-bold">{selectedClass.className}</h3>
              </div>

              <div>
                <h4 className="font-semibold text-sm mb-2">Assigned Teachers</h4>
                {selectedClass.teachers && selectedClass.teachers.length > 0 ? (
                  <div className="space-y-2">
                    {selectedClass.teachers.map((teacher, index) => (
                      <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                        <Icon name="teacher" className="w-4 h-4 text-gray-600" />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{teacher.teacherId?.name || 'Unknown'}</p>
                          <p className="text-xs text-gray-600">{teacher.subject}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No teachers assigned</p>
                )}
              </div>

              <div>
                <h4 className="font-semibold text-sm mb-2">Students</h4>
                <p className="text-sm text-gray-600">{selectedClass.students?.length || 0} students enrolled</p>
              </div>

              <button
                onClick={() => setIsViewModalOpen(false)}
                className="btn-outline w-full mt-4"
              >
                Close
              </button>
            </div>
          )}
        </Modal>

        {/* Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleDelete}
          title="Delete Class"
          message={`Are you sure you want to delete "${selectedClass?.className}"? This action cannot be undone.`}
          type="danger"
        />

        {/* Toast Notification */}
        <Toast
          isOpen={toast.isOpen}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ ...toast, isOpen: false })}
        />
      </ModernSidebar>
    </ProtectedRoute>
  );
}
