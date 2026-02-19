'use client';

import { useEffect, useState, useMemo } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import { gradeAPI, classAPI } from '@/utils/api';
import Loading from '@/components/Loading';
import { GRADE_LEVELS, SECTIONS_BY_GRADE } from '@/utils/constants';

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

export default function AdminGrades() {
  const [classes, setClasses] = useState([]);
  const [selectedGradeLevel, setSelectedGradeLevel] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [students, setStudents] = useState([]);
  const [grades, setGrades] = useState({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [quarterFilter, setQuarterFilter] = useState('all'); // 'all' | 'q1' | 'q2' | 'q3' | 'q4'

  // Find class based on gradeLevel + section
  const selectedClass = useMemo(() => {
    if (!selectedGradeLevel || !selectedSection || !classes.length) return null;
    const found = classes.find((c) => {
      return c.gradeLevel === selectedGradeLevel && c.section === selectedSection;
    });
    return found ? (found._id || found.id) : null;
  }, [selectedGradeLevel, selectedSection, classes]);

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      fetchStudents();
    } else {
      setStudents([]);
      setSelectedSubject('');
    }
  }, [selectedClass]);

  useEffect(() => {
    if (selectedClass && selectedSubject) {
      fetchGrades();
    } else {
      setGrades({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClass, selectedSubject, students.length]);

  const fetchClasses = async () => {
    try {
      const { data } = await classAPI.getAll();
      const classesList = data || [];
      setClasses(classesList);
      // Auto-select first class if available
      if (classesList.length > 0 && !selectedGradeLevel) {
        const firstClass = classesList[0];
        setSelectedGradeLevel(firstClass.gradeLevel || '');
        setSelectedSection(firstClass.section || '');
      }
    } catch (error) {
      console.error('Error fetching classes:', error);
      setToast({ isOpen: true, message: 'Failed to fetch classes', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      if (!selectedClass) {
        setStudents([]);
        return;
      }
      const classData = await classAPI.getById(selectedClass);
      // Normalize student IDs
      const studentsList = (classData.data?.students || []).map(s => ({
        ...s,
        _id: s._id || s.id,
      }));
      setStudents(studentsList);
    } catch (error) {
      console.error('Error fetching students:', error);
      setToast({ isOpen: true, message: 'Failed to fetch students', type: 'error' });
      setStudents([]);
    }
  };

  const fetchGrades = async () => {
    try {
      if (!selectedSubject) {
        setGrades({});
        return;
      }

      const gradesData = {};
      for (const student of students) {
        const studentGrades = await gradeAPI.getAll({ 
          studentId: student._id, 
          subject: selectedSubject,
          schoolYear: '2024-2025' 
        });
        
        if (studentGrades.data.length > 0) {
          const gradeRecord = studentGrades.data[0];
          // Recalculate final if all quarters are filled
          const q1 = Number(gradeRecord.q1);
          const q2 = Number(gradeRecord.q2);
          const q3 = Number(gradeRecord.q3);
          const q4 = Number(gradeRecord.q4);
          
          const allValid = [q1, q2, q3, q4].every(q => !isNaN(q) && q !== null && q !== undefined);
          
          if (allValid) {
            const average = (q1 + q2 + q3 + q4) / 4;
            gradeRecord.final = Math.round(average);
          } else {
            gradeRecord.final = null;
          }
          
          gradesData[student._id] = gradeRecord;
        } else {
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
      console.error('Error fetching grades:', error);
      setToast({ isOpen: true, message: 'Failed to load grades', type: 'error' });
    }
  };

  const selectedClassName = useMemo(() => {
    if (!selectedGradeLevel || !selectedSection) return '';
    return `${selectedGradeLevel} - ${selectedSection}`;
  }, [selectedGradeLevel, selectedSection]);

  const availableSubjects = useMemo(() => {
    if (!selectedClass || !classes.length) return [];
    const found = classes.find((c) => {
      const cId = c._id || c.id;
      return cId === selectedClass || String(cId) === String(selectedClass);
    });
    if (!found || !found.teachers) return [];
    const subjects = new Set();
    found.teachers.forEach((t) => {
      if (t.subject) subjects.add(t.subject);
    });
    return Array.from(subjects).sort();
  }, [selectedClass, classes]);

  const availableSections = useMemo(() => {
    if (!selectedGradeLevel) return [];
    return SECTIONS_BY_GRADE[selectedGradeLevel] || [];
  }, [selectedGradeLevel]);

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
    // Note: Don't clear grade level/section/subject - those are main filters, not search filters
  };

  const quartersToShow = quarterFilter === 'all' ? ['q1', 'q2', 'q3', 'q4'] : [quarterFilter];

  const areAllQuartersFilled = (grade) => {
    return grade?.q1 !== null && grade?.q1 !== undefined &&
           grade?.q2 !== null && grade?.q2 !== undefined &&
           grade?.q3 !== null && grade?.q3 !== undefined &&
           grade?.q4 !== null && grade?.q4 !== undefined;
  };

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <ModernSidebar menuItems={adminMenu} pageTitle="View Grades">
        {loading ? (
          <Loading />
        ) : classes.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Icon name="class" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p>No classes found. Please create classes first.</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            {/* Row 1: Class title */}
            {selectedGradeLevel && selectedSection && (
              <div className="px-4 pt-4 pb-2 border-b border-gray-200 bg-gray-50/60">
                <h3 className="text-2xl font-bold text-gray-900">
                  {selectedClassName}
                  {selectedSubject && ` | ${selectedSubject}`}
                </h3>
              </div>
            )}

            {/* Row 2: Grade Level, Section, and Subject Selection */}
            <div className="p-4 border-b border-gray-200 bg-gray-50/60">
              <div className="grid grid-cols-3 gap-3 max-w-full">
                <select
                  value={selectedGradeLevel}
                  onChange={(e) => {
                    setSelectedGradeLevel(e.target.value);
                    setSelectedSection('');
                    setSelectedSubject('');
                  }}
                  className="input-field py-2 text-sm w-full min-w-0"
                >
                  <option value="">Grade Level</option>
                  {GRADE_LEVELS.map((grade) => (
                    <option key={grade} value={grade}>{grade}</option>
                  ))}
                </select>
                <select
                  value={selectedSection}
                  onChange={(e) => {
                    setSelectedSection(e.target.value);
                    setSelectedSubject('');
                  }}
                  className="input-field py-2 text-sm w-full min-w-0"
                  disabled={!selectedGradeLevel}
                >
                  <option value="">Section</option>
                  {availableSections.map((section) => (
                    <option key={section} value={section}>{section}</option>
                  ))}
                </select>
                {selectedClass && availableSubjects.length > 0 && (
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="input-field py-2 text-sm w-full min-w-0"
                  >
                    <option value="">Subject</option>
                    {availableSubjects.map((subj) => (
                      <option key={subj} value={subj}>{subj}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Gradebook Table - toolbar (search, sort, rows) + table */}
            <div className="p-4">
              {selectedGradeLevel && selectedSection && selectedSubject ? (
                <>
                  {/* Toolbar: search, sort, rows */}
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
                                    <span className="text-sm text-gray-700">
                                      {grade[quarter] != null && grade[quarter] !== '' ? grade[quarter] : '-'}
                                    </span>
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
              ) : !selectedGradeLevel || !selectedSection ? (
                <div className="text-center py-12 text-gray-500">
                  <Icon name="class" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p>Please select grade level and section to view grades.</p>
                </div>
              ) : !selectedSubject ? (
                <div className="text-center py-12 text-gray-500">
                  <Icon name="grades" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p>Please select a subject to view grades.</p>
                </div>
              ) : null}
            </div>
          </div>
        )}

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
