'use client';

import { useEffect, useMemo, useState } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Modal from '@/components/Modal';
import ConfirmModal from '@/components/ConfirmModal';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import { useAuth } from '@/context/AuthContext';
import { classAPI, materialAPI, submissionAPI } from '@/utils/api';
import Loading from '@/components/Loading';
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

export default function StaffMaterials() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [selectedGradeLevel, setSelectedGradeLevel] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [classDetail, setClassDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmissionsModalOpen, setIsSubmissionsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [submissionCounts, setSubmissionCounts] = useState({});
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState(null);
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [gradingModal, setGradingModal] = useState({ isOpen: false, submission: null, score: '', feedback: '' });
  const [viewSubmissionModal, setViewSubmissionModal] = useState({ isOpen: false, submission: null });
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    materialType: 'document',
    dueDate: '',
  });
  const [matPage, setMatPage] = useState(1);
  const [matPageSize, setMatPageSize] = useState(25);
  const [subPage, setSubPage] = useState(1);
  const [subPageSize, setSubPageSize] = useState(25);
  const [matSearch, setMatSearch] = useState('');
  const [matSortBy, setMatSortBy] = useState('title');
  const [matSortOrder, setMatSortOrder] = useState('asc');

  useEffect(() => {
    if (user) {
      fetchClasses();
    }
  }, [user]);

  // Find class based on gradeLevel + section
  const selectedClass = useMemo(() => {
    if (!selectedGradeLevel || !selectedSection || !classes.length) return null;
    const found = classes.find((c) => {
      return c.gradeLevel === selectedGradeLevel && c.section === selectedSection;
    });
    return found ? (found._id || found.id) : null;
  }, [selectedGradeLevel, selectedSection, classes]);

  useEffect(() => {
    if (selectedClass) {
      fetchClassDetail();
      fetchMaterials();
    } else {
      setMaterials([]);
      setSelectedSubject('');
      setClassDetail(null);
    }
  }, [selectedClass]);

  useEffect(() => {
    if (selectedClass && selectedSubject) {
      fetchMaterials();
    } else {
      setMaterials([]);
    }
  }, [selectedSubject]);

  const filteredMaterials = useMemo(() => {
    let list = [...materials];
    
    // Filter by selected subject if set
    if (selectedSubject) {
      list = list.filter(m => m.subject && m.subject.trim() === selectedSubject.trim());
    }
    
    if (matSearch.trim()) {
      const q = matSearch.toLowerCase().trim();
      list = list.filter(
        (m) =>
          (m.title && m.title.toLowerCase().includes(q)) ||
          (m.description && m.description.toLowerCase().includes(q)) ||
          (m.subject && m.subject.toLowerCase().includes(q))
      );
    }
    list.sort((a, b) => {
      const aVal = matSortBy === 'title' ? (a.title || '').toLowerCase() : (a.subject || '').toLowerCase();
      const bVal = matSortBy === 'title' ? (b.title || '').toLowerCase() : (b.subject || '').toLowerCase();
      return matSortOrder === 'asc' ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : (bVal < aVal ? -1 : bVal > aVal ? 1 : 0);
    });
    return list;
  }, [materials, matSearch, matSortBy, matSortOrder, selectedSubject]);

  const paginatedMaterials = useMemo(
    () => filteredMaterials.slice((matPage - 1) * matPageSize, matPage * matPageSize),
    [filteredMaterials, matPage, matPageSize]
  );
  useEffect(() => { setMatPage(1); }, [filteredMaterials.length]);

  const clearMatFilters = () => { setMatSearch(''); setMatPage(1); };

  const fetchClasses = async () => {
    try {
      const { data } = await classAPI.getAll();
      const classesList = Array.isArray(data) ? data : [];
      
      // Filter classes to only show those where the current teacher is assigned
      const userId = user?._id || user?.id;
      if (userId) {
        const teacherClasses = classesList.filter(cls => {
          const teachers = cls?.teachers || cls?.data?.teachers || [];
          return teachers.some(t => {
            if (!t || !t.teacherId) return false;
            const teacherId = typeof t.teacherId === 'object' ? (t.teacherId._id || t.teacherId.id) : t.teacherId;
            return teacherId && String(teacherId) === String(userId);
          });
        });
        
        setClasses(teacherClasses);
        // Auto-select first class if available
        if (teacherClasses.length > 0 && !selectedGradeLevel) {
          const firstClass = teacherClasses[0];
          setSelectedGradeLevel(firstClass.gradeLevel || '');
          setSelectedSection(firstClass.section || '');
        }
      } else {
        setClasses(classesList);
        if (classesList.length > 0 && !selectedGradeLevel) {
          const firstClass = classesList[0];
          setSelectedGradeLevel(firstClass.gradeLevel || '');
          setSelectedSection(firstClass.section || '');
        }
      }
    } catch (error) {
      console.error('Error fetching classes:', error);
      setToast({ isOpen: true, message: 'Failed to load classes', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const fetchClassDetail = async () => {
    try {
      if (!selectedClass) return;
      const res = await classAPI.getById(selectedClass);
      const classData = res?.data || res;
      setClassDetail(classData);
      
      // Auto-select first subject the teacher teaches in this class
      const teachers = classData?.teachers || classData?.data?.teachers || [];
      const userId = user?._id || user?.id;
      if (teachers.length > 0 && userId) {
        const teacherSubjects = teachers
          .filter(t => {
            const tid = typeof t.teacherId === 'object' ? t.teacherId?._id || t.teacherId?.id : t.teacherId;
            return String(tid) === String(userId) && t.subject;
          })
          .map(t => t.subject)
          .filter(Boolean);
        const uniqueSubjects = [...new Set(teacherSubjects)];
        if (uniqueSubjects.length > 0 && !uniqueSubjects.includes(selectedSubject)) {
          setSelectedSubject(uniqueSubjects[0]);
        }
      }
    } catch (error) {
      console.error('Error fetching class detail:', error);
    }
  };

  // Only show grade levels where teacher has assigned classes
  const availableGradeLevels = useMemo(() => {
    if (!classes.length || !user) return [];
    const userId = user?._id || user?.id;
    const gradeLevels = new Set();
    classes.forEach(cls => {
      const teachers = cls?.teachers || cls?.data?.teachers || [];
      const isAssigned = teachers.some(t => {
        if (!t || !t.teacherId) return false;
        const teacherId = typeof t.teacherId === 'object' ? (t.teacherId._id || t.teacherId.id) : t.teacherId;
        return teacherId && String(teacherId) === String(userId);
      });
      if (isAssigned && cls.gradeLevel) {
        gradeLevels.add(cls.gradeLevel);
      }
    });
    // Return in GRADE_LEVELS order
    return GRADE_LEVELS.filter(level => gradeLevels.has(level));
  }, [classes, user]);

  // Only show sections where teacher has assigned classes for the selected grade level
  const availableSections = useMemo(() => {
    if (!selectedGradeLevel || !classes.length || !user) return [];
    const userId = user?._id || user?.id;
    const sections = new Set();
    classes.forEach(cls => {
      if (cls.gradeLevel !== selectedGradeLevel) return;
      const teachers = cls?.teachers || cls?.data?.teachers || [];
      const isAssigned = teachers.some(t => {
        if (!t || !t.teacherId) return false;
        const teacherId = typeof t.teacherId === 'object' ? (t.teacherId._id || t.teacherId.id) : t.teacherId;
        return teacherId && String(teacherId) === String(userId);
      });
      if (isAssigned && cls.section) {
        sections.add(cls.section);
      }
    });
    // Return sections in SECTIONS_BY_GRADE order for the selected grade level
    const orderedSections = SECTIONS_BY_GRADE[selectedGradeLevel] || [];
    return orderedSections.filter(section => sections.has(section));
  }, [selectedGradeLevel, classes, user]);

  const availableSubjects = useMemo(() => {
    if (!classDetail || !user) return [];
    const teachers = classDetail?.teachers || classDetail?.data?.teachers || [];
    const userId = user?._id || user?.id;
    const teacherSubjects = teachers
      .filter(t => {
        const tid = typeof t.teacherId === 'object' ? t.teacherId?._id || t.teacherId?.id : t.teacherId;
        return String(tid) === String(userId) && t.subject;
      })
      .map(t => t.subject)
      .filter(Boolean);
    return [...new Set(teacherSubjects)].sort();
  }, [classDetail, user]);

  const fetchMaterials = async () => {
    try {
      if (!selectedClass) {
        setMaterials([]);
        return;
      }
      const params = { classId: selectedClass };
      if (selectedSubject) {
        params.subject = selectedSubject.trim();
      }
      const { data } = await materialAPI.getAll(params);
      setMaterials(data || []);
      
      // Fetch submission counts for all materials
      const counts = {};
      for (const material of data) {
        try {
          const { data: submissionsData } = await materialAPI.getSubmissions(material._id);
          counts[material._id] = submissionsData.length || 0;
        } catch (error) {
          counts[material._id] = 0;
        }
      }
      setSubmissionCounts(counts);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      // Validate file type
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'video/mp4'];
      if (!allowedTypes.includes(selectedFile.type)) {
        setToast({ isOpen: true, message: 'Invalid file type. Please upload PDF, DOC, DOCX, PPT, PPTX, or MP4 files only.', type: 'error' });
        return;
      }
      // Validate file size (50MB max)
      if (selectedFile.size > 50 * 1024 * 1024) {
        setToast({ isOpen: true, message: 'File size must be less than 50MB', type: 'error' });
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!file) {
      setToast({ isOpen: true, message: 'Please select a file to upload', type: 'error' });
      return;
    }

    setUploading(true);
    
    try {
      // Validate selections
      if (!selectedClass || !selectedGradeLevel || !selectedSection) {
        setToast({ isOpen: true, message: 'Please select grade level and section first', type: 'error' });
        setUploading(false);
        return;
      }

      if (!selectedSubject) {
        setToast({ isOpen: true, message: 'Please select a subject first', type: 'error' });
        setUploading(false);
        return;
      }

      const data = new FormData();
      data.append('material', file);
      data.append('title', formData.title);
      data.append('description', formData.description || '');
      data.append('materialType', formData.materialType);
      data.append('subject', selectedSubject.trim());
      data.append('classId', selectedClass);
      if (formData.dueDate) {
        data.append('dueDate', formData.dueDate);
      }

      await materialAPI.create(data);
      setToast({ isOpen: true, message: 'Material uploaded successfully! ✓', type: 'success' });
      setIsModalOpen(false);
      resetForm();
      fetchMaterials();
    } catch (error) {
      setToast({ isOpen: true, message: error.response?.data?.message || 'Failed to upload material', type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedMaterial) return;
    
    try {
      await materialAPI.delete(selectedMaterial._id);
      setToast({ isOpen: true, message: 'Material deleted successfully! ✓', type: 'success' });
      fetchMaterials();
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to delete material', type: 'error' });
    }
  };

  const viewSubmissions = async (material) => {
    setSelectedMaterial(material);
    setIsSubmissionsModalOpen(true);
    setSubPage(1);
    try {
      const { data } = await materialAPI.getSubmissions(material._id);
      setSubmissions(data);
      // Update submission count
      setSubmissionCounts(prev => ({
        ...prev,
        [material._id]: data.length || 0
      }));
    } catch (error) {
      console.error('Error fetching submissions:', error);
      setToast({ isOpen: true, message: 'Failed to load submissions', type: 'error' });
      setSubmissions([]);
    }
  };

  const openGradingModal = (submission) => {
    setGradingModal({
      isOpen: true,
      submission,
      score: submission.score !== undefined ? submission.score.toString() : '',
      feedback: submission.feedback || '',
    });
  };

  const closeGradingModal = () => {
    setGradingModal({ isOpen: false, submission: null, score: '', feedback: '' });
  };

  const gradeSubmission = async () => {
    if (!gradingModal.submission) return;
    
    const scoreNum = parseFloat(gradingModal.score);
    if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
      setToast({ isOpen: true, message: 'Invalid score. Please enter a number between 0 and 100.', type: 'error' });
      return;
    }

    try {
      await submissionAPI.grade(gradingModal.submission._id, { 
        score: scoreNum, 
        feedback: gradingModal.feedback || '' 
      });
      setToast({ isOpen: true, message: 'Submission graded successfully! ✓', type: 'success' });
      closeGradingModal();
      // Refresh submissions to show updated grade
      await viewSubmissions(selectedMaterial);
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to grade submission', type: 'error' });
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      materialType: 'document',
      dueDate: '',
    });
    setFile(null);
  };

  const openDeleteModal = (material) => {
    setSelectedMaterial(material);
    setIsDeleteModalOpen(true);
  };

  return (
    <ProtectedRoute allowedRoles={['teacher', 'admin']}>
      <ModernSidebar menuItems={staffMenu} pageTitle="Learning Materials">
        {loading ? (
          <Loading />
        ) : (
          <>
            {/* Selection Row: Grade Level, Section, Subject, Upload Button */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[12rem]">
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">Grade Level</label>
                  <select
                    value={selectedGradeLevel}
                    onChange={(e) => {
                      setSelectedGradeLevel(e.target.value);
                      setSelectedSection(''); // Reset section when grade level changes
                      setSelectedSubject(''); // Reset subject too
                    }}
                    className="input-field py-2 text-sm w-full"
                  >
                    <option value="">Select Grade Level</option>
                    {availableGradeLevels.map((grade) => (
                      <option key={grade} value={grade}>{grade}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-[12rem]">
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">Section</label>
                  <select
                    value={selectedSection}
                    onChange={(e) => {
                      setSelectedSection(e.target.value);
                      setSelectedSubject(''); // Reset subject when section changes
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
                <div className="flex-1 min-w-[12rem]">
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
                    onClick={() => setIsModalOpen(true)}
                    className="btn-primary flex items-center gap-2"
                    disabled={!selectedClass || !selectedSubject}
                  >
                    <Icon name="upload" className="w-4 h-4" />
                    Upload Material
                  </button>
                </div>
              </div>
              {selectedClass && !selectedSubject && (
                <p className="mt-2 text-sm text-amber-600">Please select a subject to upload materials.</p>
              )}
            </div>

            {selectedClass ? (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="p-4 border-b border-gray-200 bg-gray-50/60">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex-1 min-w-[180px]">
                      <input
                        type="text"
                        value={matSearch}
                        onChange={(e) => setMatSearch(e.target.value)}
                        className="input-field py-2 text-sm"
                        placeholder="Search title, description, or subject..."
                      />
                    </div>
                    <div className="w-36">
                      <select value={matSortBy} onChange={(e) => setMatSortBy(e.target.value)} className="input-field py-2 text-sm">
                        <option value="title">Title</option>
                        <option value="subject">Subject</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMatSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                      className="btn-outline py-2 px-3 text-sm flex items-center gap-1"
                    >
                      <Icon name={matSortOrder === 'asc' ? 'arrow-up' : 'arrow-down'} className="w-4 h-4" />
                      {matSortOrder === 'asc' ? 'A→Z' : 'Z→A'}
                    </button>
                    <button type="button" onClick={clearMatFilters} className="btn-outline py-2 px-3 text-sm">Clear</button>
                    <div className="w-20">
                      <select value={matPageSize} onChange={(e) => { setMatPageSize(Number(e.target.value)); setMatPage(1); }} className="input-field py-2 text-sm">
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
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Type</th>
                        <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Due Date</th>
                        <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {paginatedMaterials.length > 0 ? (
                        paginatedMaterials.map((material) => (
                          <tr key={material._id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-4">
                              <div>
                                <p className="font-medium text-gray-900">{material.title}</p>
                                {material.description && <p className="text-xs text-gray-500 truncate max-w-xs">{material.description}</p>}
                              </div>
                            </td>
                            <td className="py-3 px-4"><span className="badge-info">{material.subject}</span></td>
                            <td className="py-3 px-4 text-sm text-gray-700">
                              {material.type === 'assignment' ? 'Assignment' : 'Document'}
                            </td>
                            <td className="py-3 px-4 text-sm text-gray-700">
                              {material.dueDate ? new Date(material.dueDate).toLocaleDateString() : '—'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex gap-1 justify-end">
                                <button
                                  onClick={() => viewSubmissions(material)}
                                  className={`p-2 rounded-lg text-xs flex items-center gap-1 ${material.type === 'assignment' ? 'btn-primary' : 'btn-secondary'}`}
                                  title="View submissions"
                                >
                                  <Icon name="view" className="w-4 h-4" />
                                  {submissionCounts[material._id] !== undefined && `(${submissionCounts[material._id]})`}
                                </button>
                                <button
                                  onClick={() => {
                                    if (!material.fileUrl) {
                                      setToast({ isOpen: true, message: 'File URL not available', type: 'error' });
                                      return;
                                    }
                                    let cleanUrl = material.fileUrl;
                                    if (cleanUrl.startsWith('/api')) cleanUrl = cleanUrl.replace('/api', '');
                                    if (!cleanUrl.startsWith('/')) cleanUrl = '/' + cleanUrl;
                                    const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace('/api', '');
                                    const fileUrl = `${baseUrl}${cleanUrl}`;
                                    const link = document.createElement('a');
                                    link.href = fileUrl;
                                    link.download = material.fileName || material.title;
                                    link.target = '_blank';
                                    document.body.appendChild(link);
                                    link.click();
                                    document.body.removeChild(link);
                                  }}
                                  className="btn-outline p-2 rounded-lg"
                                  title="Download"
                                >
                                  <Icon name="download" className="w-4 h-4" />
                                </button>
                                <button onClick={() => openDeleteModal(material)} className="p-2 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                                  <Icon name="delete" className="w-4 h-4 text-red-600" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="5" className="text-center py-12 text-gray-500">
                            {materials.length === 0 ? 'No materials uploaded yet.' : 'No materials match your search.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <Pagination totalItems={filteredMaterials.length} pageSize={matPageSize} currentPage={matPage} onPageChange={setMatPage} onPageSizeChange={setMatPageSize} showRowsPerPage={false} />
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 text-center py-12 text-gray-500">
                <Icon name="warning" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p>No classes assigned yet.</p>
              </div>
            )}
          </>
        )}

        {/* Upload Material Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            resetForm();
          }}
          title="Upload Learning Material"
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
                placeholder="e.g., Module 1: Introduction"
                required
              />
            </div>

            <div>
              <label className="input-label">Description</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="input-field"
                rows="3"
                placeholder="Brief description of the material"
              />
            </div>


            <div>
              <label className="input-label">Type *</label>
              <select
                name="materialType"
                value={formData.materialType}
                onChange={handleChange}
                className="input-field"
                required
              >
                <option value="document">Document/Lesson</option>
                <option value="assignment">Assignment</option>
              </select>
            </div>

            <div>
              <label className="input-label">Upload File * (PDF, DOC, DOCX, PPT, PPTX, MP4 - Max 50MB)</label>
              <input
                type="file"
                onChange={handleFileChange}
                className="input-field"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.mp4"
                required
              />
              {file && (
                <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                  <Icon name="check" className="w-3 h-3" />
                  {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                </p>
              )}
            </div>

            {formData.materialType === 'assignment' && (
              <div>
                <label className="input-label">Due Date</label>
                <input
                  type="datetime-local"
                  name="dueDate"
                  value={formData.dueDate}
                  onChange={handleChange}
                  className="input-field"
                />
              </div>
            )}

            <div className="flex gap-3 pt-3">
              <button
                type="submit"
                disabled={uploading}
                className="btn-primary flex-1 disabled:opacity-50"
              >
                {uploading ? 'Uploading...' : 'Upload Material'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
                className="btn-outline flex-1"
                disabled={uploading}
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>

        {/* View Submissions Modal */}
        <Modal
          isOpen={isSubmissionsModalOpen}
          onClose={() => setIsSubmissionsModalOpen(false)}
          title={
            <div className="flex items-center gap-2">
              <span>Submissions: {selectedMaterial?.title}</span>
              {submissions.length > 0 && (
                <span className="text-sm font-normal text-gray-500 bg-blue-50 px-2 py-1 rounded-lg">
                  {submissions.length} {submissions.length === 1 ? 'submission' : 'submissions'}
                </span>
              )}
            </div>
          }
          size="xl"
        >
          <div className="overflow-x-auto">
            {submissions.length > 0 ? (
              <>
                <table className="w-full">
                  <thead>
                    <tr className="border-b-2 border-gray-200 bg-gray-50">
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Student Name</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Submitted</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Comment</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">View</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Grade</th>
                      <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {submissions.slice((subPage - 1) * subPageSize, subPage * subPageSize).map((submission) => (
                      <tr key={submission._id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div>
                            <p className="font-medium text-gray-900">
                              {submission.studentId?.name || (typeof submission.studentId === 'object' && submission.studentId?.name) || 'Unknown Student'}
                            </p>
                            <p className="text-xs text-gray-500">
                              {submission.studentId?.idNumber || (typeof submission.studentId === 'object' && submission.studentId?.idNumber) || ''}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700">
                          {new Date(submission.submittedAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700 max-w-xs">
                          {submission.comments ? (
                            <p className="truncate" title={submission.comments}>{submission.comments}</p>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => setViewSubmissionModal({ isOpen: true, submission })}
                            className="btn-secondary text-xs flex items-center gap-1 mx-auto"
                          >
                            <Icon name="view" className="w-4 h-4" />
                            View
                          </button>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {submission.score !== undefined ? (
                            <div>
                              <span className="font-semibold text-blue-600">{submission.score}/100</span>
                              {submission.status === 'graded' && (
                                <span className="ml-2 badge-success text-xs">Graded</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400 text-sm">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => openGradingModal(submission)}
                            className={`text-xs flex items-center gap-1 mx-auto ${
                              submission.status === 'graded' ? 'btn-secondary' : 'btn-primary'
                            }`}
                          >
                            <Icon name="edit" className="w-4 h-4" />
                            {submission.status === 'graded' ? 'Update' : 'Grade'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination totalItems={submissions.length} pageSize={subPageSize} currentPage={subPage} onPageChange={setSubPage} onPageSizeChange={setSubPageSize} />
              </>
            ) : (
              <div className="text-center py-12">
                <Icon name="file" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500">No submissions yet.</p>
              </div>
            )}
          </div>
        </Modal>

        {/* View Submission File Modal */}
        <Modal
          isOpen={viewSubmissionModal.isOpen}
          onClose={() => setViewSubmissionModal({ isOpen: false, submission: null })}
          title={`Submission - ${viewSubmissionModal.submission?.studentId?.name || (typeof viewSubmissionModal.submission?.studentId === 'object' && viewSubmissionModal.submission?.studentId?.name) || 'Student'}`}
          size="lg"
        >
          {viewSubmissionModal.submission && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-500 mb-1">Student</p>
                  <p className="font-medium">
                    {viewSubmissionModal.submission.studentId?.name || (typeof viewSubmissionModal.submission.studentId === 'object' && viewSubmissionModal.submission.studentId?.name) || 'Unknown Student'}
                  </p>
                  <p className="text-xs text-gray-500">
                    {viewSubmissionModal.submission.studentId?.idNumber || (typeof viewSubmissionModal.submission.studentId === 'object' && viewSubmissionModal.studentId?.idNumber) || ''}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500 mb-1">Submitted</p>
                  <p className="font-medium">
                    {new Date(viewSubmissionModal.submission.submittedAt).toLocaleString()}
                  </p>
                </div>
              </div>

              {viewSubmissionModal.submission.comments && (
                <div>
                  <p className="text-gray-500 mb-1 text-sm">Comments</p>
                  <p className="text-sm bg-gray-50 p-3 rounded-lg">{viewSubmissionModal.submission.comments}</p>
                </div>
              )}

              {viewSubmissionModal.submission.fileUrl && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Icon name="file" className="w-5 h-5 text-gray-600" />
                      <span className="font-medium">{viewSubmissionModal.submission.fileName || 'Submission File'}</span>
                      {viewSubmissionModal.submission.fileSize && (
                        <span className="text-xs text-gray-500">
                          ({(viewSubmissionModal.submission.fileSize / 1024 / 1024).toFixed(2)} MB)
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        let cleanUrl = viewSubmissionModal.submission.fileUrl;
                        if (cleanUrl.startsWith('/api')) {
                          cleanUrl = cleanUrl.replace('/api', '');
                        }
                        if (!cleanUrl.startsWith('/')) {
                          cleanUrl = '/' + cleanUrl;
                        }
                        const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace('/api', '');
                        const fileUrl = `${baseUrl}${cleanUrl}`;
                        window.open(fileUrl, '_blank');
                      }}
                      className="btn-secondary text-xs flex items-center gap-1"
                    >
                      <Icon name="download" className="w-4 h-4" />
                      Download
                    </button>
                  </div>
                  {viewSubmissionModal.submission.fileUrl.match(/\.(jpg|jpeg|png|gif)$/i) && (
                    <div className="mt-3">
                      {(() => {
                        let cleanUrl = viewSubmissionModal.submission.fileUrl;
                        if (cleanUrl.startsWith('/api')) {
                          cleanUrl = cleanUrl.replace('/api', '');
                        }
                        if (!cleanUrl.startsWith('/')) {
                          cleanUrl = '/' + cleanUrl;
                        }
                        const baseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api').replace('/api', '');
                        const imageUrl = `${baseUrl}${cleanUrl}`;
                        return (
                          <img
                            src={imageUrl}
                            alt="Submission"
                            className="w-full rounded-lg border border-gray-200 max-h-96 object-contain bg-white"
                          />
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {viewSubmissionModal.submission.score !== undefined && (
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <p className="text-sm text-gray-700 mb-2">
                    <strong>Score:</strong> <span className="text-blue-600 font-bold text-lg">{viewSubmissionModal.submission.score}/100</span>
                  </p>
                  {viewSubmissionModal.submission.feedback && (
                    <div>
                      <p className="text-sm text-gray-700 mb-1"><strong>Feedback:</strong></p>
                      <p className="text-sm bg-white p-3 rounded-lg">{viewSubmissionModal.submission.feedback}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </Modal>

        {/* Grading Modal */}
        <Modal
          isOpen={gradingModal.isOpen}
          onClose={closeGradingModal}
          title={`Grade Submission - ${gradingModal.submission?.studentId?.name || (typeof gradingModal.submission?.studentId === 'object' && gradingModal.submission?.studentId?.name) || 'Student'}`}
        >
          <form onSubmit={(e) => { e.preventDefault(); gradeSubmission(); }} className="space-y-4">
            <div>
              <label className="input-label">Score (0-100) *</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={gradingModal.score}
                onChange={(e) => setGradingModal({ ...gradingModal, score: e.target.value })}
                className="input-field"
                required
                placeholder="Enter score"
              />
            </div>

            <div>
              <label className="input-label">Feedback (Optional)</label>
              <textarea
                value={gradingModal.feedback}
                onChange={(e) => setGradingModal({ ...gradingModal, feedback: e.target.value })}
                className="input-field"
                rows="4"
                placeholder="Provide feedback to the student..."
              />
            </div>

            <div className="flex gap-3 pt-3">
              <button type="submit" className="btn-primary flex-1">
                Save Grade
              </button>
              <button
                type="button"
                onClick={closeGradingModal}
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
          title="Delete Material"
          message={`Are you sure you want to delete "${selectedMaterial?.title}"? This action cannot be undone.`}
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
