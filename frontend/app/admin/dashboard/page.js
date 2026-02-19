'use client';

import { useEffect, useState } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Icon from '@/components/Icon';
import { useAuth } from '@/context/AuthContext';
import { studentAPI, staffAPI, classAPI, eventAPI, gradeAPI, attendanceAPI } from '@/utils/api';
import { ClassPerformanceChart, GradesChart, AttendancePieChart, AttendanceTrendChart, QuarterGradesChart } from '@/components/Charts';
import Loading from '@/components/Loading';
import Toast from '@/components/Toast';
import { GRADE_LEVELS, SECTIONS } from '@/utils/constants';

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

export default function AdminDashboard() {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [classes, setClasses] = useState([]);
  const [events, setEvents] = useState([]);
  const [grades, setGrades] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [gradeLevelFilter, setGradeLevelFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [quarterFilter, setQuarterFilter] = useState('all');
  const [attendanceFilter, setAttendanceFilter] = useState('week');
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [studentsRes, staffRes, classesRes, eventsRes, gradesRes, attendanceRes] = await Promise.all([
        studentAPI.getAll(),
        staffAPI.getAll(),
        classAPI.getAll(),
        eventAPI.getAll(),
        gradeAPI.getAll(),
        attendanceAPI.getAll(),
      ]);

      // Normalize students data
      const studentsList = (studentsRes.data || []).map(s => ({
        ...s,
        _id: s._id || s.id,
      }));
      setStudents(studentsList);

      // Normalize staff data
      const staffList = (staffRes.data || []).map(s => ({
        ...s,
        _id: s._id || s.id,
      }));
      setStaff(staffList);

      setClasses(classesRes.data || []);
      // Events: API returns array directly in response.data
      const eventsList = Array.isArray(eventsRes.data) ? eventsRes.data : (eventsRes.data?.data ?? []);
      setEvents(eventsList.map(e => ({ ...e, _id: e._id || e.id })));

      // Normalize grades data - handle studentId structure
      const gradesList = (gradesRes.data || []).map(g => {
        const normalized = { ...g };
        normalized._id = g._id || g.id;
        // Normalize studentId - handle object or ID
        if (g.studentId) {
          if (typeof g.studentId === 'object' && g.studentId !== null) {
            normalized.studentId = {
              ...g.studentId,
              _id: g.studentId._id || g.studentId.id,
              id: g.studentId._id || g.studentId.id,
            };
          } else {
            // If studentId is just an ID, try to find student data
            const student = studentsList.find(s => (s._id || s.id) === g.studentId);
            normalized.studentId = student || { _id: g.studentId, id: g.studentId };
          }
        }
        return normalized;
      });
      setGrades(gradesList);

      // Normalize attendance data - handle studentId structure
      const attendanceList = (attendanceRes.data || []).map(a => {
        const normalized = { ...a };
        normalized._id = a._id || a.id;
        // Normalize studentId - handle object or ID
        if (a.studentId) {
          if (typeof a.studentId === 'object' && a.studentId !== null) {
            normalized.studentId = {
              ...a.studentId,
              _id: a.studentId._id || a.studentId.id,
              id: a.studentId._id || a.studentId.id,
            };
          } else {
            // If studentId is just an ID, try to find student data
            const student = studentsList.find(s => (s._id || s.id) === a.studentId);
            normalized.studentId = student || { _id: a.studentId, id: a.studentId };
          }
        }
        return normalized;
      });
      setAttendance(attendanceList);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setToast({ isOpen: true, message: 'Failed to load dashboard data', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  // Apply all filters to grades
  const applyAllFilters = (gradesList) => {
    let filtered = [...gradesList];
    
    if (gradeLevelFilter !== 'all') {
      filtered = filtered.filter(g => {
        const student = typeof g.studentId === 'object' ? g.studentId : null;
        return student?.gradeLevel === gradeLevelFilter;
      });
    }
    
    if (sectionFilter !== 'all') {
      filtered = filtered.filter(g => {
        const student = typeof g.studentId === 'object' ? g.studentId : null;
        return student?.section === sectionFilter;
      });
    }
    
    if (subjectFilter !== 'all') {
      filtered = filtered.filter(g => 
        g.subject && g.subject.trim() === subjectFilter.trim()
      );
    }
    
    if (quarterFilter !== 'all') {
      filtered = filtered.filter(g => {
        const quarter = quarterFilter.toLowerCase();
        const quarterValue = Number(g[quarter]);
        return !isNaN(quarterValue) && quarterValue > 0;
      });
    }
    
    return filtered;
  };

  // Prepare class performance chart data
  const prepareClassPerformanceData = () => {
    let filteredGrades = applyAllFilters(grades);

    const gradeLevels = GRADE_LEVELS;
    const averages = gradeLevels.map(level => {
      const levelGrades = filteredGrades.filter(g => {
        const student = typeof g.studentId === 'object' ? g.studentId : null;
        return student?.gradeLevel === level;
      });
      if (levelGrades.length === 0) return 0;
      
      let total = 0;
      let count = 0;
      
      levelGrades.forEach(g => {
        if (quarterFilter === 'all') {
          const final = Number(g.final);
          if (!isNaN(final) && final > 0) {
            total += final;
            count++;
          }
        } else {
          const quarter = quarterFilter.toLowerCase();
          const quarterValue = Number(g[quarter]);
          if (!isNaN(quarterValue) && quarterValue > 0) {
            total += quarterValue;
            count++;
          }
        }
      });
      
      return count > 0 ? parseFloat((total / count).toFixed(1)) : 0;
    });

    return {
      labels: gradeLevels,
      values: averages,
    };
  };

  // Prepare attendance trend chart data (with grade/section filter)
  const prepareAttendanceTrendData = () => {
    const now = new Date();
    let startDate = new Date();
    
    if (attendanceFilter === 'week') {
      startDate.setDate(now.getDate() - 7);
    } else {
      startDate.setDate(now.getDate() - 30);
    }

    let filteredAttendance = attendance.filter(a => {
      if (!a.date) return false;
      const recordDate = new Date(a.date);
      return !isNaN(recordDate.getTime()) && recordDate >= startDate && recordDate <= now;
    });

    // Apply grade and section filters
    if (gradeLevelFilter !== 'all') {
      filteredAttendance = filteredAttendance.filter(a => {
        const student = typeof a.studentId === 'object' ? a.studentId : null;
        return student?.gradeLevel === gradeLevelFilter;
      });
    }
    
    if (sectionFilter !== 'all') {
      filteredAttendance = filteredAttendance.filter(a => {
        const student = typeof a.studentId === 'object' ? a.studentId : null;
        return student?.section === sectionFilter;
      });
    }

    // Calculate totals for pie chart
    const totals = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
    };

    filteredAttendance.forEach(a => {
      const status = a.status?.toLowerCase();
      if (status === 'present') {
        totals.present++;
      } else if (status === 'absent') {
        totals.absent++;
      } else if (status === 'late') {
        totals.late++;
      } else if (status === 'excused') {
        totals.excused++;
      }
    });

    return totals;
  };

  // Prepare grades by subject chart data
  const prepareGradesBySubjectData = () => {
    let filteredGrades = applyAllFilters(grades);

    // If subject filter is not 'all', only show that subject
    // Otherwise show all subjects
    const subjects = subjectFilter !== 'all' 
      ? [subjectFilter]
      : [...new Set(filteredGrades.map(g => g.subject).filter(Boolean))].sort();
    
    const averages = subjects.map(subject => {
      const subjectGrades = filteredGrades.filter(g => 
        g.subject && g.subject.trim() === subject.trim()
      );
      if (subjectGrades.length === 0) return 0;
      
      let total = 0;
      let count = 0;
      
      subjectGrades.forEach(g => {
        if (quarterFilter === 'all') {
          const final = Number(g.final);
          if (!isNaN(final) && final > 0) {
            total += final;
            count++;
          }
        } else {
          const quarter = quarterFilter.toLowerCase();
          const quarterValue = Number(g[quarter]);
          if (!isNaN(quarterValue) && quarterValue > 0) {
            total += quarterValue;
            count++;
          }
        }
      });
      
      return count > 0 ? parseFloat((total / count).toFixed(1)) : 0;
    });

    return {
      labels: subjects,
      values: averages,
    };
  };

  // Prepare quarter grades comparison data (aggregate by subject)
  const prepareQuarterGradesData = () => {
    const filteredGrades = applyAllFilters(grades);
    
    // Group by subject and calculate averages for each quarter
    const subjectMap = {};
    
    filteredGrades.forEach(grade => {
      const subject = grade.subject?.trim();
      if (!subject) return;
      
      if (!subjectMap[subject]) {
        subjectMap[subject] = {
          subject: subject,
          q1: [],
          q2: [],
          q3: [],
          q4: [],
        };
      }
      
      const q1 = Number(grade.q1);
      const q2 = Number(grade.q2);
      const q3 = Number(grade.q3);
      const q4 = Number(grade.q4);
      
      if (!isNaN(q1) && q1 > 0) subjectMap[subject].q1.push(q1);
      if (!isNaN(q2) && q2 > 0) subjectMap[subject].q2.push(q2);
      if (!isNaN(q3) && q3 > 0) subjectMap[subject].q3.push(q3);
      if (!isNaN(q4) && q4 > 0) subjectMap[subject].q4.push(q4);
    });
    
    // Convert to array with averaged values
    const aggregatedData = Object.values(subjectMap)
      .filter(subj => subj.q1.length > 0 || subj.q2.length > 0 || subj.q3.length > 0 || subj.q4.length > 0)
      .map(subj => ({
        subject: subj.subject,
        q1: subj.q1.length > 0 ? parseFloat((subj.q1.reduce((a, b) => a + b, 0) / subj.q1.length).toFixed(1)) : 0,
        q2: subj.q2.length > 0 ? parseFloat((subj.q2.reduce((a, b) => a + b, 0) / subj.q2.length).toFixed(1)) : 0,
        q3: subj.q3.length > 0 ? parseFloat((subj.q3.reduce((a, b) => a + b, 0) / subj.q3.length).toFixed(1)) : 0,
        q4: subj.q4.length > 0 ? parseFloat((subj.q4.reduce((a, b) => a + b, 0) / subj.q4.length).toFixed(1)) : 0,
      }))
      .sort((a, b) => a.subject.localeCompare(b.subject));
    
    return aggregatedData;
  };

  // Get available sections from students
  const getAvailableSections = () => {
    const sections = new Set();
    students.forEach(student => {
      if (student.section) sections.add(student.section);
    });
    return Array.from(sections).sort();
  };

  // Get available subjects from grades
  const getAvailableSubjects = () => {
    const subjects = new Set();
    grades.forEach(grade => {
      if (grade.subject) subjects.add(grade.subject);
    });
    return Array.from(subjects).sort();
  };

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <ModernSidebar menuItems={adminMenu} pageTitle="Admin Dashboard">
        {/* Greeting Banner */}
        <div className="bg-gradient-to-r from-indigo-600 to-blue-700 rounded-2xl p-8 mb-8 shadow-xl relative overflow-hidden">
          {/* School Logo Watermark */}
          <div className="absolute right-10 left-10 top-0 bottom-0 flex items-center justify-end opacity-[.50] pointer-events-none">
            <img 
              src="/znhslogo.png" 
              alt="ZNHS Logo" 
              className="w-[300%] h-[300%] object-contain translate-x-1/4 -rotate-12"
            />
          </div>
          
          <div className="relative z-10 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-white mb-2">
                {getGreeting()}, {user?.name?.split(' ')[0] || 'Admin'}! 👋
              </h1>
              <p className="text-indigo-100 text-lg">
                Managing excellence, one day at a time
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <Loading />
        ) : (
          <>
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-5">
              <div className="card">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Total Students</p>
                    <h2 className="text-2xl font-bold text-blue-600">{students.length}</h2>
                  </div>
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Icon name="users" className="w-5 h-5 text-blue-600" />
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Total Staff</p>
                    <h2 className="text-2xl font-bold text-green-600">{staff.length}</h2>
                  </div>
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <Icon name="teacher" className="w-5 h-5 text-green-600" />
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Total Classes</p>
                    <h2 className="text-2xl font-bold text-purple-600">{classes.length}</h2>
                  </div>
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Icon name="class" className="w-5 h-5 text-purple-600" />
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Active Events</p>
                    <h2 className="text-2xl font-bold text-orange-600">{events.length}</h2>
                  </div>
                  <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                    <Icon name="event" className="w-5 h-5 text-orange-600" />
                  </div>
                </div>
              </div>
            </div>

            {/* Global Filters */}
            <div className="card mb-5">
              <div className="flex items-center gap-2 flex-wrap">
                <label className="text-sm font-medium text-gray-700">Filters:</label>
                <select
                  value={gradeLevelFilter}
                  onChange={(e) => setGradeLevelFilter(e.target.value)}
                  className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Grade Levels</option>
                  {GRADE_LEVELS.map(level => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </select>
                <select
                  value={sectionFilter}
                  onChange={(e) => setSectionFilter(e.target.value)}
                  className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Sections</option>
                  {getAvailableSections().map(section => (
                    <option key={section} value={section}>{section}</option>
                  ))}
                </select>
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Subjects</option>
                  {getAvailableSubjects().map(subject => (
                    <option key={subject} value={subject}>{subject}</option>
                  ))}
                </select>
                <select
                  value={quarterFilter}
                  onChange={(e) => setQuarterFilter(e.target.value)}
                  className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Quarters</option>
                  <option value="q1">Q1</option>
                  <option value="q2">Q2</option>
                  <option value="q3">Q3</option>
                  <option value="q4">Q4</option>
                </select>
              </div>
            </div>

            {/* Charts */}
            <div className="grid lg:grid-cols-2 gap-4 mb-5">
              <div className="card">
                <h3 className="mb-3">Performance by Grade Level</h3>
                {grades.length > 0 && prepareClassPerformanceData().values.some(v => v > 0) ? (
                  <ClassPerformanceChart data={prepareClassPerformanceData()} />
                ) : (
                  <div className="h-64 flex items-center justify-center text-gray-500">
                    <p>No grades data available</p>
                  </div>
                )}
              </div>

              <div className="card">
                <h3 className="mb-3">Average Grades by Subject</h3>
                {grades.length > 0 && prepareGradesBySubjectData().labels.length > 0 ? (
                  <GradesChart data={prepareGradesBySubjectData()} />
                ) : (
                  <div className="h-64 flex items-center justify-center text-gray-500">
                    <p>No grades data available</p>
                  </div>
                )}
              </div>
            </div>

            {/* Additional Charts */}
            <div className="grid lg:grid-cols-2 gap-4 mb-5">
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <h3>Attendance Overview</h3>
                  <select
                    value={attendanceFilter}
                    onChange={(e) => setAttendanceFilter(e.target.value)}
                    className="text-xs px-3 py-1.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="week">Last 7 Days</option>
                    <option value="month">Last 30 Days</option>
                  </select>
                </div>
                {attendance.length > 0 ? (
                  <AttendancePieChart data={prepareAttendanceTrendData()} />
                ) : (
                  <div className="h-64 flex items-center justify-center text-gray-500">
                    <p>No attendance data available</p>
                  </div>
                )}
              </div>

              <div className="card">
                <h3 className="mb-3">Quarter Grades Comparison</h3>
                {grades.length > 0 && prepareQuarterGradesData().length > 0 ? (
                  <QuarterGradesChart data={prepareQuarterGradesData()} />
                ) : (
                  <div className="h-80 flex items-center justify-center text-gray-500">
                    <p>No grades data available</p>
                  </div>
                )}
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-4 mb-5">
              {/* Recent Students */}
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <h3>Recent Students</h3>
                  <a href="/admin/students" className="text-xs text-blue-600 hover:text-blue-700">View All</a>
                </div>
                <div className="space-y-2">
                  {students.slice(0, 5).map((student) => (
                    <div key={student._id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="text-sm font-medium">{student.name}</p>
                        <p className="text-xs text-gray-600">{student.gradeLevel} - {student.section}</p>
                      </div>
                      <span className="badge-info text-xs">{student.idNumber}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Upcoming / Posted Events */}
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <h3>Posted Events</h3>
                  <a href="/admin/events" className="text-xs text-blue-600 hover:text-blue-700">View All</a>
                </div>
                {events.length > 0 ? (
                  <div className="space-y-2">
                    {events.slice(0, 5).map((event) => (
                      <div key={event._id} className="flex gap-3 p-3 bg-gray-50 rounded-lg">
                        <div className="w-8 h-8 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                          <Icon name="event" className="w-4 h-4 text-orange-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-semibold truncate">{event.title}</h4>
                          <p className="text-xs text-gray-600 line-clamp-2">{event.description}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            {event.date ? new Date(event.date).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 text-center py-4">No events yet. <a href="/admin/events" className="text-blue-600 hover:underline">Create one</a></p>
                )}
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              {/* Staff Overview */}
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <h3>Staff Overview</h3>
                  <a href="/admin/staff" className="text-xs text-blue-600 hover:text-blue-700">View All</a>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <span className="text-sm font-medium">Teachers</span>
                    <span className="text-xl font-bold text-blue-600">
                      {staff.filter((s) => s.role === 'teacher').length}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                    <span className="text-sm font-medium">Administrators</span>
                    <span className="text-xl font-bold text-purple-600">
                      {staff.filter((s) => s.role === 'admin').length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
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
