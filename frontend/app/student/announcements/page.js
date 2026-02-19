'use client';

import { useEffect, useState } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Icon from '@/components/Icon';
import Toast from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { announcementAPI } from '@/utils/api';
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

export default function StudentAnnouncements() {
  const { user } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });

  useEffect(() => {
    fetchAnnouncements();
  }, [user]);

  const fetchAnnouncements = async () => {
    try {
      const res = await announcementAPI.getAll();
      const list = Array.isArray(res?.data) ? res.data : (res?.data?.data ?? []);
      setAnnouncements(list.map(a => ({
        ...a,
        _id: a._id ?? a.id,
        createdBy: a.createdBy ?? a.creator ?? null,
        classId: a.classId ?? (typeof a.classId === 'object' ? a.classId : null),
        subject: (a.subject && String(a.subject).trim()) ? String(a.subject).trim() : null,
      })));
    } catch (error) {
      console.error('Error fetching announcements:', error);
      setAnnouncements([]);
      setToast({
        isOpen: true,
        message: error.response?.data?.message || 'Failed to load announcements',
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent':
        return 'badge-danger';
      case 'high':
        return 'badge-warning';
      case 'normal':
        return 'badge-info';
      default:
        return 'badge-info';
    }
  };

  return (
    <ProtectedRoute allowedRoles={['student']}>
      <ModernSidebar menuItems={studentMenu} pageTitle="Announcements">
        {loading ? (
          <Loading />
        ) : (
          <>
            {announcements.length > 0 ? (
              <div className="space-y-4">
                {announcements.map((announcement) => (
                  <div key={announcement._id} className="card hover:shadow-lg transition-all">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center flex-shrink-0">
                        <Icon name="announcement" className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2 flex-wrap">
                          <h3 className="font-bold text-lg text-gray-900">{announcement.title}</h3>
                          <span className={`badge ${getPriorityColor(announcement.priority)} flex-shrink-0`}>
                            {announcement.priority}
                          </span>
                          {announcement.subject && (
                            <span className="badge-info flex-shrink-0">
                              <Icon name="book" className="w-3.5 h-3.5 inline mr-1 align-middle" />
                              {announcement.subject}
                            </span>
                          )}
                        </div>
                        <p className="text-base text-gray-700 mb-3 whitespace-pre-wrap">{announcement.body}</p>
                        <div className="flex items-center gap-4 text-sm text-gray-500 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Icon name="user" className="w-4 h-4" />
                            {announcement.createdBy?.name || 'Teacher'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Icon name="book" className="w-4 h-4" />
                            <strong className="text-gray-600">Subject:</strong> {announcement.subject || '—'}
                          </span>
                          <span className="flex items-center gap-1">
                            <Icon name="calendar" className="w-4 h-4" />
                            {new Date(announcement.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {announcement.classId && (
                            <span className="flex items-center gap-1">
                              <Icon name="class" className="w-4 h-4" />
                              {announcement.classId.className || `${announcement.classId.gradeLevel || ''}${announcement.classId.section ? ' - ' + announcement.classId.section : ''}` || 'All Classes'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="card text-center py-12">
                <Icon name="announcement" className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                <p className="text-gray-500">No announcements yet.</p>
                <p className="text-xs text-gray-400 mt-1">Your teachers will post announcements here.</p>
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

