'use client';

import { useEffect, useState, useMemo } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Icon from '@/components/Icon';
import { useAuth } from '@/context/AuthContext';
import { gradeAPI, classAPI } from '@/utils/api';
import { exportToCSV, exportToPDF } from '@/utils/exportUtils';
import Loading from '@/components/Loading';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';

const studentMenu = [
  { label: 'Dashboard', href: '/student/dashboard', iconName: 'dashboard' },
  { label: 'Grades', href: '/student/grades', iconName: 'grades' },
  { label: 'Learning Material', href: '/student/subjects', iconName: 'book' },
  { label: 'Attendance', href: '/student/attendance', iconName: 'calendar' },
  { label: 'Announcements', href: '/student/announcements', iconName: 'announcement' },
  { label: 'Profile', href: '/student/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function StudentGrades() {
  const { user } = useAuth();
  const [allSubjects, setAllSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('subject');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [quarterFilter, setQuarterFilter] = useState('all'); // 'all' | 'q1' | 'q2' | 'q3' | 'q4'

  useEffect(() => {
    if (user) {
      fetchGradesAndSubjects();
    }
  }, [user]);

  const fetchGradesAndSubjects = async () => {
    try {
      // Fetch student's class to get all subjects
      let subjectsWithTeachers = [];
      let classData = null;
      
      // Try to get class by classId first
      if (user.classId) {
        try {
          const response = await classAPI.getById(user.classId);
          classData = response?.data;
        } catch (error) {
          console.error('Error fetching class by ID:', error);
        }
      }
      
      // If no class found by ID, try to find by gradeLevel and section
      if (!classData && user.gradeLevel && user.section) {
        try {
          const response = await classAPI.getAll();
          const allClasses = response?.data || [];
          if (Array.isArray(allClasses) && allClasses.length > 0) {
            classData = allClasses.find(
              (c) => c.gradeLevel === user.gradeLevel && c.section === user.section
            );
            console.log('Found class by gradeLevel/section:', classData);
          }
        } catch (error) {
          console.error('Error fetching classes:', error);
        }
      }
      
      // Extract subjects from class data
      if (classData) {
        console.log('Class data received:', classData);
        console.log('Class teachers:', classData.teachers);
        
        // Handle different response structures
        const teachers = classData.teachers || classData.data?.teachers || [];
        
        if (Array.isArray(teachers) && teachers.length > 0) {
          // Map all subjects from class, even if no grades exist yet
          subjectsWithTeachers = teachers
            .filter(t => t && t.subject) // Filter out any null/undefined subjects
            .map(t => ({
              subject: t.subject,
              teacherName: t.teacherId?.name || t.teacher?.name || 'N/A',
              teacherId: t.teacherId?._id || t.teacherId || t.teacher?._id || t.teacher,
              q1: null,
              q2: null,
              q3: null,
              q4: null,
              final: null,
              _id: null, // No grade record yet
            }));
          
          console.log('Subjects with teachers mapped:', subjectsWithTeachers.length, subjectsWithTeachers);
        } else {
          console.warn('No teachers found in class data:', classData);
        }
      } else {
        console.warn('No class data found. User classId:', user.classId, 'GradeLevel:', user.gradeLevel, 'Section:', user.section);
      }

      // Fetch existing grades (if any)
      let gradesData = [];
      try {
        const response = await gradeAPI.getAll({ studentId: user._id });
        gradesData = response?.data || [];
      } catch (error) {
        console.error('Error fetching grades:', error);
        // Continue even if grades fetch fails - we still want to show subjects
      }
      
      // Merge subjects with grades - ensure all subjects are displayed
      const merged = subjectsWithTeachers.map(subject => {
        const existingGrade = gradesData.find(g => g.subject === subject.subject);
        if (existingGrade) {
          // Subject has grades - merge grade data
          return {
            ...subject,
            ...existingGrade,
          };
        }
        // Subject has no grades yet - return subject with null values
        return {
          ...subject,
          q1: null,
          q2: null,
          q3: null,
          q4: null,
          final: null,
        };
      });

      // Add any grades that don't match a subject from class (fallback for edge cases)
      if (gradesData && Array.isArray(gradesData)) {
        gradesData.forEach(grade => {
          if (!merged.find(m => m.subject === grade.subject)) {
            merged.push({
              subject: grade.subject,
              teacherName: grade.createdBy?.name || 'N/A',
              teacherId: grade.createdBy?._id,
              q1: grade.q1 || null,
              q2: grade.q2 || null,
              q3: grade.q3 || null,
              q4: grade.q4 || null,
              final: grade.final || null,
              ...grade,
            });
          }
        });
      }

      // Ensure we always have subjects to display
      // If merged is empty but we have subjectsWithTeachers, use subjectsWithTeachers
      // Otherwise use merged (which might include fallback grades)
      const finalSubjects = merged.length > 0 ? merged : subjectsWithTeachers;
      
      console.log('Final subjects to display:', finalSubjects.length, finalSubjects);
      setAllSubjects(finalSubjects);
    } catch (error) {
      console.error('Error fetching grades:', error);
      // Even on error, try to show subjects if we have them
      setAllSubjects([]);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    const exportData = allSubjects.map(item => ({
      Subject: item.subject,
      Teacher: item.teacherName,
      'Quarter 1': item.q1 || '-',
      'Quarter 2': item.q2 || '-',
      'Quarter 3': item.q3 || '-',
      'Quarter 4': item.q4 || '-',
      'Final Grade': item.final || '-',
    }));
    exportToCSV(exportData, `grades-${user.name}`);
  };

  const handleExportPDF = () => {
    exportToPDF(allSubjects, user.name, 'Grades Report');
  };

  // Helper to check if all quarters are filled
  const areAllQuartersFilled = (grade) => {
    return grade?.q1 !== null && grade?.q1 !== undefined &&
           grade?.q2 !== null && grade?.q2 !== undefined &&
           grade?.q3 !== null && grade?.q3 !== undefined &&
           grade?.q4 !== null && grade?.q4 !== undefined;
  };

  const filteredSubjects = useMemo(() => {
    let list = [...allSubjects];
    
    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(
        (s) =>
          (s.subject && s.subject.toLowerCase().includes(q)) ||
          (s.teacherName && s.teacherName.toLowerCase().includes(q))
      );
    }
    
    // Sort
    list.sort((a, b) => {
      let aVal, bVal;
      if (sortBy === 'subject') {
        aVal = (a.subject || '').toLowerCase();
        bVal = (b.subject || '').toLowerCase();
      } else if (sortBy === 'teacher') {
        aVal = (a.teacherName || '').toLowerCase();
        bVal = (b.teacherName || '').toLowerCase();
      } else if (sortBy === 'final') {
        aVal = a.final != null ? Number(a.final) : -1;
        bVal = b.final != null ? Number(b.final) : -1;
      } else {
        return 0;
      }
      return sortOrder === 'asc' ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : (bVal < aVal ? -1 : bVal > aVal ? 1 : 0);
    });
    
    return list;
  }, [allSubjects, search, sortBy, sortOrder]);

  const quartersToShow = quarterFilter === 'all' ? ['q1', 'q2', 'q3', 'q4'] : [quarterFilter];

  const paginatedSubjects = useMemo(
    () => filteredSubjects.slice((page - 1) * pageSize, page * pageSize),
    [filteredSubjects, page, pageSize]
  );

  useEffect(() => {
    setPage(1);
  }, [filteredSubjects.length]);

  const clearFilters = () => {
    setSearch('');
    setQuarterFilter('all');
    setPage(1);
  };

  return (
    <ProtectedRoute allowedRoles={['student']}>
      <ModernSidebar menuItems={studentMenu} pageTitle="My Grades">
        {loading ? (
          <Loading />
        ) : (
          <>
            {/* Export buttons outside container */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div className="flex gap-2">
                <button onClick={handleExportCSV} className="btn-secondary flex items-center gap-2">
                  <Icon name="download" className="w-4 h-4" />
                  CSV
                </button>
                <button onClick={handleExportPDF} className="btn-primary flex items-center gap-2">
                  <Icon name="download" className="w-4 h-4" />
                  PDF
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {/* Toolbar: search, sort, quarter filter, clear, rows */}
              <div className="p-4 border-b border-gray-200 bg-gray-50/60">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="input-field py-2 text-sm"
                      placeholder="Search by subject or teacher..."
                    />
                  </div>
                  <div className="w-36">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="input-field py-2 text-sm"
                    >
                      <option value="subject">Subject</option>
                      <option value="teacher">Teacher</option>
                      <option value="final">Final Grade</option>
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

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80">
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Teacher</th>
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
                    {paginatedSubjects.length > 0 ? (
                      paginatedSubjects.map((item, index) => {
                        const allFilled = areAllQuartersFilled(item);
                        return (
                          <tr key={item._id || `subject-${index}`} className="hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-4 font-medium text-gray-900">{item.subject}</td>
                            <td className="py-3 px-4 text-sm text-gray-700">{item.teacherName}</td>
                            {quartersToShow.map((q) => (
                              <td key={q} className="py-3 px-4 text-center text-sm text-gray-700">
                                {item[q] != null && item[q] !== '' ? item[q] : '-'}
                              </td>
                            ))}
                            <td className="py-3 px-4 text-center text-sm font-bold text-gray-900">
                              {item.final !== null && item.final !== undefined ? item.final : '-'}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {allFilled ? (
                                item.final >= 75 ? (
                                  <span className="badge-success">Passed</span>
                                ) : (
                                  <span className="badge-danger">Failed</span>
                                )
                              ) : (
                                <span>-</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={3 + quartersToShow.length} className="text-center py-12 text-gray-500">
                          {allSubjects.length === 0 
                            ? (!user?.classId && (!user?.gradeLevel || !user?.section)
                                ? 'Please contact admin to assign you to a class.'
                                : 'No subjects assigned to your class yet. Please contact your teacher or admin.')
                            : 'No subjects match your search.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              {filteredSubjects.length > 0 && (
                <Pagination
                  totalItems={filteredSubjects.length}
                  pageSize={pageSize}
                  currentPage={page}
                  onPageChange={setPage}
                  onPageSizeChange={(v) => { setPageSize(v); setPage(1); }}
                  showRowsPerPage={false}
                />
              )}
            </div>
          </>
        )}
      </ModernSidebar>
    </ProtectedRoute>
  );
}
