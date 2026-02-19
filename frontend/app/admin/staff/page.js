'use client';

import { useEffect, useState, useRef } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Modal from '@/components/Modal';
import ConfirmModal from '@/components/ConfirmModal';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import { staffAPI, staffRegistryAPI } from '@/utils/api';
import Loading from '@/components/Loading';
import { SUBJECTS } from '@/utils/constants';
import { normalizeSubjects } from '@/utils/normalize';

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

const subjects = [
  'Filipino', 'English', 'Mathematics', 'Science', 'Araling Panlipunan',
  'TLE', 'MAPEH', 'ESP', 'Research', 'Reading and Writing'
];

export default function AdminStaff() {
  const [staff, setStaff] = useState([]);
  const [filteredStaff, setFilteredStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [filters, setFilters] = useState({
    subject: '',
    search: '',
  });
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [regPage, setRegPage] = useState(1);
  const [regPageSize, setRegPageSize] = useState(25);
  const [idsPage, setIdsPage] = useState(1);
  const [idsPageSize, setIdsPageSize] = useState(25);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    idNumber: '',
    password: '',
    role: 'teacher',
    subjects: [],
    contact: '',
  });

  const [pageTab, setPageTab] = useState('registered');
  const [notRegistered, setNotRegistered] = useState([]);
  const [idsLoading, setIdsLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [idsSortBy, setIdsSortBy] = useState('idNumber');
  const [idsSortOrder, setIdsSortOrder] = useState('asc');
  const [idsSearch, setIdsSearch] = useState('');
  const [showAddIdModal, setShowAddIdModal] = useState(false);
  const [addIdForm, setAddIdForm] = useState({ id_number: '', name: '' });
  const [registryDeleteTarget, setRegistryDeleteTarget] = useState(null);
  const fileInputRef = useRef(null);

  const fetchNotRegistered = () => staffRegistryAPI.getNotRegistered({ sortBy: idsSortBy, sortOrder: idsSortOrder, search: idsSearch || undefined }).then((r) => setNotRegistered(r.data || []));

  useEffect(() => {
    fetchStaff();
  }, []);

  useEffect(() => {
    if (pageTab !== 'not-registered') return;
    let cancelled = false;
    setIdsLoading(true);
    fetchNotRegistered().finally(() => { if (!cancelled) setIdsLoading(false); });
    return () => { cancelled = true; };
  }, [pageTab, idsSortBy, idsSortOrder, idsSearch]);

  useEffect(() => {
    applyFiltersAndSort();
  }, [filters, sortBy, sortOrder, staff]);
  useEffect(() => { setRegPage(1); }, [filteredStaff.length]);
  useEffect(() => { setIdsPage(1); }, [notRegistered.length]);

  const fetchStaff = async () => {
    try {
      const { data } = await staffAPI.getAll();
      const facultyOnly = (data || []).filter((s) => s.role !== 'admin');
      setStaff(facultyOnly);
      setFilteredStaff(facultyOnly);
    } catch (error) {
      console.error('Error fetching staff:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFiltersAndSort = () => {
    let filtered = [...staff];

    if (filters.subject) {
      filtered = filtered.filter(s => s.subject === filters.subject);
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
        case 'subject':
          aValue = (a.subject || '').toLowerCase();
          bValue = (b.subject || '').toLowerCase();
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    setFilteredStaff(filtered);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value,
    });
  };

  const handleSortChange = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const handleSubjectToggle = (subject) => {
    const newSubjects = formData.subjects.includes(subject)
      ? formData.subjects.filter(s => s !== subject)
      : [...formData.subjects, subject];
    setFormData({ ...formData, subjects: newSubjects });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedStaff) return;
    if (formData.subjects.length === 0 && formData.role === 'teacher') {
      setToast({ isOpen: true, message: 'Please select at least one subject for teacher', type: 'error' });
      return;
    }
    
    try {
      const updateData = { ...formData };
      // Don't update password if not provided
      if (!updateData.password) {
        delete updateData.password;
      }
      delete updateData.idNumber; // Can't change ID number
      
      await staffAPI.update(selectedStaff._id, updateData);
      setToast({ isOpen: true, message: 'Faculty member updated successfully! ✓', type: 'success' });
      setIsEditModalOpen(false);
      resetForm();
      fetchStaff();
    } catch (error) {
      setToast({ isOpen: true, message: error.response?.data?.message || 'Failed to update faculty member', type: 'error' });
    }
  };

  const openEditModal = (staffMember) => {
    setSelectedStaff(staffMember);
    setFormData({
      name: staffMember.name,
      email: staffMember.email,
      idNumber: staffMember.idNumber,
      password: '', // Don't pre-fill password
      role: staffMember.role,
      subjects: staffMember.subjects || [],
      contact: staffMember.contact || '',
    });
    setIsEditModalOpen(true);
  };

  const handleDelete = async () => {
    if (!selectedStaff) return;
    
    try {
      await staffAPI.delete(selectedStaff._id);
      setToast({ isOpen: true, message: 'Faculty member deleted successfully! ✓', type: 'success' });
      fetchStaff();
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to delete faculty member', type: 'error' });
    }
  };

  const openDeleteModal = (staffMember) => {
    setSelectedStaff(staffMember);
    setIsDeleteModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      idNumber: '',
      password: '',
      role: 'teacher',
      subjects: [],
      contact: '',
    });
    setSelectedStaff(null);
  };

  const clearFilters = () => {
    setFilters({ subject: '', search: '' });
  };

  const handleUploadIds = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await staffRegistryAPI.importCsv(formData);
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
      await staffRegistryAPI.addOne(addIdForm);
      setToast({ isOpen: true, message: 'ID added to registry', type: 'success' });
      setShowAddIdModal(false);
      setAddIdForm({ id_number: '', name: '' });
      fetchNotRegistered();
    } catch (err) {
      setToast({ isOpen: true, message: err.response?.data?.message || 'Add failed', type: 'error' });
    }
  };

  const handleRemoveFromRegistry = async () => {
    if (!registryDeleteTarget) return;
    try {
      await staffRegistryAPI.removeOne(registryDeleteTarget.id);
      setToast({ isOpen: true, message: 'Removed from registry', type: 'success' });
      setRegistryDeleteTarget(null);
      fetchNotRegistered();
    } catch (err) {
      setToast({ isOpen: true, message: err.response?.data?.message || 'Remove failed', type: 'error' });
    }
  };

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <ModernSidebar menuItems={adminMenu} pageTitle="Manage Faculty">
        <div className="flex gap-2 mb-4">
          <button type="button" onClick={() => setPageTab('registered')} className={`px-4 py-2 rounded-xl font-medium transition-all ${pageTab === 'registered' ? 'bg-blue-600 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Registered</button>
          <button type="button" onClick={() => setPageTab('not-registered')} className={`px-4 py-2 rounded-xl font-medium transition-all ${pageTab === 'not-registered' ? 'bg-blue-600 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>Not registered</button>
        </div>

        {pageTab === 'registered' && (loading ? (
          <Loading />
        ) : (
          <>
            {/* Faculty Table - Card + Toolbar + Table */}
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
                      placeholder="Name, ID, or email..."
                    />
                  </div>
                  <div className="w-40">
                    <select name="subject" value={filters.subject} onChange={handleFilterChange} className="input-field py-2 text-sm">
                      <option value="">All</option>
                      {subjects.map(subject => (
                        <option key={subject} value={subject}>{subject}</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-32">
                    <select value={sortBy} onChange={(e) => handleSortChange(e.target.value)} className="input-field py-2 text-sm">
                      <option value="name">Name</option>
                      <option value="idNumber">ID</option>
                      <option value="subject">Subject</option>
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
                  <button type="button" onClick={clearFilters} className="btn-outline py-2 px-3 text-sm">Clear</button>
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
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Email</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subjects</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Contact</th>
                      <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredStaff.length > 0 ? (
                      filteredStaff.slice((regPage - 1) * regPageSize, regPage * regPageSize).map((member) => (
                        <tr key={member._id} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3 px-4 font-medium text-gray-900">{member.idNumber}</td>
                          <td className="py-3 px-4 text-gray-700">{member.name}</td>
                          <td className="py-3 px-4 text-sm text-gray-600">{member.email}</td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1">
                              {normalizeSubjects(member.subjects).map((subj, idx) => (
                                <span key={idx} className="badge badge-info text-xs">{subj}</span>
                              ))}
                              {normalizeSubjects(member.subjects).length === 0 && <span className="text-gray-400">—</span>}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-500">{member.contact || '—'}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex gap-1 justify-end">
                              <button onClick={() => openEditModal(member)} className="p-2 hover:bg-blue-50 rounded-lg transition-colors" title="Edit"><Icon name="edit" className="w-4 h-4 text-blue-600" /></button>
                              <button onClick={() => openDeleteModal(member)} className="p-2 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Icon name="delete" className="w-4 h-4 text-red-600" /></button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="text-center py-12 text-gray-500">No faculty members found</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination totalItems={filteredStaff.length} pageSize={regPageSize} currentPage={regPage} onPageChange={setRegPage} onPageSizeChange={setRegPageSize} showRowsPerPage={false} />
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
                  <div className="w-32">
                    <select value={idsSortBy} onChange={(e) => setIdsSortBy(e.target.value)} className="input-field py-2 text-sm">
                      <option value="idNumber">ID</option>
                      <option value="name">Name</option>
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
                    onClick={() => setIdsSearch('')}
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
                      <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {idsLoading ? (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
                    ) : notRegistered.length === 0 ? (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-500">No records</td></tr>
                    ) : (
                      notRegistered.slice((idsPage - 1) * idsPageSize, idsPage * idsPageSize).map((row) => (
                        <tr key={row.id || row._id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium text-gray-900">{row.idNumber || row.id_number}</td>
                          <td className="px-4 py-3 text-gray-700">{row.name || '—'}</td>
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

        {showAddIdModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowAddIdModal(false)}>
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-semibold mb-4">Add faculty ID manually</h3>
              <form onSubmit={handleAddId} className="space-y-3">
                <div>
                  <label className="input-label">ID Number *</label>
                  <input type="text" value={addIdForm.id_number} onChange={(e) => setAddIdForm({ ...addIdForm, id_number: e.target.value })} className="input-field" required placeholder="e.g. EMP-001" />
                </div>
                <div>
                  <label className="input-label">Name</label>
                  <input type="text" value={addIdForm.name} onChange={(e) => setAddIdForm({ ...addIdForm, name: e.target.value })} className="input-field" placeholder="Optional" />
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="submit" className="btn-primary flex-1">Add</button>
                  <button type="button" onClick={() => setShowAddIdModal(false)} className="btn-outline flex-1">Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmModal isOpen={!!registryDeleteTarget} onClose={() => setRegistryDeleteTarget(null)} onConfirm={handleRemoveFromRegistry} title="Remove from registry?" message={registryDeleteTarget ? `Remove ID ${registryDeleteTarget.idNumber || registryDeleteTarget.id_number}?` : ''} type="danger" />

        {/* Edit Faculty Modal */}
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            resetForm();
          }}
          title="Edit Faculty Member"
        >
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <label className="input-label">Full Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="input-label">ID Number</label>
              <input
                type="text"
                name="idNumber"
                value={formData.idNumber}
                className="input-field"
                disabled
              />
              <p className="text-xs text-gray-500 mt-1">ID Number cannot be changed</p>
            </div>

            <div>
              <label className="input-label">Email *</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="input-label">New Password</label>
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                className="input-field"
                placeholder="Leave blank to keep current password"
              />
            </div>

            <div>
              <label className="input-label">Role *</label>
              <select
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="input-field"
                required
              >
                <option value="teacher">Teacher</option>
                <option value="admin">Administrator</option>
              </select>
            </div>

            <div>
              <label className="input-label">Subjects * (Select one or more)</label>
              <div className="border-2 border-gray-300 rounded-xl p-4 max-h-60 overflow-y-auto bg-gray-50">
                <div className="grid grid-cols-2 gap-3">
                  {subjects.map(subject => (
                    <label key={subject} className="flex items-center gap-3 p-2 hover:bg-white rounded-lg cursor-pointer transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.subjects.includes(subject)}
                        onChange={() => handleSubjectToggle(subject)}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                      />
                      <span className="text-base font-medium">{subject}</span>
                    </label>
                  ))}
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                Selected: {formData.subjects.length} subject(s)
              </p>
            </div>

            <div>
              <label className="input-label">Contact Number</label>
              <input
                type="text"
                name="contact"
                value={formData.contact}
                onChange={handleChange}
                className="input-field"
                placeholder="09XXXXXXXXX"
              />
            </div>

            <div className="flex gap-3 pt-3">
              <button type="submit" className="btn-primary flex-1">
                Update Faculty Member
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

        {/* Delete Confirmation Modal */}
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={handleDelete}
          title="Delete Faculty Member"
          message={`Are you sure you want to delete "${selectedStaff?.name}"? This action cannot be undone.`}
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
