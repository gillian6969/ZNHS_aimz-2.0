'use client';

import { useEffect, useMemo, useState } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Modal from '@/components/Modal';
import ConfirmModal from '@/components/ConfirmModal';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import { announcementAPI, classAPI } from '@/utils/api';
import Loading from '@/components/Loading';
import { useAuth } from '@/context/AuthContext';
import { GRADE_LEVELS, SECTIONS_BY_GRADE } from '@/utils/constants';

const staffMenu = [
  { label: 'Dashboard', href: '/staff/dashboard', iconName: 'dashboard' },
  { label: 'Gradebook', href: '/staff/gradebook', iconName: 'grades' },
  { label: 'Attendance', href: '/staff/attendance', iconName: 'calendar' },
  { label: 'Materials', href: '/staff/materials', iconName: 'book' },
  { label: 'Announcements', href: '/staff/announcements', iconName: 'announcement' },
  { label: 'Profile', href: '/staff/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function StaffAnnouncements() {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [classes, setClasses] = useState([]);
  const [classDetail, setClassDetail] = useState(null);
  const [selectedGradeLevel, setSelectedGradeLevel] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [formData, setFormData] = useState({
    title: '',
    body: '',
    priority: 'normal',
    formGradeLevel: '',
    formSection: '',
    formSubject: '',
  });

  // Derived: selected class id from grade level + section
  const selectedClass = useMemo(() => {
    if (!selectedGradeLevel || !selectedSection || !classes.length) return null;
    const found = classes.find(c => c.gradeLevel === selectedGradeLevel && c.section === selectedSection);
    return found ? (found._id ?? found.id) : null;
  }, [selectedGradeLevel, selectedSection, classes]);

  useEffect(() => {
    if (user) {
      fetchClasses();
    }
  }, [user]);

  useEffect(() => {
    if (selectedClass) {
      fetchClassDetail();
      fetchAnnouncements();
    } else {
      setAnnouncements([]);
      setClassDetail(null);
      setSelectedSubject('');
    }
  }, [selectedClass]);

  const fetchClassDetail = async () => {
    if (!selectedClass) return;
    try {
      const res = await classAPI.getById(selectedClass);
      const data = res?.data ?? res;
      setClassDetail(data);
    } catch (error) {
      console.error('Error fetching class detail:', error);
      setClassDetail(null);
    }
  };

  const fetchClasses = async () => {
    if (!user) return;
    try {
      const res = await classAPI.getAll();
      const data = Array.isArray(res?.data) ? res.data : (res?.data?.data ?? []);
      const currentUserId = String(user?._id ?? user?.id ?? '');
      // Filter classes where this teacher is assigned (match by id or _id)
      const teacherClasses = data.filter(cls => {
        const teachers = cls.teachers || [];
        return teachers.some(t => {
          const tid = t.teacherId?._id ?? t.teacherId?.id ?? t.teacherId;
          return tid != null && String(tid) === currentUserId;
        });
      });
      const normalized = teacherClasses.map(c => ({ ...c, _id: c._id ?? c.id, id: c.id ?? c._id }));
      setClasses(normalized);
      // Auto-select first class if none selected
      if (normalized.length > 0 && !selectedGradeLevel) {
        const first = normalized[0];
        setSelectedGradeLevel(first.gradeLevel || '');
        setSelectedSection(first.section || '');
      }
    } catch (error) {
      console.error('Error fetching classes:', error);
      setClasses([]);
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const params = selectedClass ? { classId: selectedClass } : {};
      const res = await announcementAPI.getAll(params);
      const data = Array.isArray(res?.data) ? res.data : (res?.data?.data ?? []);
      setAnnouncements(data.map((a) => ({
        ...a,
        _id: a._id ?? a.id,
        subject: (a.subject && String(a.subject).trim()) ? String(a.subject).trim() : null,
      })));
    } catch (error) {
      console.error('Error fetching announcements:', error);
      setAnnouncements([]);
      setToast({ isOpen: true, message: error.response?.data?.message || 'Failed to load announcements', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const classId = formClass ? (formClass._id ?? formClass.id) : null;
    const subject = formData.formSubject && formData.formSubject !== 'all' ? formData.formSubject.trim() : null;
    try {
      const payload = {
        title: (formData.title || '').trim(),
        body: (formData.body || '').trim(),
        priority: formData.priority || 'normal',
        classId: classId || null,
        subject: subject || null,
      };
      await announcementAPI.create(payload);
      setToast({ isOpen: true, message: 'Announcement posted successfully! ✓', type: 'success' });
      setIsModalOpen(false);
      resetForm();
      fetchAnnouncements();
    } catch (error) {
      setToast({
        isOpen: true,
        message: error.response?.data?.message || 'Failed to post announcement',
        type: 'error',
      });
    }
  };

  const handleDelete = async () => {
    if (!selectedAnnouncement) return;
    
    try {
      await announcementAPI.delete(selectedAnnouncement._id);
      setToast({ isOpen: true, message: 'Announcement deleted successfully! ✓', type: 'success' });
      fetchAnnouncements();
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to delete announcement', type: 'error' });
    }
  };

  const openDeleteModal = (announcement) => {
    setSelectedAnnouncement(announcement);
    setIsDeleteModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      title: '',
      body: '',
      priority: 'normal',
      formGradeLevel: selectedGradeLevel || '',
      formSection: selectedSection || '',
      formSubject: selectedSubject || '',
    });
  };

  // Available grade levels (teacher's classes only)
  const availableGradeLevels = useMemo(() => {
    if (!classes.length || !user) return [];
    const set = new Set(classes.map(c => c.gradeLevel).filter(Boolean));
    return GRADE_LEVELS.filter(l => set.has(l));
  }, [classes, user]);

  // Available sections for selected grade level
  const availableSections = useMemo(() => {
    if (!selectedGradeLevel || !classes.length) return [];
    const set = new Set(
      classes.filter(c => c.gradeLevel === selectedGradeLevel).map(c => c.section).filter(Boolean)
    );
    const ordered = SECTIONS_BY_GRADE[selectedGradeLevel] || [];
    return ordered.filter(s => set.has(s));
  }, [selectedGradeLevel, classes]);

  // Available subjects for selected class (from classDetail)
  const availableSubjects = useMemo(() => {
    if (!classDetail || !user) return [];
    const teachers = classDetail?.teachers || [];
    const userId = String(user?._id ?? user?.id ?? '');
    const subjects = teachers
      .filter(t => {
        const tid = t.teacherId?._id ?? t.teacherId?.id ?? t.teacherId;
        return String(tid) === userId && t.subject;
      })
      .map(t => t.subject)
      .filter(Boolean);
    return [...new Set(subjects)].sort();
  }, [classDetail, user]);

  // Form (modal): sections for selected form grade level
  const availableFormSections = useMemo(() => {
    if (!formData.formGradeLevel || !classes.length) return [];
    const set = new Set(
      classes.filter(c => c.gradeLevel === formData.formGradeLevel).map(c => c.section).filter(Boolean)
    );
    const ordered = SECTIONS_BY_GRADE[formData.formGradeLevel] || [];
    return ordered.filter(s => set.has(s));
  }, [formData.formGradeLevel, classes]);

  // Form (modal): class matching form grade + section
  const formClass = useMemo(() => {
    if (!formData.formGradeLevel || !formData.formSection || !classes.length) return null;
    return classes.find(c => c.gradeLevel === formData.formGradeLevel && c.section === formData.formSection) || null;
  }, [formData.formGradeLevel, formData.formSection, classes]);

  // Form (modal): subjects for the selected form class
  const availableFormSubjects = useMemo(() => {
    if (!formClass || !user) return [];
    const teachers = formClass?.teachers || [];
    const userId = String(user?._id ?? user?.id ?? '');
    const subjects = teachers
      .filter(t => {
        const tid = t.teacherId?._id ?? t.teacherId?.id ?? t.teacherId;
        return String(tid) === userId && t.subject;
      })
      .map(t => t.subject)
      .filter(Boolean);
    return [...new Set(subjects)].sort();
  }, [formClass, user]);

  const filteredAnnouncements = useMemo(() => {
    let list = [...announcements];
    if (selectedSubject) {
      list = list.filter(a => a.subject && String(a.subject).trim() === String(selectedSubject).trim());
    }
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (a) =>
          (a.title && a.title.toLowerCase().includes(q)) ||
          (a.body && a.body.toLowerCase().includes(q))
      );
    }
    list.sort((a, b) => {
      if (sortBy === 'date') {
        const aDate = new Date(a.date || a.createdAt || 0).getTime();
        const bDate = new Date(b.date || b.createdAt || 0).getTime();
        return sortOrder === 'asc' ? aDate - bDate : bDate - aDate;
      }
      const aVal = (a.title || '').toLowerCase();
      const bVal = (b.title || '').toLowerCase();
      return sortOrder === 'asc' ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : (bVal < aVal ? -1 : bVal > aVal ? 1 : 0);
    });
    return list;
  }, [announcements, search, sortBy, sortOrder, selectedSubject]);

  const paginatedAnnouncements = useMemo(
    () => filteredAnnouncements.slice((page - 1) * pageSize, page * pageSize),
    [filteredAnnouncements, page, pageSize]
  );
  useEffect(() => { setPage(1); }, [search, sortBy, sortOrder]);
  useEffect(() => { setPage((p) => (filteredAnnouncements.length && (p - 1) * pageSize >= filteredAnnouncements.length ? 1 : p)); }, [filteredAnnouncements.length, pageSize]);

  const clearFilters = () => { setSearch(''); setPage(1); };

  return (
    <ProtectedRoute allowedRoles={['teacher', 'admin']}>
      <ModernSidebar menuItems={staffMenu} pageTitle="Announcements">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[10rem]">
              <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">Grade Level</label>
              <select
                value={selectedGradeLevel}
                onChange={(e) => {
                  setSelectedGradeLevel(e.target.value);
                  setSelectedSection('');
                  setSelectedSubject('');
                }}
                className="input-field py-2 text-sm w-full"
              >
                <option value="">Select Grade Level</option>
                {availableGradeLevels.map((grade) => (
                  <option key={grade} value={grade}>{grade}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[10rem]">
              <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">Section</label>
              <select
                value={selectedSection}
                onChange={(e) => {
                  setSelectedSection(e.target.value);
                  setSelectedSubject('');
                }}
                className="input-field py-2 text-sm w-full"
                disabled={!selectedGradeLevel}
              >
                <option value="">Select Section</option>
                {availableSections.map((section) => (
                  <option key={section} value={section}>{section}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[10rem]">
              <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">Subject</label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="input-field py-2 text-sm w-full"
                disabled={!selectedClass}
              >
                <option value="">All Subjects</option>
                {availableSubjects.map((subj) => (
                  <option key={subj} value={subj}>{subj}</option>
                ))}
              </select>
            </div>
            <div className="flex-shrink-0">
              <button
                type="button"
                onClick={() => {
                  setFormData(prev => ({
                    ...prev,
                    formGradeLevel: selectedGradeLevel || '',
                    formSection: selectedSection || '',
                    formSubject: selectedSubject || '',
                  }));
                  setIsModalOpen(true);
                }}
                className="btn-primary flex items-center gap-2"
              >
                <Icon name="add" className="w-4 h-4" />
                New Announcement
              </button>
            </div>
          </div>
          {classes.length === 0 && user && (
            <p className="text-sm text-amber-600 mt-2">No classes assigned to you yet. Contact admin.</p>
          )}
        </div>

        {loading ? (
          <Loading />
        ) : !selectedClass && classes.length > 0 ? (
          <div className="card text-center py-12">
            <Icon name="class" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">Select Grade Level and Section to view announcements.</p>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50/60">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="input-field py-2 text-sm"
                      placeholder="Search title or message..."
                    />
                  </div>
                  <div className="w-36">
                    <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="input-field py-2 text-sm">
                      <option value="date">Date</option>
                      <option value="title">Title</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                    className="btn-outline py-2 px-3 text-sm flex items-center gap-1"
                  >
                    <Icon name={sortOrder === 'asc' ? 'arrow-up' : 'arrow-down'} className="w-4 h-4" />
                    {sortOrder === 'asc' ? 'A→Z' : 'Z→A'}
                  </button>
                  <button type="button" onClick={clearFilters} className="btn-outline py-2 px-3 text-sm">Clear</button>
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
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Title</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Message</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Priority</th>
                      <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedAnnouncements.length > 0 ? (
                      paginatedAnnouncements.map((announcement) => (
                        <tr key={announcement._id} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3 px-4 font-medium text-gray-900">{announcement.title}</td>
                          <td className="py-3 px-4 text-sm text-gray-600">
                            {announcement.subject ? (
                              <span className="badge-info">{announcement.subject}</span>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-700 max-w-md truncate" title={announcement.body}>{announcement.body}</td>
                          <td className="py-3 px-4 text-sm text-gray-600">
                            {new Date(announcement.date || announcement.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4">
                            {announcement.priority && (
                              <span className={`badge ${
                                announcement.priority === 'urgent' ? 'badge-danger' :
                                announcement.priority === 'important' ? 'badge-warning' :
                                'badge-info'
                              }`}>
                                {announcement.priority}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => openDeleteModal(announcement)}
                              className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Icon name="delete" className="w-4 h-4 text-red-600" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="text-center py-12 text-gray-500">
                          {announcements.length === 0 ? 'No announcements yet.' : 'No announcements match your search.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination totalItems={filteredAnnouncements.length} pageSize={pageSize} currentPage={page} onPageChange={setPage} onPageSizeChange={setPageSize} showRowsPerPage={false} />
            </div>
          </>
        )}

        {/* Add Announcement Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            resetForm();
          }}
          title="New Announcement"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="input-label">Title *</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="input-label">Message *</label>
              <textarea
                name="body"
                value={formData.body}
                onChange={handleChange}
                className="input-field"
                rows="5"
                required
              />
            </div>

            <div>
              <label className="input-label">Grade Level</label>
              <select
                name="formGradeLevel"
                value={formData.formGradeLevel}
                onChange={(e) => {
                  setFormData(prev => ({
                    ...prev,
                    formGradeLevel: e.target.value,
                    formSection: '',
                    formSubject: '',
                  }));
                }}
                className="input-field"
              >
                <option value="">Select Grade Level</option>
                {availableGradeLevels.map((grade) => (
                  <option key={grade} value={grade}>{grade}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="input-label">Section</label>
              <select
                name="formSection"
                value={formData.formSection}
                onChange={(e) => {
                  setFormData(prev => ({
                    ...prev,
                    formSection: e.target.value,
                    formSubject: '',
                  }));
                }}
                className="input-field"
                disabled={!formData.formGradeLevel}
              >
                <option value="">Select Section</option>
                {availableFormSections.map((section) => (
                  <option key={section} value={section}>{section}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="input-label">Subject</label>
              <select
                name="formSubject"
                value={formData.formSubject}
                onChange={handleChange}
                className="input-field"
                disabled={!formClass}
              >
                <option value="">General / All</option>
                {availableFormSubjects.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
              {formClass && availableFormSubjects.length === 0 && (
                <p className="text-xs text-gray-500 mt-1">No subject assigned for this class.</p>
              )}
            </div>

            <div>
              <label className="input-label">Priority</label>
              <select
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                className="input-field"
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="flex gap-3 pt-3">
              <button type="submit" className="btn-primary flex-1">
                Post Announcement
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
                className="btn-outline flex-1"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>

        {/* Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleDelete}
          title="Delete Announcement"
          message={`Are you sure you want to delete "${selectedAnnouncement?.title}"?`}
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
