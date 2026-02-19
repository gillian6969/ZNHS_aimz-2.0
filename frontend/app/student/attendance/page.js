'use client';

import Icon from '@/components/Icon';
import Loading from '@/components/Loading';
import ModernSidebar from '@/components/ModernSidebar';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/context/AuthContext';
import { attendanceAPI, classAPI } from '@/utils/api';
import { useEffect, useState, useMemo, useRef } from 'react';

const studentMenu = [
  { label: 'Dashboard', href: '/student/dashboard', iconName: 'dashboard' },
  { label: 'Grades', href: '/student/grades', iconName: 'grades' },
  { label: 'Learning Material', href: '/student/subjects', iconName: 'book' },
  { label: 'Attendance', href: '/student/attendance', iconName: 'calendar' },
  { label: 'Announcements', href: '/student/announcements', iconName: 'announcement' },
  { label: 'Profile', href: '/student/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function StudentAttendance() {
  const { user } = useAuth();
  const [attendance, setAttendance] = useState([]);
  const [classData, setClassData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [sortBy, setSortBy] = useState('subject');
  const [sortOrder, setSortOrder] = useState('asc');
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historySubject, setHistorySubject] = useState(null);
  const [historyTeacher, setHistoryTeacher] = useState(null);
  const [historyView, setHistoryView] = useState('calendar'); // 'calendar' | 'table'
  const [historyMonth, setHistoryMonth] = useState(() => new Date());
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const dateInputRef = useRef(null);
  const sortDropdownRef = useRef(null);
  const historyMonthInputRef = useRef(null);
  const historyFetchSeqRef = useRef(0);

  useEffect(() => {
    if (user) {
      Promise.all([fetchAttendance(), fetchClassData()]).catch(error => {
        console.error('Error loading attendance data:', error);
      });
    }
  }, [user]);

  useEffect(() => {
    setPage(1);
  }, [selectedDate, search]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) {
        setSortDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchAttendance = async () => {
    try {
      const currentUserId = user?._id || user?.id;
      if (!currentUserId) {
        setAttendance([]);
        setLoading(false);
        return;
      }
      
      // Fetch all attendance records for this student (no date filter to get all records)
      const res = await attendanceAPI.getAll({ studentId: currentUserId });
      
      // Handle different response structures - backend returns array directly
      let list = [];
      if (Array.isArray(res.data)) {
        list = res.data;
      } else if (res.data && Array.isArray(res.data.data)) {
        list = res.data.data;
      } else if (Array.isArray(res)) {
        list = res;
      }
      
      // Normalize the data structure
      const normalized = list
        .map(record => {
          // Handle different API response structures
          const jsonRecord = record.toJSON ? record.toJSON() : record;
          
          // Extract studentId properly - handle object, string, or number
          let recordStudentId = jsonRecord.studentId;
          
          // If studentId is an object (empty or not), try to extract ID
          if (typeof recordStudentId === 'object' && recordStudentId !== null) {
            recordStudentId = recordStudentId._id || recordStudentId.id || null;
          }
          
          // Try Student object if studentId is missing
          if (!recordStudentId && jsonRecord.Student) {
            const student = jsonRecord.Student;
            recordStudentId = student._id || student.id || (typeof student === 'object' ? student._id || student.id : student);
          }
          
          // If still no studentId, check if the record belongs to current user by comparing IDs
          // Backend should have already filtered by studentId, but handle edge cases
          if (!recordStudentId || (recordStudentId && String(recordStudentId) !== String(currentUserId))) {
            // Skip records that don't belong to this student
            return null;
          }
          
          const normalizedRecord = {
            ...jsonRecord,
            _id: jsonRecord._id || jsonRecord.id,
            studentId: currentUserId, // Always use current user ID
            subject: jsonRecord.subject || '',
            status: jsonRecord.status || '',
            date: jsonRecord.date || '',
          };
          return normalizedRecord;
        })
        .filter(Boolean); // Remove null entries
      
      console.log('Fetched attendance records for user', currentUserId, ':', normalized.length, normalized);
      setAttendance(normalized);
    } catch (error) {
      console.error('Error fetching attendance:', error);
      setAttendance([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchClassData = async () => {
    try {
      let classData = null;
      
      // Try to get class by classId first
      if (user.classId) {
        try {
          const response = await classAPI.getById(user.classId);
          classData = response?.data;
          console.log('Fetched class data by classId:', classData);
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
      
      if (classData) {
        setClassData(classData);
      } else {
        console.warn('No class data found. User classId:', user.classId, 'GradeLevel:', user.gradeLevel, 'Section:', user.section);
        setClassData(null);
      }
    } catch (error) {
      console.error('Error fetching class data:', error);
      setClassData(null);
    }
  };

  // Get week dates (7 days starting from selected date)
  const weekDates = useMemo(() => {
    if (!selectedDate) return [];
    const startDate = new Date(selectedDate + 'T12:00:00');
    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      dates.push(d.toISOString().split('T')[0]);
    }
    return dates;
  }, [selectedDate]);

  // Get status icon helper
  const getStatusIcon = (status) => {
    if (!status || status === 'not-marked') return <span className="text-gray-300">-</span>;
    switch (status) {
      case 'present': return <span className="text-green-600 font-semibold">✓</span>;
      case 'absent': return <span className="text-red-600 font-semibold">×</span>;
      case 'late': return <span className="text-amber-600 font-semibold">⊙</span>;
      case 'excused': return <span className="text-blue-600 font-semibold">H</span>;
      default: return <span className="text-gray-300">-</span>;
    }
  };

  // Get attendance for a specific subject and date
  // CRITICAL: Must match BOTH subject and date exactly - no fallback to other subjects
  const getAttendanceForSubjectAndDate = (subject, dateYmd) => {
    if (!attendance || attendance.length === 0 || !subject) {
      return null;
    }
    
    // Normalize subject for comparison
    const normalizedSubject = subject.trim();
    
    // Find exact match: subject AND date must match
    const record = attendance.find(a => {
      if (!a || !a.date) return false;
      const recordDate = getDateString(a.date);
      if (recordDate !== dateYmd) return false;
      
      // Subject must match exactly (normalized)
      const recordSubject = a.subject ? a.subject.trim() : '';
      return recordSubject === normalizedSubject;
    });
    
    return record ? (record.status || null) : null;
  };

  // Modal functions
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

  const fetchSubjectHistoryForMonth = async (subject, monthDate) => {
    if (!subject || !user?._id) return;
    const seq = ++historyFetchSeqRef.current;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      // Normalize subject: trim whitespace to ensure consistent matching
      const normalizedSubject = subject.trim();
      
      const d = monthDate instanceof Date ? monthDate : new Date(monthDate);
      const y = d.getUTCFullYear();
      const m = d.getUTCMonth();
      const start = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59, 999));
      const res = await attendanceAPI.getAll({
        studentId: user._id,
        subject: normalizedSubject, // Use normalized subject for exact matching
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      });
      if (seq !== historyFetchSeqRef.current) return;
      const list = Array.isArray(res.data) ? res.data : [];
      setHistoryRecords(list);
    } catch (err) {
      if (seq !== historyFetchSeqRef.current) return;
      setHistoryRecords([]);
      setHistoryError(err?.response?.data?.message || err?.message || 'Failed to load attendance history.');
    } finally {
      if (seq !== historyFetchSeqRef.current) return;
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (!historyModalOpen || !historySubject) return;
    fetchSubjectHistoryForMonth(historySubject, historyMonth);
  }, [historyModalOpen, historySubject, historyMonth, user?._id]);

  useEffect(() => {
    if (!historyModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setHistoryModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [historyModalOpen]);

  const openSubjectHistory = (subjectData) => {
    setHistorySubject(subjectData.subject);
    setHistoryTeacher(subjectData.teacherName);
    setHistoryView('calendar');
    const base = selectedDate || new Date().toISOString().split('T')[0];
    setHistoryMonth(new Date(`${base}T12:00:00.000Z`));
    setHistoryModalOpen(true);
  };

  const closeSubjectHistory = () => {
    setHistoryModalOpen(false);
    setHistorySubject(null);
    setHistoryTeacher(null);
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

  const goPrevDay = () => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() - 1);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const goNextDay = () => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + 1);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const goPrevWeek = () => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() - 7);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

  const goNextWeek = () => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + 7);
    setSelectedDate(current.toISOString().split('T')[0]);
  };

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

  const dayAndDate = useMemo(() => {
    if (!selectedDate) return '';
    const d = new Date(selectedDate + 'T12:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
  }, [selectedDate]);

  const clearFilters = () => {
    setSearch('');
    setPage(1);
    setSearchOpen(false);
    setSortDropdownOpen(false);
  };

  // Normalize API date to YYYY-MM-DD (backend stores UTC noon so split('T')[0] is correct)
  const getDateString = (dateInput) => {
    if (dateInput == null || dateInput === '') return '';
    if (typeof dateInput === 'string') {
      // Handle ISO string format
      const datePart = dateInput.split('T')[0];
      if (datePart.match(/^\d{4}-\d{2}-\d{2}$/)) return datePart;
      // Try parsing if it's not in expected format
      const d = new Date(dateInput);
      if (!Number.isNaN(d.getTime())) {
        const y = d.getUTCFullYear();
        const m = String(d.getUTCMonth() + 1).padStart(2, '0');
        const day = String(d.getUTCDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
      }
      return '';
    }
    const d = new Date(dateInput);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Get all subjects with teachers from class
  const allSubjectsWithTeachers = useMemo(() => {
    if (!classData?.teachers || !Array.isArray(classData.teachers)) {
      console.log('No teachers found in classData:', classData);
      return [];
    }
    
    const subjects = classData.teachers
      .filter(t => t && t.subject)
      .map(t => {
        // Handle different teacher object structures
        const teacher = t.teacherId || t.teacher;
        const teacherName = typeof teacher === 'object' && teacher !== null
          ? (teacher.name || 'N/A')
          : 'N/A';
        const teacherId = typeof teacher === 'object' && teacher !== null
          ? (teacher._id || teacher.id)
          : (t.teacherId || t.teacher);
        
        return {
          subject: t.subject,
          teacherName: teacherName,
          teacherId: teacherId,
        };
      });
    
    console.log('Subjects with teachers:', subjects.length, subjects);
    return subjects;
  }, [classData]);

  const filteredSubjects = useMemo(() => {
    let filtered = [...allSubjectsWithTeachers];
    
    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      filtered = filtered.filter(s => 
        s.subject.toLowerCase().includes(q) || 
        s.teacherName.toLowerCase().includes(q)
      );
    }
    
    // Sort
    filtered.sort((a, b) => {
      let aVal, bVal;
      if (sortBy === 'subject') {
        aVal = a.subject.toLowerCase();
        bVal = b.subject.toLowerCase();
      } else if (sortBy === 'teacher') {
        aVal = a.teacherName.toLowerCase();
        bVal = b.teacherName.toLowerCase();
      } else {
        return 0;
      }
      return sortOrder === 'asc' ? (aVal < bVal ? -1 : aVal > bVal ? 1 : 0) : (bVal < aVal ? -1 : bVal > aVal ? 1 : 0);
    });

    return filtered;
  }, [allSubjectsWithTeachers, search, sortBy, sortOrder]);

  const paginatedSubjects = useMemo(
    () => filteredSubjects.slice((page - 1) * pageSize, page * pageSize),
    [filteredSubjects, page, pageSize]
  );

  return (
    <ProtectedRoute allowedRoles={['student']}>
      <ModernSidebar menuItems={studentMenu} pageTitle="My Attendance">

        {loading ? (
          <Loading />
        ) : (
          <>
            {/* Day and Date - Outside container */}
            {dayAndDate && (
              <div className="mb-4">
                <h1 className="text-2xl font-bold text-gray-900">{dayAndDate}</h1>
              </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 max-w-full overflow-hidden">
              {/* Row 1: Date navigation + toolbars on right */}
              <div className="px-3 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2">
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
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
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
                </div>

                <div className="flex items-center gap-1 ml-auto">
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
                          { value: 'subject', label: 'Subject' },
                          { value: 'teacher', label: 'Teacher' },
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
                </div>
              </div>


              {/* Attendance Table - Week View */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-max">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50/80">
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider sticky left-0 bg-gray-50 z-10 min-w-[12rem]">Subject</th>
                      <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider sticky left-[12rem] bg-gray-50 z-10 min-w-[12rem]">Teacher</th>
                      {weekDates.map((dateYmd, idx) => {
                        const d = new Date(dateYmd + 'T12:00:00');
                        const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
                        const dayNum = d.getDate();
                        return (
                          <th key={idx} className="py-2.5 px-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider min-w-[4rem]">
                            <div className="flex flex-col items-center gap-0.5">
                              <span>{dayName}</span>
                              <span className="text-[10px] text-gray-500">{String(dayNum).padStart(2, '0')}</span>
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {paginatedSubjects.length > 0 ? (
                      paginatedSubjects.map((subjectData) => (
                        <tr key={`${subjectData.subject}-${subjectData.teacherId}`} className="hover:bg-gray-50 transition-colors">
                          <td className="py-3 px-4 font-medium text-gray-900 sticky left-0 bg-white z-10">
                            <button
                              type="button"
                              onClick={() => openSubjectHistory(subjectData)}
                              className="text-left w-full group hover:text-blue-700 transition-colors"
                              title="View attendance history"
                            >
                              {subjectData.subject}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-sm text-gray-700 sticky left-[12rem] bg-white z-10">
                            <button
                              type="button"
                              onClick={() => openSubjectHistory(subjectData)}
                              className="text-left w-full group hover:text-blue-700 transition-colors"
                              title="View attendance history"
                            >
                              {subjectData.teacherName}
                            </button>
                          </td>
                          {weekDates.map((dateYmd, idx) => {
                            const status = getAttendanceForSubjectAndDate(subjectData.subject, dateYmd);
                            return (
                              <td key={idx} className="py-3 px-3 text-center">
                                {getStatusIcon(status)}
                              </td>
                            );
                          })}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={2 + weekDates.length} className="text-center py-12 text-gray-500">
                          {allSubjectsWithTeachers.length === 0 
                            ? 'No subjects assigned to your class yet.' 
                            : filteredSubjects.length === 0 && search.trim()
                            ? 'No subjects match your search.'
                            : 'No subjects available.'}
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

            {/* Subject Attendance History Modal */}
            {historyModalOpen && historySubject && (
              <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4" role="dialog" aria-modal="true">
                <button
                  type="button"
                  className="absolute inset-0 bg-black/40 z-[10000]"
                  onClick={closeSubjectHistory}
                  aria-label="Close attendance history"
                />
                <div className="relative z-[10001] w-full max-w-4xl bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-200 flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-gray-500">Attendance record</div>
                      <div className="text-lg font-semibold text-gray-900 truncate">
                        {historySubject || 'Subject'}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {historyTeacher ? `Teacher: ${historyTeacher}` : ''}
                      </div>
                    </div>
                    <button type="button" onClick={closeSubjectHistory} className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded" aria-label="Close modal">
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
                        <button type="button" onClick={() => fetchSubjectHistoryForMonth(historySubject, historyMonth)} className="mt-4 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700">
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
                                  {rec?.subject ? <div className="truncate">{rec.subject}</div> : <div className="text-gray-400">No record</div>}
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
                                  </tr>
                                ))
                            ) : (
                              <tr>
                                <td colSpan="2" className="py-10 text-center text-gray-500">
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
          </>
        )}
      </ModernSidebar>
    </ProtectedRoute>
  );
}
