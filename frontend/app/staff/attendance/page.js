'use client';

import Loading from '@/components/Loading';
import ModernSidebar from '@/components/ModernSidebar';
import Pagination from '@/components/Pagination';
import ProtectedRoute from '@/components/ProtectedRoute';
import Toast from '@/components/Toast';
import Icon from '@/components/Icon';
import { useAuth } from '@/context/AuthContext';
import { attendanceAPI, classAPI } from '@/utils/api';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const staffMenu = [
  { label: 'Dashboard', href: '/staff/dashboard', iconName: 'dashboard' },
  { label: 'Gradebook', href: '/staff/gradebook', iconName: 'grades' },
  { label: 'Attendance', href: '/staff/attendance', iconName: 'calendar' },
  { label: 'Materials', href: '/staff/materials', iconName: 'book' },
  { label: 'Announcements', href: '/staff/announcements', iconName: 'announcement' },
  { label: 'Profile', href: '/staff/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function StaffAttendance() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [classDetail, setClassDetail] = useState(null); // Full class data with teachers for subject list
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [students, setStudents] = useState([]);
  const [attendance, setAttendance] = useState({});
  const [existingAttendance, setExistingAttendance] = useState({}); // Track existing record IDs
  const [attendanceHistory, setAttendanceHistory] = useState({}); // Last 7 days per student
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({}); // Track which student is currently saving
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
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
    if (selectedClass && date && selectedSubject) {
      fetchExistingAttendance();
      fetchAttendanceHistory();
    } else if (selectedClass && date && !selectedSubject) {
      // Clear attendance when no subject selected
      setAttendance({});
      setExistingAttendance({});
      setAttendanceHistory({});
    }
  }, [selectedClass, date, selectedSubject]);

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
      if (sortBy === 'status') {
        const order = ['present', 'late', 'excused', 'absent', ''];
        aVal = order.indexOf(attendance[a._id] || '');
        bVal = order.indexOf(attendance[b._id] || '');
        return sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
      }
      if (sortBy === 'absentDays') {
        aVal = (attendanceHistory[a._id] && Object.values(attendanceHistory[a._id]).filter(s => s === 'absent').length) || 0;
        bVal = (attendanceHistory[b._id] && Object.values(attendanceHistory[b._id]).filter(s => s === 'absent').length) || 0;
        return sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
      }
      return 0;
    });
    return list;
  }, [students, search, sortBy, sortOrder, attendance, attendanceHistory]);

  const paginatedStudents = useMemo(
    () => filteredStudents.slice((page - 1) * pageSize, page * pageSize),
    [filteredStudents, page, pageSize]
  );

  useEffect(() => { setPage(1); }, [filteredStudents.length]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) setSortDropdownOpen(false);
      if (classDropdownRef.current && !classDropdownRef.current.contains(e.target)) setClassDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const clearFilters = () => { setSearch(''); setPage(1); setSearchOpen(false); setSortDropdownOpen(false); setClassDropdownOpen(false); };

  // Day and date (separate from class)
  const dayAndDate = useMemo(() => {
    if (!date) return '';
    const d = new Date(date + 'T12:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
  }, [date]);

  // Selected class name - ensure it updates when class changes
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

  // Available subjects for the selected class (subjects this teacher teaches)
  const availableSubjects = useMemo(() => {
    if (!classDetail || !user) return [];
    const teachers = classDetail?.teachers || classDetail?.data?.teachers || [];
    const currentUserId = user._id || user.id;
    const subjects = teachers
      .filter(t => {
        const tid = typeof t.teacherId === 'object' ? t.teacherId?._id || t.teacherId?.id : t.teacherId;
        return String(tid) === String(currentUserId) && t.subject;
      })
      .map(t => t.subject)
      .filter(Boolean);
    return [...new Set(subjects)];
  }, [classDetail, user]);

  const STATUS_OPTIONS = [
    { value: 'present', label: 'Present', color: 'green' },
    { value: 'absent', label: 'Absent', color: 'red' },
    { value: 'late', label: 'Late', color: 'yellow' },
    { value: 'excused', label: 'Excused', color: 'blue' },
  ];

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
      setClasses([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudents = async () => {
    try {
      const res = await classAPI.getById(selectedClass);
      const classData = res?.data || res;
      setClassDetail(classData);
      
      // Get all students from the class
      const allStudents = (classData?.students || classData?.data?.students || []).map(s => ({
        ...s,
        _id: s._id || s.id,
      }));
      
      // Filter students based on teacher's role in this class
      const currentUserId = user?._id || user?.id;
      let filteredStudents = [];
      
      // Check if teacher is the adviser of this class
      const adviserId = classData?.adviserId || classData?.adviser?._id || classData?.adviser?.id;
      const isAdviser = adviserId && String(adviserId) === String(currentUserId);
      
      // Get all subjects this teacher teaches in this class
      const teachers = classData?.teachers || classData?.data?.teachers || [];
      const teacherSubjects = teachers
        .filter(t => {
          const tid = typeof t.teacherId === 'object' ? t.teacherId?._id || t.teacherId?.id : t.teacherId;
          return String(tid) === String(currentUserId) && t.subject;
        })
        .map(t => t.subject)
        .filter(Boolean);
      const uniqueSubjects = [...new Set(teacherSubjects)];
      
      // Filter students:
      // - If teacher is adviser: show all students in this class (advisory students)
      // - If teacher is subject teacher: show all students in this class (subject class students)
      // Both cases show all students in the class, but attendance is filtered by subject
      // The key is that attendance records are per (student, date, subject)
      filteredStudents = allStudents;
      
      setStudents(filteredStudents);
      
      // Set subject selection
      if (uniqueSubjects.length > 0 && !uniqueSubjects.includes(selectedSubject)) {
        setSelectedSubject(uniqueSubjects[0]);
      } else if (uniqueSubjects.length === 0) {
        setSelectedSubject('');
      }
    } catch (error) {
      console.error('Error fetching students:', error);
      setClassDetail(null);
      setStudents([]);
    }
  };

  const fetchExistingAttendance = async () => {
    try {
      if (!selectedClass || !date || !selectedSubject) return;
      
      const res = await classAPI.getById(selectedClass);
      const classData = res?.data || res;
      const studentIds = (classData?.students || classData?.data?.students || []).map(s => s._id || s.id);
      
      // Fetch existing attendance for all students on this date - filter by subject
      const attendanceMap = {};
      const attendanceIdMap = {};
      
      const promises = studentIds.map(async (studentId) => {
        try {
          const { data } = await attendanceAPI.getAll({ 
            studentId, 
            date: date,
            subject: selectedSubject,
          });
          
          if (data && data.length > 0) {
            const record = data[0];
            if (record) {
              attendanceMap[studentId] = record.status;
              attendanceIdMap[studentId] = record._id;
            }
          }
        } catch (err) {
          console.error(`Error fetching attendance for student ${studentId}:`, err);
        }
      });
      
      await Promise.all(promises);
      setAttendance(attendanceMap);
      setExistingAttendance(attendanceIdMap);
    } catch (error) {
      console.error('Error fetching existing attendance:', error);
    }
  };

  const fetchAttendanceHistory = async () => {
    try {
      if (!selectedClass || !date || !selectedSubject) return;
      
      const res = await classAPI.getById(selectedClass);
      const classData = res?.data || res;
      const studentIds = (classData?.students || classData?.data?.students || []).map(s => s._id || s.id);
      
      // Get last 7 days dates
      const currentDate = new Date(date + 'T12:00:00');
      const dates = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(currentDate);
        d.setDate(d.getDate() - i);
        dates.push(d.toISOString().split('T')[0]);
      }
      
      const historyMap = {};
      
      const promises = studentIds.map(async (studentId) => {
        try {
          const { data } = await attendanceAPI.getAll({ studentId, subject: selectedSubject });
          if (data && Array.isArray(data)) {
            const dayMap = {};
            dates.forEach(dayDate => {
              const record = data.find(a => {
                const recordDate = typeof a.date === 'string' ? a.date.split('T')[0] : new Date(a.date).toISOString().split('T')[0];
                return recordDate === dayDate;
              });
              dayMap[dayDate] = record ? record.status : null;
            });
            historyMap[studentId] = dayMap;
          }
        } catch (err) {
          console.error(`Error fetching history for student ${studentId}:`, err);
        }
      });
      
      await Promise.all(promises);
      setAttendanceHistory(historyMap);
    } catch (error) {
      console.error('Error fetching attendance history:', error);
    }
  };

  const getAbsentDaysCount = (studentId) => {
    const history = attendanceHistory[studentId] || {};
    return Object.values(history).filter(status => status === 'absent').length;
  };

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

  // Date navigation helpers (days & weeks)
  const changeDateByDays = (delta) => {
    setDate((prev) => {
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
    // Prefer the modern date picker API when available (Chrome/Edge)
    if (typeof el.showPicker === 'function') {
      el.showPicker();
      return;
    }
    // Fallback: focus + click
    el.focus();
    el.click();
  };

  const toYmdFromAnyDate = (value) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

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
    const base = date || new Date().toISOString().split('T')[0];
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
      // Full-day UTC range for backend
      const start = new Date(exportStartDate + 'T00:00:00.000Z');
      const end = new Date(exportEndDate + 'T23:59:59.999Z');
      const res = await attendanceAPI.getAll({
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      });
      const allRecords = Array.isArray(res.data) ? res.data : [];

      // Map of studentId -> { ymd -> status }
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

      const header = ['"Student Name"', '"ID"', ...days.map((d) => `"${d}"`)];
      const lines = [header.join(',')];

      for (const stu of students) {
        const row = [];
        const name = stu.name || '';
        const idNum = stu.idNumber || '';
        const safe = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        row.push(safe(name));
        row.push(safe(idNum));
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

  const changeHistoryMonthBy = (deltaMonths) => {
    setHistoryMonth((prev) => {
      const d = prev instanceof Date ? new Date(prev) : new Date(prev);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      return new Date(Date.UTC(y, m + deltaMonths, 1, 12, 0, 0, 0));
    });
  };

  const calendarDays = useMemo(() => {
    // Build a Monday-first 6-week grid
    const d = historyMonth instanceof Date ? historyMonth : new Date(historyMonth);
    if (Number.isNaN(d.getTime())) return [];
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const first = new Date(Date.UTC(y, m, 1, 12, 0, 0, 0));
    const firstDowSunday0 = first.getUTCDay(); // 0..6 (Sun..Sat)
    const firstDowMon0 = (firstDowSunday0 + 6) % 7; // 0..6 (Mon..Sun)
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

  const handleAttendanceChange = useCallback(async (studentId, status) => {
    if (!status) return; // Don't save if status is empty
    if (!selectedSubject || selectedSubject.trim() === '') {
      setToast({ 
        isOpen: true, 
        message: 'Please select a subject before marking attendance', 
        type: 'error' 
      });
      return;
    }
    
    // Normalize subject: trim whitespace to ensure consistent matching
    const normalizedSubject = selectedSubject.trim();
    
    // Get previous status - if not set, use empty string
    const prevStatus = attendance[studentId] || '';
    
    // Update local state immediately for responsive UI
    setAttendance(prev => ({
      ...prev,
      [studentId]: status,
    }));
    
    setSaving(prev => ({ ...prev, [studentId]: true }));
    
    try {
      // Auto-save the attendance change - use normalized subject
      const record = {
        studentId,
        date: date,
        status: status,
        subject: normalizedSubject, // Required - normalized subject for exact matching
      };
      
      const response = await attendanceAPI.create(record);
      
      // Refresh attendance for this student to get updated status - filter by normalized subject
      const { data } = await attendanceAPI.getAll({ 
        studentId, 
        date: date,
        subject: normalizedSubject, // Filter by normalized subject to get the correct record
      });
      
      if (data && data.length > 0) {
        // Find the record for this specific date and subject (with normalized comparison)
        const savedRecord = data.find(a => {
          const recordDateStr = a.date == null ? '' : (typeof a.date === 'string' ? a.date.split('T')[0] : new Date(a.date).toISOString().split('T')[0]);
          const recordSubject = a.subject ? a.subject.trim() : '';
          const subjectMatch = recordSubject === normalizedSubject; // Exact match with normalized subjects
          return recordDateStr === date && subjectMatch;
        });
        
        if (savedRecord) {
          // Update the attendance status from the saved record
          setAttendance(prev => ({
            ...prev,
            [studentId]: savedRecord.status,
          }));
          
          setExistingAttendance(prev => ({
            ...prev,
            [studentId]: savedRecord._id,
          }));
        }
      }
      
      // Refresh history after save
      await fetchAttendanceHistory();
    } catch (error) {
      console.error('Error saving attendance:', error);
      
      // Get student name for error message
      const student = students.find(s => s._id === studentId);
      const errorMessage = error?.response?.data?.message || error?.message || 'Unknown error';
      setToast({ 
        isOpen: true, 
        message: `Failed to save attendance for ${student?.name || 'student'}: ${errorMessage}`, 
        type: 'error' 
      });
      // Revert to previous status on error
      setAttendance(prev => ({
        ...prev,
        [studentId]: prevStatus,
      }));
    } finally {
      setSaving(prev => ({ ...prev, [studentId]: false }));
    }
  }, [date, attendance, students, selectedSubject]);

  const handleMarkAll = async (status) => {
    if (!status) return;
    if (!selectedSubject || selectedSubject.trim() === '') {
      setToast({ 
        isOpen: true, 
        message: 'Please select a subject before marking attendance', 
        type: 'error' 
      });
      return;
    }
    
    // Normalize subject: trim whitespace to ensure consistent matching
    const normalizedSubject = selectedSubject.trim();
    
    const newAttendance = {};
    students.forEach(student => {
      newAttendance[student._id] = status;
    });
    setAttendance(newAttendance);
    
    // Auto-save all changes - use normalized subject
    try {
      const attendanceRecords = students.map(student => ({
        studentId: student._id,
        date: date,
        status: status,
        subject: normalizedSubject, // Required - normalized subject for exact matching
      }));

      await Promise.all(
        attendanceRecords.map(record => attendanceAPI.create(record))
      );
      
      setToast({ 
        isOpen: true, 
        message: `All students marked as ${status}`, 
        type: 'success' 
      });
      
      // Refresh existing attendance IDs and history
      await fetchExistingAttendance();
      await fetchAttendanceHistory();
    } catch (error) {
      console.error('Error saving attendance:', error);
      const errorMessage = error?.response?.data?.message || error?.message || 'Unknown error';
      setToast({ 
        isOpen: true, 
        message: `Failed to save attendance: ${errorMessage}`, 
        type: 'error' 
      });
    }
  };

  return (
    <ProtectedRoute allowedRoles={['teacher', 'admin']}>
      <ModernSidebar menuItems={staffMenu} pageTitle="Attendance Management">

        {loading ? (
          <Loading />
        ) : (
          <>
            {/* Day and Date - Outside container, larger font */}
            {dayAndDate && (
              <div className="mb-4">
                <h1 className="text-2xl font-bold text-gray-900">{dayAndDate}</h1>
              </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 max-w-full overflow-hidden">
              {/* Row 1: Class title (clickable dropdown) + date navigation + toolbars on right */}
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
                  <div className="flex items-center -space-x-2">
                    <button type="button" onClick={goPrevWeek} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Previous week" aria-label="Previous week">
                      <span className="flex -space-x-2"><Icon name="chevron-left" className="w-5 h-5" /><Icon name="chevron-left" className="w-5 h-5" /></span>
                    </button>
                    <button type="button" onClick={goPrevDay} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Previous day" aria-label="Previous day">
                      <Icon name="chevron-left" className="w-5 h-5" />
                    </button>
                    <input
                      ref={dateInputRef}
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="absolute w-px h-px opacity-0 pointer-events-none"
                      tabIndex={-1}
                      aria-hidden="true"
                    />
                    <button type="button" onClick={openCalendar} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Pick date" aria-label="Open calendar">
                      <Icon name="calendar" className="w-5 h-5" />
                    </button>
                    <button type="button" onClick={goNextDay} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Next day" aria-label="Next day">
                      <Icon name="chevron-right" className="w-5 h-5" />
                    </button>
                    <button type="button" onClick={goNextWeek} className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" title="Next week" aria-label="Next week">
                      <span className="flex -space-x-2"><Icon name="chevron-right" className="w-5 h-5" /><Icon name="chevron-right" className="w-5 h-5" /></span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 ml-2">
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
                            { value: 'status', label: 'Attendance status' },
                            { value: 'absentDays', label: 'Absent days' },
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
              </div>

              {/* Subject selection - required so each teacher sees only their subject's attendance */}
              {selectedClass && availableSubjects.length > 0 && (
                <div className="px-3 py-3 border-b border-gray-200 bg-gray-50/60">
                  <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2">Subject</label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="input-field py-2 text-sm w-full max-w-xs"
                  >
                    <option value="">Select subject</option>
                    {availableSubjects.map((subj) => (
                      <option key={subj} value={subj}>{subj}</option>
                    ))}
                  </select>
                  {!selectedSubject && (
                    <p className="mt-2 text-sm text-amber-600">Please select a subject to mark attendance.</p>
                  )}
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80">
                      <th className="py-2.5 px-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider w-12">#</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Student Name</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                      <th className="py-2.5 px-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">Previous 7 Days Status</th>
                      <th className="py-2.5 px-4 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider w-24">Absent Days</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedStudents.length > 0 ? (
                      paginatedStudents.map((student, index) => {
                        const currentDate = new Date(date + 'T12:00:00');
                        const last7Days = [];
                        for (let i = 6; i >= 0; i--) {
                          const d = new Date(currentDate);
                          d.setDate(d.getDate() - i);
                          last7Days.push(d.toISOString().split('T')[0]);
                        }
                        const history = attendanceHistory[student._id] || {};
                        const absentCount = getAbsentDaysCount(student._id);
                        const rowNum = (page - 1) * pageSize + index + 1;
                        
                        return (
                          <tr key={student._id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-3 px-3 text-sm text-gray-500 text-center">{rowNum}</td>
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => openStudentHistory(student)}
                                className="text-left w-full group"
                                title="View attendance history"
                              >
                                <div className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">{student.name}</div>
                                <div className="text-xs text-gray-500 mt-0.5">{student.idNumber}</div>
                              </button>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {STATUS_OPTIONS.map(({ value, label, color }) => {
                                  const isSelected = (attendance[student._id] || '') === value;
                                  const isDisabled = saving[student._id] || !selectedSubject;
                                  const selectedStyle = {
                                    present: isSelected ? 'bg-green-500 text-white border-green-600' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100',
                                    absent: isSelected ? 'bg-red-500 text-white border-red-600' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100',
                                    late: isSelected ? 'bg-amber-500 text-white border-amber-600' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100',
                                    excused: isSelected ? 'bg-blue-500 text-white border-blue-600' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100',
                                  };
                                  const iconMap = {
                                    present: '✓',
                                    absent: '×',
                                    late: '⊙',
                                    excused: 'H',
                                  };
                                  return (
                                    <button
                                      key={value}
                                      type="button"
                                      onClick={() => !isDisabled && selectedSubject && handleAttendanceChange(student._id, value)}
                                      disabled={isDisabled}
                                      className={`py-1.5 px-3 rounded-full border text-xs font-medium transition-all flex items-center gap-1 ${selectedStyle[value]} ${isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                                      title={label}
                                    >
                                      <span>{iconMap[value]}</span>
                                      <span>{label.toUpperCase()}</span>
                                    </button>
                                  );
                                })}
                                {saving[student._id] && (
                                  <span className="ml-1 w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin inline-block" />
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-center gap-2">
                                {last7Days.map((dayDate, idx) => {
                                  const dayStatus = history[dayDate];
                                  const dayNum = new Date(dayDate).getDate();
                                  return (
                                    <div key={idx} className="flex flex-col items-center gap-0.5 min-w-[2rem]">
                                      <span className="text-[10px] text-gray-400">{String(dayNum).padStart(2, '0')}</span>
                                      <span className="text-sm">{getStatusIcon(dayStatus)}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="text-sm font-medium text-gray-900">{absentCount > 0 ? absentCount : '-'}</span>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan="5" className="text-center py-12 text-gray-500">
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
                    <div className="text-gray-900 font-medium">Couldn’t load history</div>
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
