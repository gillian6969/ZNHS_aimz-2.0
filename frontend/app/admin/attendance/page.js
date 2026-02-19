'use client';

import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import Pagination from '@/components/Pagination';
import { attendanceAPI, classAPI, studentAPI } from '@/utils/api';
import Loading from '@/components/Loading';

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

export default function AdminAttendance() {
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [classData, setClassData] = useState(null);
  const [students, setStudents] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);
  const [subjectDropdownOpen, setSubjectDropdownOpen] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [viewDate, setViewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyStudent, setHistoryStudent] = useState(null);
  const [historyView, setHistoryView] = useState('calendar'); // 'calendar' | 'table'
  const [historyMonth, setHistoryMonth] = useState(() => new Date());
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');
  const [exportLoading, setExportLoading] = useState(false);
  const dateInputRef = useRef(null);
  const sortDropdownRef = useRef(null);
  const classDropdownRef = useRef(null);
  const subjectDropdownRef = useRef(null);
  const historyMonthInputRef = useRef(null);
  const historyFetchSeqRef = useRef(0);

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      fetchStudents();
    }
  }, [selectedClass]);

  useEffect(() => {
    if (selectedClass && viewDate) {
      fetchAttendanceForRange();
    }
  }, [selectedClass, viewDate, selectedSubject]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) setSortDropdownOpen(false);
      if (classDropdownRef.current && !classDropdownRef.current.contains(e.target)) setClassDropdownOpen(false);
      if (subjectDropdownRef.current && !subjectDropdownRef.current.contains(e.target)) setSubjectDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const clearFilters = () => {
    setSearch('');
    setSelectedSubject('');
    setPage(1);
    setSearchOpen(false);
    setSortDropdownOpen(false);
    setClassDropdownOpen(false);
    setSubjectDropdownOpen(false);
  };

  const selectedClassName = useMemo(() => {
    if (!selectedClass || !classes || classes.length === 0) return '';
    const found = classes.find((c) => {
      const cId = c._id || c.id;
      return cId === selectedClass || String(cId) === String(selectedClass);
    });
    if (found) {
      const name = found.className || found.name;
      if (name) return name;
      const gradeSection = `${found.gradeLevel || ''} - ${found.section || ''}`.trim();
      if (gradeSection && gradeSection !== ' - ') return gradeSection;
    }
    return '';
  }, [selectedClass, classes]);

  const fetchClasses = async () => {
    try {
      const { data } = await classAPI.getAll();
      const classesList = data || [];
      setClasses(classesList);
      if (classesList.length > 0 && !selectedClass) {
        setSelectedClass(classesList[0]._id);
      }
    } catch (error) {
      console.error('Error fetching classes:', error);
      setToast({ isOpen: true, message: 'Failed to fetch classes.', type: 'error' });
      setClasses([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const classDataRes = await classAPI.getById(selectedClass);
      const data = classDataRes.data;
      setClassData(data);
      setStudents(data.students || []);
      // Reset subject when class changes
      setSelectedSubject('');
    } catch (error) {
      console.error('Error fetching students:', error);
      setToast({ isOpen: true, message: 'Failed to fetch students.', type: 'error' });
      setStudents([]);
      setClassData(null);
    }
  };

  const availableSubjects = useMemo(() => {
    if (!classData?.teachers) return [];
    const subjects = new Set();
    classData.teachers.forEach((t) => {
      if (t.subject) subjects.add(t.subject);
    });
    return Array.from(subjects).sort();
  }, [classData]);

  const subjectTeacherName = useMemo(() => {
    if (!classData?.teachers || !selectedSubject) return '';
    const teacherRecord = classData.teachers.find((t) => t.subject === selectedSubject);
    if (!teacherRecord) return '';
    const teacher = teacherRecord.teacherId;
    if (typeof teacher === 'object' && teacher?.name) {
      return teacher.name;
    }
    return '';
  }, [classData, selectedSubject]);

  const buildDateRange = useCallback(() => {
    if (!viewDate) return [];
    const base = new Date(viewDate + 'T12:00:00');
    const days = [];
    
    // Always week view: Start from Monday of the week containing viewDate
    const dayOfWeek = base.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(base);
    monday.setDate(base.getDate() + mondayOffset);
    monday.setHours(12, 0, 0, 0);
    
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      days.push(d.toISOString().split('T')[0]);
    }
    return days;
  }, [viewDate]);

  const fetchAttendanceForRange = async () => {
    try {
      if (!selectedClass || !viewDate) return;
      
      const dateRange = buildDateRange();
      if (dateRange.length === 0) return;
      
      const start = new Date(dateRange[0] + 'T00:00:00.000Z');
      const end = new Date(dateRange[dateRange.length - 1] + 'T23:59:59.999Z');
      
      const params = {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };
      // Normalize subject: trim whitespace to ensure consistent matching
      if (selectedSubject && selectedSubject.trim() !== '') {
        params.subject = selectedSubject.trim();
      }
      
      const res = await attendanceAPI.getAll(params);
      
      const allRecords = Array.isArray(res.data) ? res.data : [];
      const studentIdSet = new Set(students.map((s) => s._id));
      
      // Filter records for students in selected class
      const filtered = allRecords.filter((rec) => {
        const stu = rec.studentId || rec.Student;
        const stuId = typeof rec.studentId === 'string' ? rec.studentId : stu?._id || stu?.id;
        return stuId && studentIdSet.has(stuId);
      });
      
      setAttendanceRecords(filtered);
    } catch (error) {
      console.error('Error fetching attendance:', error);
      setToast({ isOpen: true, message: 'Failed to fetch attendance records.', type: 'error' });
      setAttendanceRecords([]);
    }
  };

  const toYmdFromAnyDate = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const dateRange = useMemo(() => buildDateRange(), [buildDateRange]);

  const attendanceByStudentAndDate = useMemo(() => {
    const map = {};
    for (const rec of attendanceRecords) {
      const stu = rec.studentId || rec.Student;
      const stuId = typeof rec.studentId === 'string' ? rec.studentId : stu?._id || stu?.id;
      if (!stuId) continue;
      const ymd = toYmdFromAnyDate(rec.date);
      if (!ymd) continue;
      
      // CRITICAL: Only include records that match the selected subject
      // This prevents mixing attendance from different subjects
      const recordSubject = rec.subject ? rec.subject.trim() : '';
      const selectedSubjectNormalized = selectedSubject ? selectedSubject.trim() : '';
      
      // If a subject is selected, only include records matching that subject
      if (selectedSubjectNormalized && recordSubject !== selectedSubjectNormalized) {
        continue; // Skip records from other subjects
      }
      
      if (!map[stuId]) map[stuId] = {};
      // If multiple records exist for same student+date+subject, use the most recent one
      // (shouldn't happen if backend is correct, but safety check)
      if (!map[stuId][ymd] || (rec.subject && rec.subject.trim() === selectedSubjectNormalized)) {
        map[stuId][ymd] = rec.status || '';
      }
    }
    return map;
  }, [attendanceRecords, selectedSubject]);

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

  const getStatusIcon = (status) => {
    if (!status) return <span className="text-gray-300">-</span>;
    switch (status) {
      case 'present': return <span className="text-green-600 font-semibold">✓</span>;
      case 'absent': return <span className="text-red-600 font-semibold">×</span>;
      case 'late': return <span className="text-amber-600 font-semibold">⊙</span>;
      case 'excused': return <span className="text-blue-600 font-semibold">H</span>;
      default: return <span className="text-gray-300">-</span>;
    }
  };

  const getStatusBadge = (status) => {
    if (!status) return <span className="text-gray-400 text-xs">-</span>;
    const classes = {
      present: 'bg-green-50 text-green-700 ring-1 ring-green-200',
      absent: 'bg-red-50 text-red-700 ring-1 ring-red-200',
      late: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
      excused: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
    };
    return (
      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${classes[status] || 'bg-gray-50 text-gray-700'}`}>
        {status}
      </span>
    );
  };

  const changeDateByDays = (delta) => {
    setViewDate((prev) => {
      const base = prev || new Date().toISOString().split('T')[0];
      const d = new Date(base + 'T12:00:00');
      d.setDate(d.getDate() + delta);
      return d.toISOString().split('T')[0];
    });
  };

  const goPrevDay = () => changeDateByDays(-1);
  const goNextDay = () => changeDateByDays(1);
  const goPrevWeek = () => changeDateByDays(-7);
  const goNextWeek = () => changeDateByDays(7);

  const openCalendar = () => {
    const el = dateInputRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      el.showPicker();
      return;
    }
    el.focus();
    el.click();
  };

  const formatDateHeader = (ymd) => {
    const d = new Date(ymd + 'T12:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const viewTitle = useMemo(() => {
    if (!viewDate || dateRange.length === 0) return '';
    const start = new Date(dateRange[0] + 'T12:00:00');
    const end = new Date(dateRange[dateRange.length - 1] + 'T12:00:00');
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }, [viewDate, dateRange]);

  const formatLongDateUtc = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  };

  const monthLabel = useMemo(() => {
    const d = historyMonth instanceof Date ? historyMonth : new Date(historyMonth);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  }, [historyMonth]);

  const monthKey = useMemo(() => {
    const d = historyMonth instanceof Date ? historyMonth : new Date(historyMonth);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [historyMonth]);

  const fetchStudentHistoryForMonth = useCallback(async (studentId, monthDate) => {
    if (!studentId) return;
    const seq = ++historyFetchSeqRef.current;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const d = monthDate instanceof Date ? monthDate : new Date(monthDate);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const start = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
      
      // CRITICAL: Filter by selected subject - only show attendance for the selected subject
      const params = {
        studentId,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };
      
      // Normalize subject: trim whitespace to ensure consistent matching
      if (selectedSubject && selectedSubject.trim() !== '') {
        params.subject = selectedSubject.trim();
      }
      
      const res = await attendanceAPI.getAll(params);
      if (seq !== historyFetchSeqRef.current) return;
      const list = Array.isArray(res.data) ? res.data : [];
      
      // Additional client-side filtering by subject (safety check)
      const normalizedSubject = selectedSubject ? selectedSubject.trim() : '';
      const filtered = normalizedSubject 
        ? list.filter(rec => {
            const recordSubject = rec.subject ? rec.subject.trim() : '';
            return recordSubject === normalizedSubject;
          })
        : list;
      
      setHistoryRecords(filtered);
    } catch (err) {
      if (seq !== historyFetchSeqRef.current) return;
      setHistoryRecords([]);
      setHistoryError(err?.response?.data?.message || err?.message || 'Failed to load attendance history.');
    } finally {
      if (seq !== historyFetchSeqRef.current) return;
      setHistoryLoading(false);
    }
  }, [selectedSubject]);

  useEffect(() => {
    if (!historyModalOpen || !historyStudent?._id) return;
    fetchStudentHistoryForMonth(historyStudent._id, historyMonth);
  }, [historyModalOpen, historyStudent?._id, historyMonth, selectedSubject, fetchStudentHistoryForMonth]);

  useEffect(() => {
    if (!historyModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setHistoryModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyModalOpen]);

  const openStudentHistory = (student) => {
    setHistoryStudent(student);
    setHistoryView('calendar');
    const base = viewDate || new Date().toISOString().split('T')[0];
    setHistoryMonth(new Date(`${base}T12:00:00.000Z`));
    setHistoryModalOpen(true);
  };

  const closeStudentHistory = () => {
    setHistoryModalOpen(false);
    setHistoryStudent(null);
    setHistoryRecords([]);
    setHistoryLoading(false);
    setHistoryError('');
  };

  const changeHistoryMonthBy = (deltaMonths) => {
    setHistoryMonth((prev) => {
      const d = prev instanceof Date ? new Date(prev) : new Date(prev);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      return new Date(Date.UTC(y, m + deltaMonths, 1, 12, 0, 0, 0));
    });
  };

  const calendarDays = useMemo(() => {
    const d = historyMonth instanceof Date ? historyMonth : new Date(historyMonth);
    if (Number.isNaN(d.getTime())) return [];
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const first = new Date(Date.UTC(y, m, 1, 12, 0, 0, 0));
    const firstDowSunday0 = first.getUTCDay();
    const firstDowMon0 = (firstDowSunday0 + 6) % 7;
    const gridStart = new Date(Date.UTC(y, m, 1 - firstDowMon0, 12, 0, 0, 0));
    const days = [];
    for (let i = 0; i < 42; i++) {
      const cur = new Date(gridStart);
      cur.setUTCDate(gridStart.getUTCDate() + i);
      days.push(cur);
    }
    return days;
  }, [historyMonth]);

  const recordByYmd = useMemo(() => {
    const map = {};
    for (const rec of historyRecords) {
      const ymd = toYmdFromAnyDate(rec?.date);
      if (!ymd) continue;
      map[ymd] = rec;
    }
    return map;
  }, [historyRecords]);

  const monthStats = useMemo(() => {
    const counts = { total: 0, present: 0, absent: 0, late: 0, excused: 0 };
    for (const rec of historyRecords) {
      const s = rec?.status;
      if (!s) continue;
      counts.total += 1;
      if (counts[s] !== undefined) counts[s] += 1;
    }
    return counts;
  }, [historyRecords]);

  const statusPillClass = (status) => {
    switch (status) {
      case 'present': return 'bg-green-50 text-green-700 ring-1 ring-green-200';
      case 'absent': return 'bg-red-50 text-red-700 ring-1 ring-red-200';
      case 'late': return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200';
      case 'excused': return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200';
      default: return 'bg-gray-50 text-gray-700 ring-1 ring-gray-200';
    }
  };

  const buildDateRangeArray = (startYmd, endYmd) => {
    if (!startYmd || !endYmd) return [];
    const start = new Date(startYmd + 'T12:00:00Z');
    const end = new Date(endYmd + 'T12:00:00Z');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return [];
    const days = [];
    const cur = new Date(start);
    while (cur <= end) {
      days.push(cur.toISOString().split('T')[0]);
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return days;
  };

  const closeExportModal = () => {
    setExportModalOpen(false);
    setExportStartDate('');
    setExportEndDate('');
    setExportLoading(false);
  };

  const handleExport = async (e) => {
    e.preventDefault();
    if (!selectedClass) {
      setToast({ isOpen: true, message: 'Please select a class first.', type: 'error' });
      return;
    }
    if (!exportStartDate || !exportEndDate) {
      setToast({ isOpen: true, message: 'Please select both start and end date.', type: 'error' });
      return;
    }
    const days = buildDateRangeArray(exportStartDate, exportEndDate);
    if (!days.length) {
      setToast({ isOpen: true, message: 'Invalid date range. Start date must be before or equal to end date.', type: 'error' });
      return;
    }

    try {
      setExportLoading(true);
      const start = new Date(exportStartDate + 'T00:00:00.000Z');
      const end = new Date(exportEndDate + 'T23:59:59.999Z');
      const params = {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      };
      if (selectedSubject) {
        params.subject = selectedSubject;
      }
      const res = await attendanceAPI.getAll(params);
      const allRecords = Array.isArray(res.data) ? res.data : [];

      const studentIdSet = new Set(students.map((s) => s._id));
      const byStudent = {};
      for (const rec of allRecords) {
        const stu = rec.studentId || rec.Student;
        const stuId = typeof rec.studentId === 'string' ? rec.studentId : stu?._id || stu?.id;
        if (!stuId || !studentIdSet.has(stuId)) continue;
        const ymd = toYmdFromAnyDate(rec.date);
        if (!ymd) continue;
        if (!byStudent[stuId]) byStudent[stuId] = {};
        byStudent[stuId][ymd] = rec.status || '';
      }

      const header = ['"Student Name"', '"ID"', '"Subject Teacher"', ...days.map((d) => `"${d}"`)];
      const lines = [header.join(',')];

      for (const stu of students) {
        const row = [];
        const name = stu.name || '';
        const idNum = stu.idNumber || '';
        const safe = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        row.push(safe(name));
        row.push(safe(idNum));
        row.push(safe(subjectTeacherName));
        const map = byStudent[stu._id] || {};
        for (const d of days) {
          row.push(safe(map[d] || ''));
        }
        lines.push(row.join(','));
      }

      const csv = lines.join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const clsName = selectedClassName || 'class';
      link.href = url;
      link.download = `attendance_${clsName.replace(/\s+/g, '_')}_${exportStartDate}_to_${exportEndDate}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setToast({ isOpen: true, message: 'Attendance exported successfully (CSV for Excel).', type: 'success' });
      closeExportModal();
    } catch (err) {
      setToast({ isOpen: true, message: err?.response?.data?.message || err?.message || 'Failed to export attendance.', type: 'error' });
    } finally {
      setExportLoading(false);
    }
  };

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <ModernSidebar menuItems={adminMenu} pageTitle="View Attendance">
        {loading ? (
          <Loading />
        ) : classes.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Icon name="class" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p>No classes found. Please create classes first.</p>
          </div>
        ) : (
          <>
            {/* View Title - Outside container */}
            {viewTitle && (
              <div className="mb-4">
                <h1 className="text-2xl font-bold text-gray-900">{viewTitle}</h1>
              </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {/* Row 1: Class title + view controls + date navigation */}
              <div className="px-3 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-shrink-0" ref={classDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setClassDropdownOpen((o) => !o)}
                    className="flex items-center gap-1.5 text-xl font-semibold text-gray-800 hover:text-gray-900 transition-colors"
                    title="Select class"
                  >
                    <span>{selectedClassName || 'Select class'}</span>
                    <Icon name="chevron-down" className="w-5 h-5 text-gray-600" />
                  </button>
                  {classDropdownOpen && (
                    <div className="absolute left-0 top-full mt-1 py-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-30">
                      {classes.map((cls) => {
                        const clsName = cls.className || `${cls.gradeLevel || ''} - ${cls.section || ''}`.trim();
                        const isSelected = selectedClass === cls._id;
                        return (
                          <button
                            key={cls._id}
                            type="button"
                            onClick={() => {
                              setSelectedClass(cls._id);
                              setClassDropdownOpen(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-gray-50 ${isSelected ? 'bg-gray-50 font-semibold' : ''}`}
                          >
                            {clsName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Date Navigation */}
                  <div className="flex items-center -space-x-2">
                    <button type="button" onClick={goPrevWeek} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Previous week" aria-label="Previous week">
                      <span className="flex -space-x-2"><Icon name="chevron-left" className="w-5 h-5" /><Icon name="chevron-left" className="w-5 h-5" /></span>
                    </button>
                    <input
                      ref={dateInputRef}
                      type="date"
                      value={viewDate}
                      onChange={(e) => setViewDate(e.target.value)}
                      className="absolute w-px h-px opacity-0 pointer-events-none"
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <button type="button" onClick={openCalendar} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Pick date" aria-label="Open calendar">
                      <Icon name="calendar" className="w-5 h-5" />
                    </button>
                    <button type="button" onClick={goNextWeek} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Next week" aria-label="Next week">
                      <span className="flex -space-x-2"><Icon name="chevron-right" className="w-5 h-5" /><Icon name="chevron-right" className="w-5 h-5" /></span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 2: Subject dropdown, Search, Sort, Clear */}
              <div className="px-3 py-2 border-b border-gray-200 bg-gray-50/60 flex items-center gap-2">
                {availableSubjects.length > 0 && (
                  <div className="relative flex-shrink-0" ref={subjectDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setSubjectDropdownOpen((o) => !o)}
                      className="px-3 py-2 text-sm rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 min-w-[12rem]"
                      title="Filter by subject"
                    >
                      <span className="truncate">{selectedSubject || 'All Subjects'}</span>
                      <Icon name="chevron-down" className="w-4 h-4 text-gray-600 flex-shrink-0" />
                    </button>
                    {subjectDropdownOpen && (
                      <div className="absolute left-0 top-full mt-1 py-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-30 max-h-[20rem] overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSubject('');
                            setSubjectDropdownOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-2 hover:bg-gray-50 ${!selectedSubject ? 'bg-gray-50 font-semibold' : ''}`}
                        >
                          All Subjects
                        </button>
                        {availableSubjects.map((subj) => (
                          <button
                            key={subj}
                            type="button"
                            onClick={() => {
                              setSelectedSubject(subj);
                              setSubjectDropdownOpen(false);
                            }}
                            className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-2 hover:bg-gray-50 ${selectedSubject === subj ? 'bg-gray-50 font-semibold' : ''}`}
                          >
                            {subj}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <div className="flex items-center gap-1 flex-shrink-0 ml-auto">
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
                          { value: 'name', label: 'Name' },
                          { value: 'idNumber', label: 'ID' },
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
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(true)}
                    className="ml-1 px-2.5 py-1.5 text-xs font-semibold rounded-full bg-blue-600 text-white hover:bg-blue-700 flex-shrink-0"
                    title="Export attendance (CSV for Excel)"
                  >
                    Export
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto max-w-full">
                <table className="w-full min-w-max">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80">
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider w-12 sticky left-0 bg-gray-50 z-10">#</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider sticky left-12 bg-gray-50 z-10 min-w-[12rem]">Student Name</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider sticky left-[12rem] bg-gray-50 z-10 min-w-[8rem]">ID</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider sticky left-[23rem] bg-gray-50 z-10 min-w-[10rem]">Subject Teacher</th>
                      {dateRange.map((ymd, idx) => (
                        <th key={idx} className="py-2.5 px-2 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider min-w-[5rem]">
                          <div className="flex flex-col">
                            <span>{formatDateHeader(ymd)}</span>
                            <span className="text-[10px] text-gray-400 font-normal">{ymd}</span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedStudents.length > 0 ? (
                      paginatedStudents.map((student, index) => {
                        const rowNum = (page - 1) * pageSize + index + 1;
                        const studentAttendance = attendanceByStudentAndDate[student._id] || {};
                        return (
                          <tr key={student._id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-3 text-sm text-gray-500 text-center sticky left-0 bg-white z-10">{rowNum}</td>
                            <td className="py-3 px-4 sticky left-12 bg-white z-10">
                              <button
                                type="button"
                                onClick={() => openStudentHistory(student)}
                                className="text-left w-full group"
                                title="View attendance history"
                              >
                                <div className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">{student.name}</div>
                              </button>
                            </td>
                            <td className="py-3 px-4 sticky left-[12rem] bg-white z-10">
                              <div className="text-xs text-gray-500">{student.idNumber}</div>
                            </td>
                            <td className="py-3 px-4 sticky left-[23rem] bg-white z-10">
                              <div className="text-xs text-gray-600">{subjectTeacherName || '-'}</div>
                            </td>
                            {dateRange.map((ymd, idx) => {
                              const status = studentAttendance[ymd] || '';
                              return (
                                <td key={idx} className="py-3 px-2 text-center bg-white">
                                  {getStatusIcon(status)}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4 + dateRange.length} className="text-center py-12 text-gray-500">
                          {students.length === 0 ? 'No students in this class.' : 'No students match your search.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Pagination totalItems={filteredStudents.length} pageSize={pageSize} currentPage={page} onPageChange={setPage} onPageSizeChange={() => {}} showRowsPerPage={false} />
            </div>
          </>
        )}

        {historyModalOpen && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <button
              type="button"
              className="absolute inset-0 bg-black/40 z-[10000]"
              onClick={closeStudentHistory}
              aria-label="Close attendance history"
            />
            <div className="relative z-[10001] w-full max-w-4xl bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-200 flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-gray-500">Attendance record</div>
                  <div className="text-lg font-semibold text-gray-900 truncate">
                    {historyStudent?.name || 'Student'}
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {historyStudent?.idNumber ? `ID: ${historyStudent.idNumber}` : ''}
                  </div>
                </div>
                <button type="button" onClick={closeStudentHistory} className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" aria-label="Close modal">
                  <Icon name="close" className="w-5 h-5" />
                </button>
              </div>

              <div className="px-4 py-3 border-b border-gray-100 bg-gray-50/60 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-white rounded-lg border border-gray-200 p-1">
                  <button
                    type="button"
                    onClick={() => setHistoryView('calendar')}
                    className={`px-2.5 py-1.5 text-sm rounded-md ${historyView === 'calendar' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'}`}
                  >
                    Calendar
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryView('table')}
                    className={`px-2.5 py-1.5 text-sm rounded-md ${historyView === 'table' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'}`}
                  >
                    Table
                  </button>
                </div>

                <div className="ml-auto flex items-center gap-1.5">
                  <button type="button" onClick={() => changeHistoryMonthBy(-1)} className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" aria-label="Previous month" title="Previous month">
                    <Icon name="chevron-left" className="w-5 h-5" />
                  </button>
                  <div className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-sm font-medium text-gray-900 min-w-[10.5rem] text-center">
                    {monthLabel}
                  </div>
                  <input
                    ref={historyMonthInputRef}
                    type="month"
                    value={monthKey}
                    onChange={(e) => {
                      const [yy, mm] = (e.target.value || '').split('-').map(Number);
                      if (!yy || !mm) return;
                      setHistoryMonth(new Date(Date.UTC(yy, mm - 1, 1, 12, 0, 0, 0)));
                    }}
                    className="absolute w-px h-px opacity-0 pointer-events-none"
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const el = historyMonthInputRef.current;
                      if (!el) return;
                      if (typeof el.showPicker === 'function') el.showPicker();
                      else { el.focus(); el.click(); }
                    }}
                    className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
                    aria-label="Pick month"
                    title="Pick month"
                  >
                    <Icon name="calendar" className="w-5 h-5" />
                  </button>
                  <button type="button" onClick={() => changeHistoryMonthBy(1)} className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" aria-label="Next month" title="Next month">
                    <Icon name="chevron-right" className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap gap-2 text-xs text-gray-600">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-1 rounded-full ${statusPillClass('present')}`}>Present: {monthStats.present}</span>
                  <span className={`px-2 py-1 rounded-full ${statusPillClass('absent')}`}>Absent: {monthStats.absent}</span>
                  <span className={`px-2 py-1 rounded-full ${statusPillClass('late')}`}>Late: {monthStats.late}</span>
                  <span className={`px-2 py-1 rounded-full ${statusPillClass('excused')}`}>Excused: {monthStats.excused}</span>
                </div>
                <span className="ml-auto text-gray-500">Total marked days: {monthStats.total}</span>
              </div>

              <div className="p-4">
                {historyLoading ? (
                  <div className="py-10 text-center text-gray-600">
                    <span className="inline-block w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin align-[-4px] mr-2" />
                    Loading attendance history…
                  </div>
                ) : historyError ? (
                  <div className="py-10 text-center">
                    <div className="text-gray-900 font-medium">Couldn't load history</div>
                    <div className="text-sm text-gray-600 mt-1">{historyError}</div>
                    <button type="button" onClick={() => fetchStudentHistoryForMonth(historyStudent?._id, historyMonth)} className="mt-4 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700">
                      Retry
                    </button>
                  </div>
                ) : historyView === 'calendar' ? (
                  <div>
                    <div className="grid grid-cols-7 gap-2 text-xs text-gray-500 mb-2">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                        <div key={d} className="text-center font-semibold">{d}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-2">
                      {calendarDays.map((d, idx) => {
                        const ymd = toYmdFromAnyDate(d);
                        const rec = recordByYmd[ymd];
                        const isCurrentMonth = d.getUTCMonth() === (historyMonth instanceof Date ? historyMonth.getUTCMonth() : new Date(historyMonth).getUTCMonth());
                        const status = rec?.status;
                        const base = status ? statusPillClass(status) : 'bg-white ring-1 ring-gray-200 text-gray-700';
                        const faded = isCurrentMonth ? '' : 'opacity-40';
                        return (
                          <div key={idx} className={`rounded-lg p-2 min-h-[4.5rem] ${base} ${faded}`}>
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm font-semibold">{String(d.getUTCDate()).padStart(2, '0')}</div>
                              {status ? (
                                <span className="text-[10px] font-semibold uppercase tracking-wide">
                                  {status}
                                </span>
                              ) : (
                                <span className="text-[10px] text-gray-400">—</span>
                              )}
                            </div>
                            <div className="mt-2 text-[11px] text-gray-600">
                              {rec?.subject ? <div className="truncate">Subj: {rec.subject}</div> : <div className="text-gray-400">No record</div>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-3 text-xs text-gray-500">
                      Tip: switch to <span className="font-semibold">Table</span> to see the full list for this month.
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50/80">
                          <th className="py-2.5 px-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                          <th className="py-2.5 px-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                          <th className="py-2.5 px-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Subject</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {historyRecords.length > 0 ? (
                          [...historyRecords]
                            .sort((a, b) => new Date(b?.date).getTime() - new Date(a?.date).getTime())
                            .map((rec) => (
                              <tr key={rec?.id || rec?._id || `${rec?.studentId}-${rec?.date}`} className="hover:bg-gray-50 transition-colors">
                                <td className="py-3 px-3 text-sm text-gray-900 whitespace-nowrap">{formatLongDateUtc(rec?.date)}</td>
                                <td className="py-3 px-3">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold uppercase ${statusPillClass(rec?.status)}`}>
                                    {rec?.status || '—'}
                                  </span>
                                </td>
                                <td className="py-3 px-3 text-sm text-gray-700">{rec?.subject || <span className="text-gray-400">—</span>}</td>
                              </tr>
                            ))
                        ) : (
                          <tr>
                            <td colSpan="3" className="py-10 text-center text-gray-500">
                              No attendance records found for this month.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {exportModalOpen && (
          <div className="fixed inset-0 z-[10020] flex items-center justify-center p-4" role="dialog" aria-modal="true">
            <button
              type="button"
              className="absolute inset-0 bg-black/40 z-[10020]"
              onClick={closeExportModal}
              aria-label="Close export attendance"
            />
            <div className="relative z-[10021] w-full max-w-md bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-500">Export attendance</div>
                  <div className="text-base font-semibold text-gray-900 truncate">
                    {selectedClassName || 'Select class'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeExportModal}
                  className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
                  aria-label="Close export modal"
                >
                  <Icon name="close" className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleExport} className="px-4 py-4 space-y-4">
                <p className="text-sm text-gray-600">
                  Choose a <span className="font-semibold">start</span> and <span className="font-semibold">end</span> date.
                  The exported file will have one column per day, with each student&apos;s attendance status in the row.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                      Start date
                    </label>
                    <input
                      type="date"
                      value={exportStartDate}
                      onChange={(e) => setExportStartDate(e.target.value)}
                      className="input-field w-full text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">
                      End date
                    </label>
                    <input
                      type="date"
                      value={exportEndDate}
                      onChange={(e) => setExportEndDate(e.target.value)}
                      className="input-field w-full text-sm"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeExportModal}
                    className="px-3 py-1.5 rounded-lg text-sm text-gray-700 hover:bg-gray-100"
                    disabled={exportLoading}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                    disabled={exportLoading}
                  >
                    {exportLoading && (
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    )}
                    <span>Export CSV</span>
                  </button>
                </div>
              </form>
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
