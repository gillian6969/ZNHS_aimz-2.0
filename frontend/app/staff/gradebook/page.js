'use client';

import Icon from '@/components/Icon';
import Loading from '@/components/Loading';
import ModernSidebar from '@/components/ModernSidebar';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import ProtectedRoute from '@/components/ProtectedRoute';
import Toast from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { classAPI, gradeAPI } from '@/utils/api';
import { exportToCSV } from '@/utils/exportUtils';
import { useEffect, useMemo, useState } from 'react';

const staffMenu = [
  { label: 'Dashboard', href: '/staff/dashboard', iconName: 'dashboard' },
  { label: 'Gradebook', href: '/staff/gradebook', iconName: 'grades' },
  { label: 'Attendance', href: '/staff/attendance', iconName: 'calendar' },
  { label: 'Materials', href: '/staff/materials', iconName: 'book' },
  { label: 'Announcements', href: '/staff/announcements', iconName: 'announcement' },
  { label: 'Profile', href: '/staff/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function StaffGradebook() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [advisoryClasses, setAdvisoryClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(''); // For advisory class subject selection
  const [selectedGradeSection, setSelectedGradeSection] = useState(''); // For subject classes: "Grade 7-STE"
  const [selectedSubjectClassSubject, setSelectedSubjectClassSubject] = useState(''); // For subject classes: subject name
  const [viewMode, setViewMode] = useState('advisory'); // 'subject' or 'advisory'
  const [students, setStudents] = useState([]);
  const [grades, setGrades] = useState({});
  const [editingCell, setEditingCell] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [expandedStudents, setExpandedStudents] = useState({});
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [quarterFilter, setQuarterFilter] = useState('all'); // 'all' | 'q1' | 'q2' | 'q3' | 'q4'

  // Get teacher's subjects for selected grade/section (for subject classes view)
  const getTeacherSubjectsForGradeSection = () => {
    if (!selectedGradeSection || !user || viewMode === 'advisory') return [];
    const [gradeLevel, section] = selectedGradeSection.split('-');
    const classForGradeSection = subjectClassOptions.find(
      (c) => c.gradeLevel === gradeLevel && c.section === section
    );
    if (!classForGradeSection || !classForGradeSection.teachers) return [];
    
    // Get all subjects this teacher teaches in this class
    const subjects = classForGradeSection.teachers
      .filter((t) => t.teacherId && (t.teacherId._id === user._id || t.teacherId.toString() === user._id))
      .map((t) => t.subject)
      .filter(Boolean);
    
    return [...new Set(subjects)]; // Remove duplicates
  };

  // Subject classes only (exclude advisory class from dropdown)
  const subjectClassOptions = classes.filter(
    (c) => !advisoryClasses.some((adv) => adv._id === c._id)
  );

  // Get unique grade/section combinations from subject classes
  const gradeSectionOptions = useMemo(() => {
    const subjectOnly = classes.filter(
      (c) => !advisoryClasses.some((adv) => adv._id === c._id)
    );
    const unique = new Map();
    subjectOnly.forEach((cls) => {
      const key = `${cls.gradeLevel}-${cls.section}`;
      if (!unique.has(key)) {
        unique.set(key, { gradeLevel: cls.gradeLevel, section: cls.section, display: `${cls.gradeLevel} - ${cls.section}` });
      }
    });
    return Array.from(unique.values());
  }, [classes, advisoryClasses]);

  const teacherSubjectsForGradeSection = getTeacherSubjectsForGradeSection();

  // Get teacher's subjects from advisory class (for advisory view)
  const getTeacherSubjects = () => {
    if (!selectedClass || !user || viewMode === 'subject') return [];
    const currentClass = advisoryClasses.find(c => c._id === selectedClass);
    if (!currentClass || !currentClass.teachers) return [];
    
    // Get all subjects this teacher teaches in their advisory class
    const subjects = currentClass.teachers
      .filter(t => t.teacherId && (t.teacherId._id === user._id || t.teacherId.toString() === user._id))
      .map(t => t.subject)
      .filter(Boolean);
    
    return [...new Set(subjects)]; // Remove duplicates
  };

  const teacherSubjects = getTeacherSubjects(); // For advisory view
  const currentSubject = viewMode === 'advisory' 
    ? (selectedSubject || teacherSubjects[0] || '')
    : selectedSubjectClassSubject || '';

  // Fetch classes only when user is available so refresh shows data
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchClasses();
  }, [user?._id]);

  useEffect(() => {
    const subjectOnly = classes.filter((c) => !advisoryClasses.some((adv) => adv._id === c._id));
    if (viewMode === 'subject' && subjectOnly.length > 0) {
      // Set first grade/section if none selected
      if (!selectedGradeSection && gradeSectionOptions.length > 0) {
        const first = gradeSectionOptions[0];
        setSelectedGradeSection(`${first.gradeLevel}-${first.section}`);
      }
    } else if (viewMode === 'advisory' && advisoryClasses.length > 0) {
      if (!advisoryClasses.find((c) => c._id === selectedClass)) {
        setSelectedClass(advisoryClasses[0]._id);
      }
      if (!selectedSubject && teacherSubjects.length > 0) {
        setSelectedSubject(teacherSubjects[0]);
      }
    }
  }, [viewMode, classes, advisoryClasses, teacherSubjects.length, gradeSectionOptions]);

  // When grade/section changes, reset subject and find the class
  useEffect(() => {
    if (viewMode === 'subject' && selectedGradeSection) {
      const [gradeLevel, section] = selectedGradeSection.split('-');
      const classForGradeSection = subjectClassOptions.find(
        (c) => c.gradeLevel === gradeLevel && c.section === section
      );
      if (classForGradeSection) {
        setSelectedClass(classForGradeSection._id);
        // Set first subject if available
        if (teacherSubjectsForGradeSection.length > 0 && !selectedSubjectClassSubject) {
          setSelectedSubjectClassSubject(teacherSubjectsForGradeSection[0]);
        } else if (teacherSubjectsForGradeSection.length === 0) {
          setSelectedSubjectClassSubject('');
        }
      }
    }
  }, [selectedGradeSection, viewMode, subjectClassOptions, teacherSubjectsForGradeSection]);

  // When subject changes in subject classes view, find the matching class
  useEffect(() => {
    if (viewMode === 'subject' && selectedGradeSection && selectedSubjectClassSubject) {
      const [gradeLevel, section] = selectedGradeSection.split('-');
      const classForGradeSection = subjectClassOptions.find(
        (c) => c.gradeLevel === gradeLevel && c.section === section
      );
      if (classForGradeSection) {
        setSelectedClass(classForGradeSection._id);
      }
    }
  }, [selectedSubjectClassSubject, selectedGradeSection, viewMode, subjectClassOptions]);

  useEffect(() => {
    if (selectedClass && currentSubject) {
      fetchStudentsAndGrades();
    }
  }, [selectedClass, currentSubject, viewMode]);

  const fetchClasses = async () => {
    try {
      const { data } = await classAPI.getAll();
      // Filter classes where teacher is assigned
      const teacherClasses = data.filter(cls => {
        return cls.teachers?.some(
          t => t.teacherId && (t.teacherId._id === user?._id || t.teacherId.toString() === user?._id)
        );
      });
      // Filter advisory classes where teacher is the adviser
      const advClasses = data.filter(cls => {
        return cls.adviser && (
          (typeof cls.adviser === 'object' && cls.adviser._id === user?._id) ||
          cls.adviser.toString() === user?._id
        );
      });
      setClasses(teacherClasses);
      setAdvisoryClasses(advClasses);
      // Default to advisory class if available, otherwise subject classes
      if (advClasses.length > 0) {
        setSelectedClass(advClasses[0]._id);
        setViewMode('advisory');
        // Set first subject after classes are loaded
        const firstClass = advClasses[0];
        const teacherSubjs = firstClass.teachers
          ?.filter(t => t.teacherId && (t.teacherId._id === user?._id || t.teacherId.toString() === user?._id))
          .map(t => t.subject)
          .filter(Boolean) || [];
        if (teacherSubjs.length > 0) {
          setSelectedSubject(teacherSubjs[0]);
        }
      } else if (teacherClasses.length > 0) {
        const subjectOnly = teacherClasses.filter(
          (c) => !advClasses.some((adv) => adv._id === c._id)
        );
        if (subjectOnly.length > 0) {
          const firstClass = subjectOnly[0];
          setViewMode('subject');
          // Set first grade/section
          setSelectedGradeSection(`${firstClass.gradeLevel}-${firstClass.section}`);
          // Set first subject for that class
          const teacherSubjs = firstClass.teachers
            ?.filter((t) => t.teacherId && (t.teacherId._id === user?._id || t.teacherId.toString() === user?._id))
            .map((t) => t.subject)
            .filter(Boolean) || [];
          if (teacherSubjs.length > 0) {
            setSelectedSubjectClassSubject(teacherSubjs[0]);
          }
          setSelectedClass(firstClass._id);
        }
      }
    } catch (error) {
      console.error('Error fetching classes:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentsAndGrades = async () => {
    try {
      if (!currentSubject) {
        if (viewMode === 'advisory') {
          setToast({ isOpen: true, message: 'Please select a subject', type: 'error' });
        } else {
          setToast({ isOpen: true, message: 'No subject assigned for this class', type: 'error' });
        }
        return;
      }

      const classData = await classAPI.getById(selectedClass);
      // Normalize student IDs: ensure _id exists (backend may return id)
      const studentsList = (classData.data?.students || []).map(s => ({
        ...s,
        _id: s._id || s.id,
      }));
      setStudents(studentsList);

      // Get grades for selected subject
      const gradesData = {};
      for (const student of (classData.data.students || [])) {
        const studentGrades = await gradeAPI.getAll({ 
          studentId: student._id, 
          subject: currentSubject,
          schoolYear: '2024-2025' 
        });
        
        if (studentGrades.data.length > 0) {
          const gradeRecord = studentGrades.data[0];
          // Recalculate final if all quarters are filled
          const q1 = Number(gradeRecord.q1);
          const q2 = Number(gradeRecord.q2);
          const q3 = Number(gradeRecord.q3);
          const q4 = Number(gradeRecord.q4);
          
          // Check if all quarters are valid numbers
          const allValid = [q1, q2, q3, q4].every(q => !isNaN(q) && q !== null && q !== undefined);
          
          if (allValid) {
            // All quarters filled - always recalculate final to ensure accuracy
            const average = (q1 + q2 + q3 + q4) / 4;
            gradeRecord.final = Math.round(average);
          } else {
            // Not all quarters are valid, set final to null
            gradeRecord.final = null;
          }
          
          gradesData[student._id] = gradeRecord;
        } else {
          // Initialize empty grade structure
          gradesData[student._id] = {
            q1: null,
            q2: null,
            q3: null,
            q4: null,
            final: null,
          };
        }
      }
      setGrades(gradesData);
    } catch (error) {
      console.error('Error fetching data:', error);
      setToast({ isOpen: true, message: 'Failed to load grades', type: 'error' });
    }
  };

  const handleCellClick = (studentId, quarter) => {
    setEditingCell({ studentId, quarter });
  };

  const toggleStudentExpansion = (studentId) => {
    setExpandedStudents(prev => ({
      ...prev,
      [studentId]: !prev[studentId],
    }));
  };

  const handleCellChange = (value, studentId, quarter) => {
    const numValue = parseFloat(value);
    if (value !== '' && (isNaN(numValue) || numValue < 0 || numValue > 100)) return;

    setGrades(prev => {
      const newGrades = { ...prev };
      if (!newGrades[studentId]) {
        newGrades[studentId] = { q1: null, q2: null, q3: null, q4: null, final: null };
      }
      
      newGrades[studentId] = {
        ...newGrades[studentId],
        [quarter]: value === '' ? null : numValue,
      };

      // Auto-calculate final grade - only calculate if all quarters are filled
      const q1 = Number(newGrades[studentId].q1);
      const q2 = Number(newGrades[studentId].q2);
      const q3 = Number(newGrades[studentId].q3);
      const q4 = Number(newGrades[studentId].q4);
      
      // Check if all quarters are valid numbers
      const allValid = [q1, q2, q3, q4].every(q => !isNaN(q) && q !== null && q !== undefined);
      
      if (allValid) {
        // All quarters filled - calculate average
        const average = (q1 + q2 + q3 + q4) / 4;
        newGrades[studentId].final = Math.round(average);
      } else {
        // Not all quarters filled - no final grade yet
        newGrades[studentId].final = null;
      }

      return newGrades;
    });
  };

  const handleSaveGrade = async (studentId) => {
    setSaving(true);
    try {
      const gradeData = grades[studentId];
      if (!gradeData) {
        setSaving(false);
        return;
      }

      if (!currentSubject) {
        setToast({ isOpen: true, message: 'No subject selected', type: 'error' });
        setSaving(false);
        return;
      }

      // Send null for empty quarters so they stay blank; only final when all 4 quarters filled
      const payload = {
        studentId,
        subject: currentSubject,
        q1: gradeData.q1 !== null && gradeData.q1 !== undefined && gradeData.q1 !== '' ? Number(gradeData.q1) : null,
        q2: gradeData.q2 !== null && gradeData.q2 !== undefined && gradeData.q2 !== '' ? Number(gradeData.q2) : null,
        q3: gradeData.q3 !== null && gradeData.q3 !== undefined && gradeData.q3 !== '' ? Number(gradeData.q3) : null,
        q4: gradeData.q4 !== null && gradeData.q4 !== undefined && gradeData.q4 !== '' ? Number(gradeData.q4) : null,
        final: gradeData.final !== null && gradeData.final !== undefined && gradeData.final !== '' ? Number(gradeData.final) : null,
        schoolYear: '2024-2025',
      };

      if (gradeData._id) {
        // Update existing grade
        await gradeAPI.update(gradeData._id, payload);
      } else {
        // Create new grade
        await gradeAPI.create(payload);
      }

      setToast({ isOpen: true, message: 'Grade saved successfully! ✓', type: 'success' });
      setEditingCell(null);
      fetchStudentsAndGrades();
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to save grade', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const exportData = [];
    students.forEach(student => {
      const grade = grades[student._id];
      exportData.push({
        Student: student.name,
        'ID Number': student.idNumber,
        Subject: currentSubject,
        'Q1': grade?.q1 || '-',
        'Q2': grade?.q2 || '-',
        'Q3': grade?.q3 || '-',
        'Q4': grade?.q4 || '-',
        'Final': grade?.final || '-',
      });
    });
    exportToCSV(exportData, `gradebook-${currentSubject}`);
  };

  const currentClass = viewMode === 'advisory'
    ? advisoryClasses.find((c) => c._id === selectedClass)
    : subjectClassOptions.find((c) => c._id === selectedClass) || classes.find((c) => c._id === selectedClass);

  // Filter and sort students (like admin)
  const filteredStudents = useMemo(() => {
    let list = [...students];
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (s) =>
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.idNumber && s.idNumber.toLowerCase().includes(q))
      );
    }
    list.sort((a, b) => {
      let aVal, bVal;
      if (sortBy === 'name') {
        aVal = (a.name || '').toLowerCase();
        bVal = (b.name || '').toLowerCase();
        return sortOrder === 'asc' ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : (bVal < aVal ? -1 : bVal > aVal ? 1 : 0);
      }
      if (sortBy === 'idNumber') {
        aVal = (a.idNumber || '').toLowerCase();
        bVal = (b.idNumber || '').toLowerCase();
        return sortOrder === 'asc' ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : (bVal < aVal ? -1 : bVal > aVal ? 1 : 0);
      }
      return 0;
    });
    return list;
  }, [students, search, sortBy, sortOrder]);

  const paginatedStudents = useMemo(
    () => filteredStudents.slice((page - 1) * pageSize, page * pageSize),
    [filteredStudents, page, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [filteredStudents.length]);

  const clearFilters = () => {
    setSearch('');
    setQuarterFilter('all');
    setPage(1);
  };

  const quartersToShow = quarterFilter === 'all' ? ['q1', 'q2', 'q3', 'q4'] : [quarterFilter];

  // Helper to check if all quarters are filled
  const areAllQuartersFilled = (grade) => {
    return grade?.q1 !== null && grade?.q1 !== undefined &&
           grade?.q2 !== null && grade?.q2 !== undefined &&
           grade?.q3 !== null && grade?.q3 !== undefined &&
           grade?.q4 !== null && grade?.q4 !== undefined;
  };

  const hasAdvisory = advisoryClasses.length > 0;
  const hasSubjectClasses = subjectClassOptions.length > 0;
  const showCard = (viewMode === 'advisory' && hasAdvisory) || (viewMode === 'subject' && hasSubjectClasses);

  return (
    <ProtectedRoute allowedRoles={['teacher', 'admin']}>
      <ModernSidebar menuItems={staffMenu} pageTitle="Gradebook">
        {loading ? (
          <Loading />
        ) : (
          <>
            {/* Toggle + Export outside container - like Admin Students */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('advisory')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${viewMode === 'advisory' ? 'bg-blue-600 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                >
                  Advisory Class
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('subject')}
                  className={`px-4 py-2 rounded-xl font-medium transition-all ${viewMode === 'subject' ? 'bg-blue-600 text-white shadow' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                >
                  Subject Classes
                </button>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="btn-primary py-2 px-3 text-sm flex items-center gap-2"
                disabled={!showCard || !selectedClass || !currentSubject}
              >
                <Icon name="download" className="w-4 h-4" />
                Export CSV
              </button>
            </div>

            {/* Empty state when current tab has no data */}
            {viewMode === 'advisory' && !hasAdvisory && (
              <div className="text-center py-12 text-gray-500 bg-white rounded-xl border border-gray-200">
                <Icon name="class" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p>No advisory class assigned.</p>
              </div>
            )}
            {viewMode === 'subject' && !hasSubjectClasses && (
              <div className="text-center py-12 text-gray-500 bg-white rounded-xl border border-gray-200">
                <Icon name="class" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p>No subject classes.</p>
              </div>
            )}

            {/* Card: only when current tab has data */}
            {showCard && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {/* Row 1: Class title only (larger) */}
              {selectedClass && currentSubject && (
                <div className="px-4 pt-4 pb-2 border-b border-gray-200 bg-gray-50/60">
                  <h3 className="text-2xl font-bold text-gray-900">
                    {viewMode === 'advisory'
                      ? [currentClass?.gradeLevel, currentClass?.section].filter(Boolean).join(' - ') + ` | ${currentSubject}`
                      : selectedGradeSection
                        ? `${selectedGradeSection.split('-').join(' - ')} | ${currentSubject}`
                        : [currentClass?.gradeLevel, currentClass?.section].filter(Boolean).join(' - ') + ` | ${currentSubject}`}
                  </h3>
                </div>
              )}

              {/* Row 2: Selection of class and subject (subject classes only) - half width each */}
              {(viewMode === 'subject' && hasSubjectClasses) ? (
                <div className="p-4 border-b border-gray-200 bg-gray-50/60">
                  <div className="grid grid-cols-2 gap-3 max-w-full">
                    <select
                      value={selectedGradeSection}
                      onChange={(e) => {
                        setSelectedGradeSection(e.target.value);
                        setSelectedSubjectClassSubject('');
                      }}
                      className="input-field py-2 text-sm w-full min-w-0"
                    >
                      <option value="">Grade & Section</option>
                      {gradeSectionOptions.map((gs) => (
                        <option key={`${gs.gradeLevel}-${gs.section}`} value={`${gs.gradeLevel}-${gs.section}`}>
                          {gs.display}
                        </option>
                      ))}
                    </select>
                    {selectedGradeSection && teacherSubjectsForGradeSection.length > 0 && (
                      <select
                        value={selectedSubjectClassSubject}
                        onChange={(e) => setSelectedSubjectClassSubject(e.target.value)}
                        className="input-field py-2 text-sm w-full min-w-0"
                      >
                        <option value="">Subject</option>
                        {teacherSubjectsForGradeSection.map((subj) => (
                          <option key={subj} value={subj}>{subj}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              ) : null}

              {/* Gradebook Table - toolbar (search, sort, rows) + table */}
              <div className="p-4">
                {selectedClass && currentSubject ? (
                  <>

                    {/* Toolbar: search, sort, rows - like admin */}
                    <div className="p-4 border-b border-gray-200 bg-gray-50/60 mb-4 rounded-lg">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex-1 min-w-[180px]">
                          <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="input-field py-2 text-sm"
                            placeholder="Search by name or ID..."
                          />
                        </div>
                        <div className="w-36">
                          <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="input-field py-2 text-sm"
                          >
                            <option value="name">Name</option>
                            <option value="idNumber">ID Number</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                          className="btn-outline py-2 px-3 text-sm flex items-center gap-1"
                          title={sortOrder === 'asc' ? 'Descending' : 'Ascending'}
                        >
                          <Icon name={sortOrder === 'asc' ? 'arrow-up' : 'arrow-down'} className="w-4 h-4" />
                          {sortOrder === 'asc' ? 'A→Z' : 'Z→A'}
                        </button>
                        <div className="w-36">
                          <select
                            value={quarterFilter}
                            onChange={(e) => setQuarterFilter(e.target.value)}
                            className="input-field py-2 text-sm"
                          >
                            <option value="all">All Quarters</option>
                            <option value="q1">Q1</option>
                            <option value="q2">Q2</option>
                            <option value="q3">Q3</option>
                            <option value="q4">Q4</option>
                          </select>
                        </div>
                        <button type="button" onClick={clearFilters} className="btn-outline py-2 px-3 text-sm">
                          Clear
                        </button>
                        <div className="w-20">
                          <select
                            value={pageSize}
                            onChange={(e) => {
                              setPageSize(Number(e.target.value));
                              setPage(1);
                            }}
                            className="input-field py-2 text-sm"
                          >
                            {ROWS_OPTIONS.map((n) => (
                              <option key={n} value={n}>{n}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50/80">
                            <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student</th>
                            {quartersToShow.map((q) => (
                              <th key={q} className="py-2.5 px-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                                {q.toUpperCase()}
                              </th>
                            ))}
                            <th className="py-2.5 px-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Final</th>
                            <th className="py-2.5 px-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {paginatedStudents.length > 0 ? (
                            paginatedStudents.map((student) => {
                              const grade = grades[student._id] || {};
                              const allFilled = areAllQuartersFilled(grade);
                              return (
                                <tr key={student._id} className="hover:bg-gray-50 transition-colors">
                                  <td className="py-3 px-4">
                                    <div>
                                      <p className="font-medium text-gray-900">{student.name}</p>
                                      <p className="text-xs text-gray-500">{student.idNumber}</p>
                                    </div>
                                  </td>
                                  {quartersToShow.map((quarter) => (
                                    <td key={quarter} className="py-3 px-4 text-center align-middle">
                                      {editingCell?.studentId === student._id && 
                                       editingCell?.quarter === quarter ? (
                                        <input
                                          type="number"
                                          min="0"
                                          max="100"
                                          step="0.01"
                                          value={grade[quarter] || ''}
                                          onChange={(e) => handleCellChange(e.target.value, student._id, quarter)}
                                          onBlur={() => {
                                            setEditingCell(null);
                                            handleSaveGrade(student._id);
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              handleSaveGrade(student._id);
                                            }
                                          }}
                                          className="w-16 px-2 py-1 text-sm border-2 border-blue-500 rounded text-center focus:outline-none"
                                          autoFocus
                                        />
                                      ) : (
                                        <span
                                          onClick={() => handleCellClick(student._id, quarter)}
                                          className="cursor-pointer hover:bg-blue-100 px-2 py-1 rounded inline-block min-w-[40px] text-sm text-gray-700"
                                        >
                                          {grade[quarter] != null && grade[quarter] !== '' ? grade[quarter] : '-'}
                                        </span>
                                      )}
                                    </td>
                                  ))}
                                  <td className="py-3 px-4 text-center font-bold text-sm align-middle text-gray-900">
                                    {grade.final !== null && grade.final !== undefined ? grade.final : '-'}
                                  </td>
                                  <td className="py-3 px-4 text-center align-middle">
                                    {allFilled ? (
                                      grade.final !== null && grade.final !== undefined && grade.final <= 74 ? (
                                        <span className="badge-danger">Failed</span>
                                      ) : (
                                        <span className="badge-success">Passed</span>
                                      )
                                    ) : (
                                      <span className="text-gray-400">-</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={3 + quartersToShow.length} className="text-center py-12 text-gray-500">
                                {students.length === 0 ? 'No students in this class.' : 'No students match your search.'}
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <Pagination
                      totalItems={filteredStudents.length}
                      pageSize={pageSize}
                      currentPage={page}
                      onPageChange={setPage}
                      onPageSizeChange={(v) => { setPageSize(v); setPage(1); }}
                      showRowsPerPage={false}
                    />
                  </>
                ) : !currentSubject ? (
                  <div className="text-center py-12 text-gray-500">
                    <Icon name="grades" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p>Please select a subject to view grades.</p>
                  </div>
                ) : null}
              </div>
            </div>
            )}
          </>
        )}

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
