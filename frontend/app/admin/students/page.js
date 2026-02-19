'use client';

import { useEffect, useState, useRef } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Modal from '@/components/Modal';
import ConfirmModal from '@/components/ConfirmModal';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import { studentAPI, gradeAPI, attendanceAPI, studentRegistryAPI } from '@/utils/api';
import Loading from '@/components/Loading';
import { SECTIONS, GRADE_LEVELS, SECTIONS_BY_GRADE } from '@/utils/constants';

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

export default function AdminStudents() {
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentGrades, setStudentGrades] = useState([]);
  const [studentAttendance, setStudentAttendance] = useState([]);
  const [loadingStudentData, setLoadingStudentData] = useState(false);
  const [filters, setFilters] = useState({
    grade: '',
    section: '',
    search: '',
  });
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [regPage, setRegPage] = useState(1);
  const [regPageSize, setRegPageSize] = useState(25);
  const [idsPage, setIdsPage] = useState(1);
  const [idsPageSize, setIdsPageSize] = useState(25);

  // Main tab: 'registered' = students table, 'not-registered' = registry IDs not yet registered
  const [pageTab, setPageTab] = useState('registered');
  const [notRegistered, setNotRegistered] = useState([]);
  const [idsLoading, setIdsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [idsSortBy, setIdsSortBy] = useState('yearLevel');
  const [idsSortOrder, setIdsSortOrder] = useState('asc');
  const [filterYear, setFilterYear] = useState('');
  const [filterSection, setFilterSection] = useState('');
  const [idsSearch, setIdsSearch] = useState('');
  const [showAddIdModal, setShowAddIdModal] = useState(false);
  const [addIdForm, setAddIdForm] = useState({ id_number: '', name: '', year_level: '', section: '' });
  const [registryDeleteTarget, setRegistryDeleteTarget] = useState(null);
  const fileInputRef = useRef(null);

  const fetchNotRegistered = () => studentRegistryAPI.getNotRegistered({ sortBy: idsSortBy, sortOrder: idsSortOrder, yearLevel: filterYear || undefined, section: filterSection || undefined, search: idsSearch || undefined }).then((r) => setNotRegistered(r.data || []));

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    if (pageTab !== 'not-registered') return;
    let cancelled = false;
    setIdsLoading(true);
    fetchNotRegistered().finally(() => { if (!cancelled) setIdsLoading(false); });
    return () => { cancelled = true; };
  }, [pageTab, idsSortBy, idsSortOrder, filterYear, filterSection, idsSearch]);

  useEffect(() => {
    applyFilters();
  }, [filters, sortBy, sortOrder, students]);

  useEffect(() => { setRegPage(1); }, [filteredStudents.length]);
  useEffect(() => { setIdsPage(1); }, [notRegistered.length]);

  const fetchStudents = async () => {
    try {
      const { data } = await studentAPI.getAll();
      setStudents(data);
      setFilteredStudents(data);
    } catch (error) {
      console.error('Error fetching students:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = [...students];

    if (filters.grade) {
      filtered = filtered.filter(s => s.gradeLevel === filters.grade);
    }

    if (filters.section) {
      filtered = filtered.filter(s => s.section === filters.section);
    }

    if (filters.search) {
      filtered = filtered.filter(s =>
        s.name.toLowerCase().includes(filters.search.toLowerCase()) ||
        s.idNumber.toLowerCase().includes(filters.search.toLowerCase()) ||
        s.email.toLowerCase().includes(filters.search.toLowerCase())
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue, bValue;
      
      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'idNumber':
          aValue = a.idNumber.toLowerCase();
          bValue = b.idNumber.toLowerCase();
          break;
        case 'grade':
          aValue = (a.gradeLevel || '').toLowerCase();
          bValue = (b.gradeLevel || '').toLowerCase();
          break;
        case 'section':
          aValue = (a.section || '').toLowerCase();
          bValue = (b.section || '').toLowerCase();
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    setFilteredStudents(filtered);
  };

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value,
    });
  };

  const handleDelete = async () => {
    if (!selectedStudent) return;
    
    try {
      await studentAPI.delete(selectedStudent._id);
      setToast({ isOpen: true, message: 'Student deleted successfully! ✓', type: 'success' });
      fetchStudents();
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to delete student', type: 'error' });
    }
  };

  const viewStudent = async (student) => {
    setSelectedStudent(student);
    setIsViewModalOpen(true);
    setLoadingStudentData(true);
    
    try {
      // Fetch grades and attendance for the student
      const [gradesRes, attendanceRes] = await Promise.all([
        gradeAPI.getAll({ studentId: student._id }),
        attendanceAPI.getAll({ studentId: student._id }),
      ]);
      
      setStudentGrades(gradesRes.data || []);
      setStudentAttendance(attendanceRes.data || []);
    } catch (error) {
      console.error('Error fetching student data:', error);
    } finally {
      setLoadingStudentData(false);
    }
  };

  const openDeleteModal = (student) => {
    setSelectedStudent(student);
    setIsDeleteModalOpen(true);
  };

  const clearFilters = () => {
    setFilters({ grade: '', section: '', search: '' });
  };

  const handleUploadIds = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await studentRegistryAPI.importCsv(formData);
      setToast({ isOpen: true, message: `Imported: ${data.imported}, Skipped: ${data.skipped}`, type: 'success' });
      fetchNotRegistered();
    } catch (err) {
      setToast({ isOpen: true, message: err.response?.data?.message || 'Import failed', type: 'error' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddId = async (e) => {
    e.preventDefault();
    if (!addIdForm.id_number?.trim()) return;
    try {
      await studentRegistryAPI.addOne(addIdForm);
      setToast({ isOpen: true, message: 'ID added to registry', type: 'success' });
      setShowAddIdModal(false);
      setAddIdForm({ id_number: '', name: '', year_level: '', section: '' });
      fetchNotRegistered();
    } catch (err) {
      setToast({ isOpen: true, message: err.response?.data?.message || 'Add failed', type: 'error' });
    }
  };

  const handleRemoveFromRegistry = async () => {
    if (!registryDeleteTarget) return;
    try {
      await studentRegistryAPI.removeOne(registryDeleteTarget.id);
      setToast({ isOpen: true, message: 'Removed from registry', type: 'success' });
      setRegistryDeleteTarget(null);
      fetchNotRegistered();
    } catch (err) {
      setToast({ isOpen: true, message: err.response?.data?.message || 'Remove failed', type: 'error' });
    }
  };

  const handleSortChange = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const idsSections = filterYear ? (SECTIONS_BY_GRADE[filterYear] || []) : [];
  const regSections = filters.grade ? (SECTIONS_BY_GRADE[filters.grade] || []) : [];

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <ModernSidebar menuItems={adminMenu} pageTitle="Manage Students">
        <div className="flex gap-2 mb-4">
          <button
            type="button"
            onClick={() => setPageTab('registered')}
            className={`px-4 py-2 rounded-xl font-medium transition-all ${pageTab === 'registered' ? 'bg-blue-600 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
          >
            Registered
          </button>
          <button
            type="button"
            onClick={() => setPageTab('not-registered')}
            className={`px-4 py-2 rounded-xl font-medium transition-all ${pageTab === 'not-registered' ? 'bg-blue-600 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
          >
            Not registered
          </button>
        </div>

        {pageTab === 'registered' && (loading ? (
          <Loading />
        ) : (
          <>
            {/* Students Table - Card + Toolbar + Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {/* Toolbar: search, filters, sort - single row */}
              <div className="p-4 border-b border-gray-200 bg-gray-50/60">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <input
                      type="text"
                      name="search"
                      value={filters.search}
                      onChange={handleFilterChange}
                      className="input-field py-2 text-sm"
                      placeholder="Name, ID, or email..."
                    />
                  </div>
                  <div className="w-36">
                    <select name="grade" value={filters.grade} onChange={(e) => setFilters({ ...filters, grade: e.target.value, section: '' })} className="input-field py-2 text-sm">
                      <option value="">All</option>
                      {GRADE_LEVELS.map(grade => (
                        <option key={grade} value={grade}>{grade}</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-36">
                    <select name="section" value={filters.section} onChange={handleFilterChange} className="input-field py-2 text-sm" disabled={!filters.grade}>
                      <option value="">All</option>
                      {regSections.map(section => (
                        <option key={section} value={section}>{section}</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-32">
                    <select value={sortBy} onChange={(e) => handleSortChange(e.target.value)} className="input-field py-2 text-sm">
                      <option value="name">Name</option>
                      <option value="idNumber">ID</option>
                      <option value="grade">Grade</option>
                      <option value="section">Section</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    className="btn-outline py-2 px-3 text-sm flex items-center gap-1"
                    title={sortOrder === 'asc' ? 'Descending' : 'Ascending'}
                  >
                    <Icon name={sortOrder === 'asc' ? 'arrow-up' : 'arrow-down'} className="w-4 h-4" />
                    {sortOrder === 'asc' ? 'A→Z' : 'Z→A'}
                  </button>
                  <button type="button" onClick={clearFilters} className="btn-outline py-2 px-3 text-sm">
                    Clear
                  </button>
                  <div className="w-20">
                    <select value={regPageSize} onChange={(e) => { setRegPageSize(Number(e.target.value)); setRegPage(1); }} className="input-field py-2 text-sm">
                      {ROWS_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80">
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">ID</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Name</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Grade</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Section</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Email</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Contact</th>
                      <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredStudents.length > 0 ? (
                      filteredStudents.slice((regPage - 1) * regPageSize, regPage * regPageSize).map((student) => (
                        <tr key={student._id} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3 px-4 font-medium text-gray-900">{student.idNumber}</td>
                          <td className="py-3 px-4 text-gray-700">{student.name}</td>
                          <td className="py-3 px-4"><span className="badge-info">{student.gradeLevel}</span></td>
                          <td className="py-3 px-4 text-gray-600">{student.section || '—'}</td>
                          <td className="py-3 px-4 text-sm text-gray-600">{student.email}</td>
                          <td className="py-3 px-4 text-sm text-gray-500">{student.contact || '—'}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex gap-1 justify-end">
                              <button onClick={() => viewStudent(student)} className="p-2 hover:bg-blue-50 rounded-lg transition-colors" title="View"><Icon name="view" className="w-4 h-4 text-blue-600" /></button>
                              <button onClick={() => openDeleteModal(student)} className="p-2 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Icon name="delete" className="w-4 h-4 text-red-600" /></button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="7" className="text-center py-12 text-gray-500">No students found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination totalItems={filteredStudents.length} pageSize={regPageSize} currentPage={regPage} onPageChange={setRegPage} onPageSizeChange={setRegPageSize} showRowsPerPage={false} />
            </div>
          </>
        ))}

        {pageTab === 'not-registered' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <input type="file" ref={fileInputRef} accept=".csv,.txt" className="hidden" onChange={handleUploadIds} disabled={uploading} />
              <button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="btn-primary flex items-center gap-2">
                <Icon name="add" className="w-4 h-4" />{uploading ? 'Uploading...' : 'Upload CSV'}
              </button>
              <button type="button" onClick={() => setShowAddIdModal(true)} className="btn-outline flex items-center gap-2">
                <Icon name="add" className="w-4 h-4" />Add ID manually
              </button>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50/60">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <input
                      type="text"
                      placeholder="Name, ID, or email..."
                      value={idsSearch}
                      onChange={(e) => setIdsSearch(e.target.value)}
                      className="input-field py-2 text-sm"
                    />
                  </div>
                  <div className="w-36">
                    <select value={filterYear} onChange={(e) => { setFilterYear(e.target.value); setFilterSection(''); }} className="input-field py-2 text-sm">
                      <option value="">All</option>
                      {GRADE_LEVELS.map((g) => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="w-36">
                    <select value={filterSection} onChange={(e) => setFilterSection(e.target.value)} className="input-field py-2 text-sm" disabled={!filterYear}>
                      <option value="">All</option>
                      {idsSections.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="w-32">
                    <select value={idsSortBy} onChange={(e) => setIdsSortBy(e.target.value)} className="input-field py-2 text-sm">
                      <option value="yearLevel">Year level</option>
                      <option value="idNumber">ID</option>
                      <option value="name">Name</option>
                      <option value="section">Section</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIdsSortOrder(idsSortOrder === 'asc' ? 'desc' : 'asc')}
                    className="btn-outline py-2 px-3 text-sm flex items-center gap-1"
                    title={idsSortOrder === 'asc' ? 'Descending' : 'Ascending'}
                  >
                    <Icon name={idsSortOrder === 'asc' ? 'arrow-up' : 'arrow-down'} className="w-4 h-4" />
                    {idsSortOrder === 'asc' ? 'A→Z' : 'Z→A'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIdsSearch(''); setFilterYear(''); setFilterSection(''); }}
                    className="btn-outline py-2 px-3 text-sm"
                  >
                    Clear
                  </button>
                  <div className="w-20">
                    <select value={idsPageSize} onChange={(e) => { setIdsPageSize(Number(e.target.value)); setIdsPage(1); }} className="input-field py-2 text-sm">
                      {ROWS_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80">
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">ID</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Name</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Year level</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Section</th>
                      <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {idsLoading ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
                    ) : notRegistered.length === 0 ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No records</td></tr>
                    ) : (
                      notRegistered.slice((idsPage - 1) * idsPageSize, idsPage * idsPageSize).map((row) => (
                        <tr key={row.id || row._id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium text-gray-900">{row.idNumber || row.id_number}</td>
                          <td className="px-4 py-3 text-gray-700">{row.name || '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{row.gradeLevel || row.yearLevel || '—'}</td>
                          <td className="px-4 py-3 text-gray-700">{row.section || '—'}</td>
                          <td className="px-4 py-2">
                            <button type="button" onClick={() => setRegistryDeleteTarget(row)} className="text-red-600 hover:text-red-800 text-sm font-medium">Remove</button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination totalItems={notRegistered.length} pageSize={idsPageSize} currentPage={idsPage} onPageChange={setIdsPage} onPageSizeChange={setIdsPageSize} showRowsPerPage={false} />
            </div>
          </div>
        )}

        {/* Add Student ID Modal */}
        {showAddIdModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowAddIdModal(false)}>
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-semibold mb-4">Add student ID manually</h3>
              <form onSubmit={handleAddId} className="space-y-3">
                <div>
                  <label className="input-label">ID Number *</label>
                  <input type="text" value={addIdForm.id_number} onChange={(e) => setAddIdForm({ ...addIdForm, id_number: e.target.value })} className="input-field" required placeholder="e.g. 2024-001" />
                </div>
                <div>
                  <label className="input-label">Name</label>
                  <input type="text" value={addIdForm.name} onChange={(e) => setAddIdForm({ ...addIdForm, name: e.target.value })} className="input-field" placeholder="Optional" />
                </div>
                <div>
                  <label className="input-label">Year level</label>
                  <select value={addIdForm.year_level} onChange={(e) => setAddIdForm({ ...addIdForm, year_level: e.target.value })} className="input-field">
                    <option value="">Select</option>
                    {GRADE_LEVELS.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div>
                  <label className="input-label">Section</label>
                  <select value={addIdForm.section} onChange={(e) => setAddIdForm({ ...addIdForm, section: e.target.value })} className="input-field">
                    <option value="">Select</option>
                    {(addIdForm.year_level ? SECTIONS_BY_GRADE[addIdForm.year_level] || [] : []).map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="submit" className="btn-primary flex-1">Add</button>
                  <button type="button" onClick={() => setShowAddIdModal(false)} className="btn-outline flex-1">Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmModal isOpen={!!registryDeleteTarget} onClose={() => setRegistryDeleteTarget(null)} onConfirm={handleRemoveFromRegistry} title="Remove from registry?" message={registryDeleteTarget ? `Remove ID ${registryDeleteTarget.idNumber || registryDeleteTarget.id_number}? They will no longer be able to register.` : ''} type="danger" />

        {/* View Student Modal */}
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => {
            setIsViewModalOpen(false);
            setStudentGrades([]);
            setStudentAttendance([]);
          }}
          title="Student Information"
          size="xl"
        >
          {selectedStudent && (
            <div className="space-y-6 max-h-[80vh] overflow-y-auto">
              {/* Basic Info */}
              <div className="flex items-center gap-4 pb-4 border-b">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                  <Icon name="user" className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold">{selectedStudent.name}</h3>
                  <p className="text-sm text-gray-500">{selectedStudent.idNumber}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 mb-1">Grade Level</p>
                  <span className="badge-info">{selectedStudent.gradeLevel}</span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Section</p>
                  <p className="text-sm font-medium">{selectedStudent.section || 'N/A'}</p>
                </div>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1">Email</p>
                <p className="text-sm">{selectedStudent.email}</p>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1">Contact Number</p>
                <p className="text-sm">{selectedStudent.contact || 'N/A'}</p>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1">Address</p>
                <p className="text-sm">{selectedStudent.address || 'N/A'}</p>
              </div>

              <div>
                <p className="text-xs text-gray-500 mb-1">Registered On</p>
                <p className="text-sm">{new Date(selectedStudent.createdAt).toLocaleDateString()}</p>
              </div>

              {/* Grades Section */}
              <div className="pt-4 border-t">
                <h4 className="font-semibold mb-3 flex items-center gap-2">
                  <Icon name="grades" className="w-5 h-5" />
                  Grades
                </h4>
                {loadingStudentData ? (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-500">Loading grades...</p>
                  </div>
                ) : studentGrades.length > 0 ? (
                  <div className="table-container">
                    <table>
                      <tbody>
                        {studentGrades.map((grade) => (
                          <tr key={grade._id}>
                            <td className="font-medium">{grade.subject}</td>
                            <td className="text-center">{grade.q1 || '-'}</td>
                            <td className="text-center">{grade.q2 || '-'}</td>
                            <td className="text-center">{grade.q3 || '-'}</td>
                            <td className="text-center">{grade.q4 || '-'}</td>
                            <td className="text-center font-bold">{grade.final || '-'}</td>
                            <td className="text-center">
                              {grade.final >= 75 ? (
                                <span className="badge-success">Passed</span>
                              ) : grade.final ? (
                                <span className="badge-danger">Failed</span>
                              ) : (
                                <span className="badge-warning">Pending</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 text-center py-4">No grades available</p>
                )}
              </div>

              {/* Attendance Section */}
              <div className="pt-4 border-t">
                <h4 className="font-semibold mb-3 flex items-center gap-2">
                  <Icon name="calendar" className="w-5 h-5" />
                  Attendance
                </h4>
                {loadingStudentData ? (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-500">Loading attendance...</p>
                  </div>
                ) : studentAttendance.length > 0 ? (
                  <>
                    {/* Attendance Stats */}
                    <div className="grid grid-cols-4 gap-3 mb-4">
                      <div className="bg-green-50 rounded-lg p-3 border border-green-200">
                        <p className="text-xs text-gray-600 mb-1">Present</p>
                        <p className="text-lg font-bold text-green-700">
                          {studentAttendance.filter(a => a.status === 'present').length}
                        </p>
                      </div>
                      <div className="bg-yellow-50 rounded-lg p-3 border border-yellow-200">
                        <p className="text-xs text-gray-600 mb-1">Late</p>
                        <p className="text-lg font-bold text-yellow-700">
                          {studentAttendance.filter(a => a.status === 'late').length}
                        </p>
                      </div>
                      <div className="bg-red-50 rounded-lg p-3 border border-red-200">
                        <p className="text-xs text-gray-600 mb-1">Absent</p>
                        <p className="text-lg font-bold text-red-700">
                          {studentAttendance.filter(a => a.status === 'absent').length}
                        </p>
                      </div>
                      <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                        <p className="text-xs text-gray-600 mb-1">Excused</p>
                        <p className="text-lg font-bold text-blue-700">
                          {studentAttendance.filter(a => a.status === 'excused').length}
                        </p>
                      </div>
                    </div>
                    
                    <div className="table-container">
                      <table>
                        <tbody>
                          {studentAttendance.slice(0, 10).map((record) => (
                            <tr key={record._id}>
                              <td>
                                {new Date(record.date).toLocaleDateString('en-US', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </td>
                              <td>
                                {record.status === 'present' && (
                                  <span className="badge-success">Present</span>
                                )}
                                {record.status === 'late' && (
                                  <span className="badge-warning">Late</span>
                                )}
                                {record.status === 'absent' && (
                                  <span className="badge-danger">Absent</span>
                                )}
                                {record.status === 'excused' && (
                                  <span className="badge-info">Excused</span>
                                )}
                              </td>
                              <td className="text-sm text-gray-600">{record.remarks || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {studentAttendance.length > 10 && (
                        <p className="text-xs text-gray-500 mt-2 text-center">
                          Showing latest 10 of {studentAttendance.length} records
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-gray-500 text-center py-4">No attendance records available</p>
                )}
              </div>

              <button
                onClick={() => {
                  setIsViewModalOpen(false);
                  setStudentGrades([]);
                  setStudentAttendance([]);
                }}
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
          title="Delete Student"
          message={`Are you sure you want to delete "${selectedStudent?.name}"? This action cannot be undone.`}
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
