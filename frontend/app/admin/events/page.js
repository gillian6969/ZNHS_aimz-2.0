'use client';

import { useEffect, useState } from 'react';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Modal from '@/components/Modal';
import ConfirmModal from '@/components/ConfirmModal';
import Icon from '@/components/Icon';
import Pagination, { ROWS_OPTIONS } from '@/components/Pagination';
import Toast from '@/components/Toast';
import { eventAPI } from '@/utils/api';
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

export default function AdminEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    date: '',
    location: '',
  });

  useEffect(() => {
    fetchEvents();
  }, []);
  const filteredEvents = search
    ? events.filter((e) =>
        (e.title || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.description || '').toLowerCase().includes(search.toLowerCase()) ||
        (e.location || '').toLowerCase().includes(search.toLowerCase())
      )
    : events;
  useEffect(() => { setPage(1); }, [filteredEvents.length]);

  const fetchEvents = async () => {
    try {
      const { data } = await eventAPI.getAll();
      setEvents(data);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await eventAPI.create(formData);
      setToast({ isOpen: true, message: 'Event created successfully!', type: 'success' });
      setIsModalOpen(false);
      resetForm();
      fetchEvents();
    } catch (error) {
      setToast({ isOpen: true, message: error.response?.data?.message || 'Failed to create event', type: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!selectedEvent) return;
    
    try {
      await eventAPI.delete(selectedEvent._id);
      setToast({ isOpen: true, message: 'Event deleted successfully!', type: 'success' });
      setIsDeleteModalOpen(false);
      fetchEvents();
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to delete event', type: 'error' });
    }
  };

  const openDeleteModal = (event) => {
    setSelectedEvent(event);
    setIsDeleteModalOpen(true);
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      date: '',
      location: '',
    });
  };

  return (
    <ProtectedRoute allowedRoles={['admin']}>
      <ModernSidebar menuItems={adminMenu} pageTitle="Manage Events">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <button onClick={() => setIsModalOpen(true)} className="btn-primary flex items-center gap-2">
            <Icon name="add" className="w-4 h-4" />
            Add Event
          </button>
        </div>

        {loading ? (
          <Loading />
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-4 border-b border-gray-200 bg-gray-50/60">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[180px]">
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="input-field py-2 text-sm"
                    placeholder="Search title, description, location..."
                  />
                </div>
                <button type="button" onClick={() => setSearch('')} className="btn-outline py-2 px-3 text-sm">
                  Clear
                </button>
                <div className="w-20">
                  <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="input-field py-2 text-sm">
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
                    <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Date</th>
                    <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Location</th>
                    <th className="py-2.5 px-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Description</th>
                    <th className="py-2.5 px-4 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredEvents.length > 0 ? (
                    filteredEvents.slice((page - 1) * pageSize, page * pageSize).map((event) => (
                      <tr key={event._id} className="hover:bg-gray-50 transition-colors">
                        <td className="py-3 px-4 font-medium text-gray-900">{event.title}</td>
                        <td className="py-3 px-4 text-gray-700">{event.date ? new Date(event.date).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}</td>
                        <td className="py-3 px-4 text-gray-600">{event.location || '—'}</td>
                        <td className="py-3 px-4 text-sm text-gray-600 max-w-xs truncate" title={event.description}>{event.description || '—'}</td>
                        <td className="py-3 px-4 text-right">
                          <button onClick={() => openDeleteModal(event)} className="p-2 hover:bg-red-50 rounded-lg transition-colors" title="Delete"><Icon name="delete" className="w-4 h-4 text-red-600" /></button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="text-center py-12 text-gray-500">No events found</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination totalItems={filteredEvents.length} pageSize={pageSize} currentPage={page} onPageChange={setPage} onPageSizeChange={setPageSize} showRowsPerPage={false} />
          </div>
        )}

        <Toast isOpen={toast.isOpen} message={toast.message} type={toast.type} onClose={() => setToast({ ...toast, isOpen: false })} />

        {/* Add Event Modal */}
        <Modal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            resetForm();
          }}
          title="Add New Event"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="input-label">Event Title *</label>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="input-label">Description *</label>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                className="input-field"
                rows="3"
                required
              />
            </div>

            <div>
              <label className="input-label">Date & Time *</label>
              <input
                type="datetime-local"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="input-label">Location</label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleChange}
                className="input-field"
                placeholder="e.g., School Gymnasium"
              />
            </div>

            <div className="flex gap-3 pt-3">
              <button type="submit" className="btn-primary flex-1">
                Create Event
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  resetForm();
                }}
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
          title="Delete Event"
          message={`Are you sure you want to delete "${selectedEvent?.title}"?`}
          type="danger"
        />
      </ModernSidebar>
    </ProtectedRoute>
  );
}
