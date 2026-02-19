'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Modal from '@/components/Modal';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import { useAuth } from '@/context/AuthContext';
import { materialAPI, submissionAPI, classAPI } from '@/utils/api';
import Loading from '@/components/Loading';

const studentMenu = [
  { label: 'Dashboard', href: '/student/dashboard', iconName: 'dashboard' },
  { label: 'Grades', href: '/student/grades', iconName: 'grades' },
  { label: 'Learning Material', href: '/student/subjects', iconName: 'book' },
  { label: 'Attendance', href: '/student/attendance', iconName: 'calendar' },
  { label: 'Announcements', href: '/student/announcements', iconName: 'announcement' },
  { label: 'Profile', href: '/student/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function StudentSubjects() {
  const { user } = useAuth();
  const [materials, setMaterials] = useState([]);
  const [submissions, setSubmissions] = useState({}); // materialId -> submission object
  const [loading, setLoading] = useState(true);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [file, setFile] = useState(null);
  const [comments, setComments] = useState('');
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [selectedSubject, setSelectedSubject] = useState('');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [sortBy, setSortBy] = useState('title');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const sortDropdownRef = useRef(null);

  useEffect(() => {
    if (user) {
      if (user.classId || (user.gradeLevel && user.section)) {
        fetchMaterials();
      } else {
        setLoading(false);
      }
    }
  }, [user]);

  useEffect(() => {
    setPage(1);
  }, [selectedSubject, search]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) {
        setSortDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchMaterials = async () => {
    try {
      const currentUserId = user?._id || user?.id;
      const classId = user?.classId || null;
      
      if (!currentUserId) {
        setLoading(false);
        return;
      }
      
      // Try to fetch materials by classId first, or by gradeLevel/section if classId is missing
      let materialsData = [];
      if (classId) {
        const { data } = await materialAPI.getAll({ classId });
        materialsData = data || [];
      } else if (user.gradeLevel && user.section) {
        // If no classId, try to find class by gradeLevel and section
        try {
          const { data: classesData } = await classAPI.getAll();
          const studentClass = Array.isArray(classesData) 
            ? classesData.find(c => c.gradeLevel === user.gradeLevel && c.section === user.section)
            : null;
          if (studentClass && studentClass._id) {
            const { data } = await materialAPI.getAll({ classId: studentClass._id });
            materialsData = data || [];
          }
        } catch (error) {
          console.error('Error fetching class for materials:', error);
        }
      }
      
      setMaterials(materialsData);
      
      // Extract unique subjects for filter
      const uniqueSubjects = [...new Set(materialsData.map(m => m.subject).filter(Boolean))].sort();
      if (uniqueSubjects.length > 0 && !selectedSubject) {
        // Don't auto-select, let user choose
      }
      
      // Fetch all student submissions and map by materialId
      try {
        const { data: allSubmissions } = await submissionAPI.getStudentSubmissions(currentUserId);
        const submissionsMap = {};
        if (allSubmissions && Array.isArray(allSubmissions)) {
          allSubmissions.forEach(submission => {
            const materialId = submission.materialId?._id || submission.materialId;
            if (materialId) {
              // Use the latest submission (by submittedAt) or the graded one if it exists
              const existing = submissionsMap[materialId];
              if (!existing) {
                submissionsMap[materialId] = submission;
              } else {
                // Prefer graded submissions, or latest if both are graded or both are not graded
                const isNewGraded = submission.status === 'graded' || submission.score !== undefined;
                const isExistingGraded = existing.status === 'graded' || existing.score !== undefined;
                
                if (isNewGraded && !isExistingGraded) {
                  submissionsMap[materialId] = submission;
                } else if (!isNewGraded && isExistingGraded) {
                  // Keep existing graded one
                } else {
                  // Both same status, use latest
                  if (new Date(submission.submittedAt) > new Date(existing.submittedAt)) {
                    submissionsMap[materialId] = submission;
                  }
                }
              }
            }
          });
        }
        setSubmissions(submissionsMap);
        // Debug: Log submissions to check graded status
        console.log('Fetched submissions:', submissionsMap);
      } catch (error) {
        console.log('No submissions found or error fetching:', error);
      }
    } catch (error) {
      console.error('Error fetching materials:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // Validate file type - Images, PDF, DOC, DOCX
      const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/gif'
      ];
      const allowedExtensions = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png', '.gif'];
      const fileExtension = '.' + selectedFile.name.split('.').pop().toLowerCase();
      
      // Check both MIME type and file extension
      if (!allowedTypes.includes(selectedFile.type) && !allowedExtensions.includes(fileExtension)) {
        setToast({ isOpen: true, message: 'Invalid file type. Please upload Image, PDF, DOC, or DOCX files only.', type: 'error' });
        return;
      }
      // Validate file size (10MB max)
      if (selectedFile.size > 10 * 1024 * 1024) {
        setToast({ isOpen: true, message: 'File size must be less than 10MB', type: 'error' });
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!file) {
      setToast({ isOpen: true, message: 'Please select a file to submit', type: 'error' });
      return;
    }

    setSubmitting(true);
    
    try {
      const formData = new FormData();
      formData.append('submission', file);
      formData.append('materialId', selectedMaterial._id);
      formData.append('studentId', user._id);
      formData.append('comments', comments || '');

      const { data: newSubmission } = await submissionAPI.create(formData);
      setToast({ isOpen: true, message: 'Assignment submitted successfully! ✓', type: 'success' });
      setIsSubmitModalOpen(false);
      resetForm();
      // Update submissions state
      setSubmissions(prev => ({
        ...prev,
        [selectedMaterial._id]: newSubmission
      }));
      await fetchMaterials();
    } catch (error) {
      setToast({ isOpen: true, message: error.response?.data?.message || 'Failed to submit assignment', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const openSubmitModal = (material) => {
    setSelectedMaterial(material);
    setIsSubmitModalOpen(true);
  };

  const openViewModal = (material) => {
    setSelectedMaterial(material);
    setIsViewModalOpen(true);
  };

  const handleDownload = async (material) => {
    if (!material.fileUrl) {
      setToast({ isOpen: true, message: 'File URL not available', type: 'error' });
      return;
    }
    
    try {
      // Clean URL - remove /api if it exists, ensure it starts with /
      let cleanUrl = material.fileUrl;
      if (cleanUrl.startsWith('/api')) {
        cleanUrl = cleanUrl.replace('/api', '');
      }
      if (!cleanUrl.startsWith('/')) {
        cleanUrl = '/' + cleanUrl;
      }
      
      // Use base URL without /api since uploads are served directly at /uploads
      const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace('/api', '');
      const fileUrl = `${baseUrl}${cleanUrl}`;
      
      // Try to download using fetch (with credentials for authenticated files if needed)
      const response = await fetch(fileUrl, {
        method: 'GET',
        credentials: 'include', // Include cookies/auth headers
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      
      // Create a temporary anchor element to trigger download
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = material.fileName || material.title || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up blob URL
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
      
      setToast({ isOpen: true, message: 'Download started! ✓', type: 'success' });
    } catch (error) {
      console.error('Download error:', error);
      
      // Fallback: open in new tab (browser will handle download)
      let cleanUrl = material.fileUrl;
      if (cleanUrl.startsWith('/api')) {
        cleanUrl = cleanUrl.replace('/api', '');
      }
      if (!cleanUrl.startsWith('/')) {
        cleanUrl = '/' + cleanUrl;
      }
      const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace('/api', '');
      const fileUrl = `${baseUrl}${cleanUrl}`;
      
      // Open in new tab as fallback
      const link = document.createElement('a');
      link.href = fileUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setToast({ isOpen: true, message: 'Opening file in new tab...', type: 'info' });
    }
  };

  const resetForm = () => {
    setFile(null);
    setComments('');
  };

  const getFileIcon = (type) => {
    if (type === 'pdf') return 'file';
    if (type === 'mp4') return 'file';
    return 'file';
  };

  const availableSubjects = useMemo(() => {
    const subjects = new Set();
    materials.forEach(m => {
      if (m.subject) subjects.add(m.subject);
    });
    return Array.from(subjects).sort();
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    let list = [...materials];
    
    // Filter by selected subject
    if (selectedSubject) {
      list = list.filter(m => m.subject && m.subject.trim() === selectedSubject.trim());
    }
    
    // Filter by search
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (m) =>
          (m.title && m.title.toLowerCase().includes(q)) ||
          (m.description && m.description.toLowerCase().includes(q)) ||
          (m.subject && m.subject.toLowerCase().includes(q))
      );
    }
    
    // Sort
    list.sort((a, b) => {
      let aVal, bVal;
      if (sortBy === 'title') {
        aVal = (a.title || '').toLowerCase();
        bVal = (b.title || '').toLowerCase();
      } else if (sortBy === 'subject') {
        aVal = (a.subject || '').toLowerCase();
        bVal = (b.subject || '').toLowerCase();
      } else if (sortBy === 'date') {
        aVal = new Date(a.createdAt || 0).getTime();
        bVal = new Date(b.createdAt || 0).getTime();
      } else {
        aVal = (a.title || '').toLowerCase();
        bVal = (b.title || '').toLowerCase();
      }
      return sortOrder === 'asc' ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : (bVal < aVal ? -1 : bVal > aVal ? 1 : 0);
    });
    
    return list;
  }, [materials, selectedSubject, search, sortBy, sortOrder]);

  const paginatedMaterials = useMemo(
    () => filteredMaterials.slice((page - 1) * pageSize, page * pageSize),
    [filteredMaterials, page, pageSize]
  );

  const clearFilters = () => {
    setSearch('');
    setSelectedSubject('');
    setPage(1);
    setSearchOpen(false);
    setSortDropdownOpen(false);
  };

  return (
    <ProtectedRoute allowedRoles={['student']}>
      <ModernSidebar menuItems={studentMenu} pageTitle="Learning Material">

        {loading ? (
          <Loading />
        ) : !user?.classId && !(user?.gradeLevel && user?.section) ? (
          <div className="card text-center py-12">
            <Icon name="warning" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500">You are not assigned to any class yet.</p>
            <p className="text-xs text-gray-400 mt-1">Please contact your administrator.</p>
          </div>
        ) : (
          <>
            {/* Subject Filter and Toolbar */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-4">
              <div className="px-3 py-3 border-b border-gray-200 bg-gray-50/60">
                <div className="flex flex-wrap items-center gap-3">
                  {availableSubjects.length > 0 && (
                    <div className="flex-1 min-w-[12rem]">
                      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">Subject</label>
                      <select
                        value={selectedSubject}
                        onChange={(e) => setSelectedSubject(e.target.value)}
                        className="input-field py-2 text-sm w-full"
                      >
                        <option value="">All Subjects</option>
                        {availableSubjects.map((subj) => (
                          <option key={subj} value={subj}>{subj}</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="flex items-center gap-2 ml-auto">
                    {searchOpen ? (
                      <div className="flex items-center gap-1 min-w-[8rem] max-w-[12rem]">
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search..."
                          className="input-field py-1.5 px-2 text-xs flex-1"
                          autoFocus
                        />
                        <button type="button" onClick={() => setSearchOpen(false)} className="p-1.5 text-gray-500 hover:text-gray-700" aria-label="Close search">
                          <Icon name="close" className="w-5 h-5" />
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setSearchOpen(true)} className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-200/80 rounded flex-shrink-0" title="Search" aria-label="Search">
                        <Icon name="search" className="w-5 h-5" />
                      </button>
                    )}

                    <div className="relative flex-shrink-0" ref={sortDropdownRef}>
                      <button
                        type="button"
                        onClick={() => setSortDropdownOpen((o) => !o)}
                        className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-200/80 rounded flex items-center flex-shrink-0"
                        title="Sort"
                        aria-label="Sort"
                      >
                        <Icon name="sort" className="w-5 h-5" />
                      </button>
                      {sortDropdownOpen && (
                        <div className="absolute right-0 top-full mt-1 py-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-30">
                          <p className="px-3 py-1.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">Sort by</p>
                          {[
                            { value: 'title', label: 'Title' },
                            { value: 'subject', label: 'Subject' },
                            { value: 'date', label: 'Date' },
                          ].map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => { setSortBy(opt.value); }}
                              className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50"
                            >
                              <span className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${sortBy === opt.value ? 'border-blue-500 bg-blue-500' : 'border-gray-300'}`} />
                              {opt.label}
                            </button>
                          ))}
                          <div className="border-t border-gray-100 my-1" />
                          <p className="px-3 py-1 text-xs text-gray-400">Direction</p>
                          <button type="button" onClick={() => setSortOrder('asc')} className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 ${sortOrder === 'asc' ? 'bg-gray-50' : ''}`}>
                            <Icon name="arrow-up" className="w-4 h-4 text-gray-600" />
                            Ascending
                          </button>
                          <button type="button" onClick={() => setSortOrder('desc')} className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 ${sortOrder === 'desc' ? 'bg-gray-50' : ''}`}>
                            <Icon name="arrow-down" className="w-4 h-4 text-gray-600" />
                            Descending
                          </button>
                        </div>
                      )}
                    </div>

                    <button type="button" onClick={clearFilters} className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-200/80 rounded flex-shrink-0" title="Clear filters" aria-label="Clear">
                      <Icon name="close" className="w-5 h-5" />
                    </button>

                    <div className="w-20">
                      <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="input-field py-1.5 px-2 text-xs">
                        {ROWS_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Materials Table */}
            {materials.length > 0 ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-50/80">
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Title</th>
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Type</th>
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Due Date</th>
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                        <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {paginatedMaterials.length > 0 ? (
                        paginatedMaterials.map((material) => {
                          const submission = submissions[material._id];
                          const isGraded = submission && (submission.status === 'graded' || (typeof submission.score === 'number' && submission.score >= 0));
                          const isSubmitted = submission && (submission.status === 'submitted' || submission.status === 'late');
                          
                          return (
                            <tr key={material._id} className="hover:bg-gray-50 transition-colors">
                              <td className="py-3 px-4">
                                <div>
                                  <p className="font-medium text-gray-900">{material.title}</p>
                                  {material.description && <p className="text-xs text-gray-500 truncate max-w-xs mt-0.5">{material.description}</p>}
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <span className="badge-info">{material.subject}</span>
                              </td>
                              <td className="py-3 px-4 text-sm text-gray-700">
                                {material.type === 'assignment' ? (
                                  <span className="badge-warning">Assignment</span>
                                ) : (
                                  <span className="text-gray-600">Document</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-sm text-gray-700">
                                {material.createdAt ? new Date(material.createdAt).toLocaleDateString() : '—'}
                              </td>
                              <td className="py-3 px-4 text-sm text-gray-700">
                                {material.dueDate ? (
                                  <span className="text-red-600 font-medium">{new Date(material.dueDate).toLocaleDateString()}</span>
                                ) : (
                                  <span className="text-gray-400">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {material.type === 'assignment' && submission ? (
                                  isGraded ? (
                                    <div>
                                      <span className="badge-success">Graded</span>
                                      {typeof submission.score === 'number' && submission.score >= 0 && (
                                        <p className="text-xs text-green-700 font-semibold mt-1">{submission.score}/100</p>
                                      )}
                                    </div>
                                  ) : isSubmitted ? (
                                    <span className="badge-info">Submitted</span>
                                  ) : null
                                ) : material.type === 'assignment' ? (
                                  <span className="text-gray-400 text-sm">Not submitted</span>
                                ) : (
                                  <span className="text-gray-400 text-sm">—</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex gap-1 justify-end">
                                  <button
                                    onClick={() => openViewModal(material)}
                                    className="btn-secondary p-2 rounded-lg text-xs"
                                    title="View"
                                  >
                                    <Icon name="view" className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDownload(material)}
                                    className="btn-secondary p-2 rounded-lg text-xs"
                                    title="Download"
                                  >
                                    <Icon name="download" className="w-4 h-4" />
                                  </button>
                                  {material.type === 'assignment' && !isGraded && (
                                    <button
                                      onClick={() => openSubmitModal(material)}
                                      className="btn-primary p-2 rounded-lg text-xs"
                                      title={submission ? 'Resubmit' : 'Submit'}
                                      disabled={isSubmitted && !isGraded}
                                    >
                                      <Icon name="upload" className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="7" className="text-center py-12 text-gray-500">
                            {materials.length === 0 ? 'No learning materials available yet.' : 'No materials match your filters.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination totalItems={filteredMaterials.length} pageSize={pageSize} currentPage={page} onPageChange={setPage} onPageSizeChange={setPageSize} showRowsPerPage={false} />
              </div>
            ) : (
              <div className="card text-center py-12">
                <Icon name="book" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500">No learning materials available yet.</p>
              </div>
            )}
          </>
        )}

        {/* Submit Assignment Modal */}
        <Modal
          isOpen={isSubmitModalOpen}
          onClose={() => {
            setIsSubmitModalOpen(false);
            resetForm();
          }}
          title="Submit Assignment"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 bg-blue-50 rounded-lg">
              <h4 className="font-semibold text-sm mb-1">{selectedMaterial?.title}</h4>
              <p className="text-xs text-gray-600">{selectedMaterial?.subject}</p>
            </div>

            <div>
              <label className="input-label">Upload Submission * (Image, PDF, DOC, DOCX - Max 10MB)</label>
              <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center hover:border-blue-500 transition-colors cursor-pointer">
                <input
                  type="file"
                  onChange={handleFileChange}
                  className="hidden"
                  id="submission-file-input"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  required
                />
                <label htmlFor="submission-file-input" className="cursor-pointer">
                  <div className="flex flex-col items-center gap-3">
                    <Icon name="upload" className="w-10 h-10 text-gray-400" />
                    <div>
                      <p className="text-sm font-semibold text-gray-700">
                        {file ? 'File Selected: ' + file.name : 'Click to Upload File'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Accepted: PDF, DOC, DOCX, JPG, PNG (Max 10MB)
                      </p>
                    </div>
                  </div>
                </label>
              </div>
              {file && (
                <div className="mt-3 p-3 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon name="check" className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="text-sm font-medium text-green-800">{file.name}</p>
                        <p className="text-xs text-green-600">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="text-red-600 hover:text-red-700"
                      title="Remove file"
                    >
                      <Icon name="close" className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="input-label">Comments (Optional)</label>
              <textarea
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="input-field"
                rows="3"
                placeholder="Add any comments or notes for your teacher..."
              />
            </div>

            <div className="flex gap-3 pt-3">
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary flex-1 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Assignment'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsSubmitModalOpen(false);
                  resetForm();
                }}
                className="btn-outline flex-1"
                disabled={submitting}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>

        {/* View Material Modal */}
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={selectedMaterial?.title}
          size="lg"
        >
          {selectedMaterial && (
            <div className="space-y-4">
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="badge-info">{selectedMaterial.subject}</span>
                  {selectedMaterial.type === 'assignment' && (
                    <span className="badge-warning">Assignment</span>
                  )}
                </div>
                <p className="text-sm text-gray-700 mb-3">{selectedMaterial.description || 'No description provided.'}</p>
                <div className="flex items-center gap-4 text-xs text-gray-600">
                  <span className="flex items-center gap-1">
                    <Icon name="calendar" className="w-3 h-3" />
                    Uploaded: {new Date(selectedMaterial.createdAt).toLocaleDateString()}
                  </span>
                  {selectedMaterial.dueDate && (
                    <span className="flex items-center gap-1 text-red-600 font-medium">
                      <Icon name="warning" className="w-3 h-3" />
                      Due: {new Date(selectedMaterial.dueDate).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              <div className="border-2 border-gray-200 rounded-lg p-4 bg-gray-50">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Icon name="file" className="w-5 h-5 text-gray-600" />
                    <span className="font-medium">{selectedMaterial.fileName || 'Material File'}</span>
                  </div>
                  {selectedMaterial.fileSize && (
                    <span className="text-xs text-gray-500">
                      {(selectedMaterial.fileSize / 1024 / 1024).toFixed(2)} MB
                    </span>
                  )}
                </div>

                {selectedMaterial.fileUrl && (
                  <div className="mt-4">
                    {(() => {
                      // Clean URL - remove /api if it exists, ensure it starts with /
                      let cleanUrl = selectedMaterial.fileUrl;
                      if (cleanUrl.startsWith('/api')) {
                        cleanUrl = cleanUrl.replace('/api', '');
                      }
                      if (!cleanUrl.startsWith('/')) {
                        cleanUrl = '/' + cleanUrl;
                      }
                      
                      // Use base URL without /api since uploads are served directly at /uploads
                      const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace('/api', '');
                      const fileUrl = `${baseUrl}${cleanUrl}`;
                      
                      if (selectedMaterial.fileUrl.endsWith('.mp4')) {
                        return (
                          <video
                            src={fileUrl}
                            controls
                            className="w-full rounded-lg"
                          >
                            Your browser does not support the video tag.
                          </video>
                        );
                      } else if (selectedMaterial.fileUrl.match(/\.(jpg|jpeg|png|gif)$/i)) {
                        return (
                          <img
                            src={fileUrl}
                            alt={selectedMaterial.title}
                            className="w-full rounded-lg"
                          />
                        );
                      }
                      return (
                        <div className="bg-white rounded-lg p-8 text-center border-2 border-dashed border-gray-300">
                          <Icon name="file" className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                          <p className="text-gray-600 mb-4">This file cannot be previewed in the browser.</p>
                          <button
                            onClick={() => handleDownload(selectedMaterial)}
                            className="btn-primary inline-flex items-center gap-2"
                          >
                            <Icon name="download" className="w-4 h-4" />
                            Download to View
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>
          )}
        </Modal>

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
