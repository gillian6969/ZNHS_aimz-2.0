'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import ModernSidebar from '@/components/ModernSidebar';
import ProtectedRoute from '@/components/ProtectedRoute';
import Toast from '@/components/Toast';
import { useAuth } from '@/context/AuthContext';
import { staffAPI, getAvatarUrl } from '@/utils/api';
import { normalizeSubjects } from '@/utils/normalize';
import { useState } from 'react';
import Loading from '@/components/Loading';

// Fixed staff/teacher menu — admin uses /admin/profile with admin menu
const staffMenu = [
  { label: 'Dashboard', href: '/staff/dashboard', iconName: 'dashboard' },
  { label: 'Gradebook', href: '/staff/gradebook', iconName: 'grades' },
  { label: 'Materials', href: '/staff/materials', iconName: 'book' },
  { label: 'Attendance', href: '/staff/attendance', iconName: 'calendar' },
  { label: 'Announcements', href: '/staff/announcements', iconName: 'announcement' },
  { label: 'Profile', href: '/staff/profile', iconName: 'user' },
  { label: 'Log Out', action: 'logout', iconName: 'logout' },
];

export default function StaffProfile() {
  const router = useRouter();
  const { user, setUser, loading: authLoading } = useAuth();
  const [isEditing, setIsEditing] = useState(false);

  // Admin should use /admin/profile so navbar stays consistent
  useEffect(() => {
    if (!authLoading && user?.role === 'admin') {
      router.replace('/admin/profile');
    }
  }, [authLoading, user?.role, router]);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    contact: '',
  });
  const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarCacheBuster, setAvatarCacheBuster] = useState(Date.now());
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);

  const handleEdit = () => {
    setFormData({
      name: user?.name || '',
      email: user?.email || '',
      contact: user?.contact || '',
    });
    setIsEditing(true);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setToast({ isOpen: true, message: 'Please upload an image file', type: 'error' });
      // Reset file input
      e.target.value = '';
      return;
    }

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setToast({ isOpen: true, message: 'Image size must be less than 5MB', type: 'error' });
      // Reset file input
      e.target.value = '';
      return;
    }

    setUploadingAvatar(true);
    try {
      const formDataToSend = new FormData();
      formDataToSend.append('avatar', file);
      
      console.log('Uploading avatar for user:', user._id);
      const response = await staffAPI.uploadAvatar(user._id, formDataToSend);
      const { data } = response;
      
      if (data.success === false) {
        throw new Error(data.message || 'Upload failed');
      }
      const updatedUser = data.user ? { ...user, ...data.user, _id: data.user._id ?? data.user.id } : { ...user, avatar: data.avatar };
      setUser(updatedUser);
      try {
        localStorage.setItem('user', JSON.stringify(updatedUser));
      } catch (_) {}
      setAvatarCacheBuster(Date.now());
      
      setToast({ isOpen: true, message: 'Avatar uploaded successfully! ✓', type: 'success' });
      // Reset file input for future uploads
      e.target.value = '';
    } catch (error) {
      console.error('Avatar upload error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to upload avatar';
      setToast({ isOpen: true, message: errorMessage, type: 'error' });
      // Reset file input on error
      e.target.value = '';
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  const handleSave = async () => {
    try {
      const updated = await staffAPI.update(user._id, formData);
      setUser({ ...user, ...formData });
      setToast({ isOpen: true, message: 'Profile updated successfully! ✓', type: 'success' });
      setIsEditing(false);
    } catch (error) {
      setToast({ isOpen: true, message: 'Failed to update profile', type: 'error' });
    }
  };

  const handleChangePassword = async () => {
    if (!passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword) {
      setToast({ isOpen: true, message: 'Please fill in all password fields', type: 'error' });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setToast({ isOpen: true, message: 'New password must be at least 6 characters long', type: 'error' });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setToast({ isOpen: true, message: 'New passwords do not match', type: 'error' });
      return;
    }

    setChangingPassword(true);
    try {
      await staffAPI.changePassword(user._id, passwordData.currentPassword, passwordData.newPassword);
      setToast({ isOpen: true, message: 'Password changed successfully! ✓', type: 'success' });
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowChangePassword(false);
    } catch (error) {
      setToast({ 
        isOpen: true, 
        message: error.response?.data?.message || 'Failed to change password', 
        type: 'error' 
      });
    } finally {
      setChangingPassword(false);
    }
  };
  
  if (authLoading || !user) {
    return (
      <ProtectedRoute allowedRoles={['teacher', 'admin']}>
        <Loading />
      </ProtectedRoute>
    );
  }

  if (user.role === 'admin') {
    return <Loading />;
  }

  return (
    <ProtectedRoute allowedRoles={['teacher', 'admin']}>
      <ModernSidebar menuItems={staffMenu} pageTitle="My Profile">

        <div className="max-w-2xl mx-auto">
          {/* Profile Header */}
          <div className="card mb-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="relative">
                  {user?.avatar ? (
                    <img
                      src={getAvatarUrl(user.avatar, avatarCacheBuster)}
                      alt={user?.name}
                      className="w-20 h-20 rounded-full object-cover border-4 border-green-500"
                    />
                  ) : (
                    <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-teal-600 rounded-full flex items-center justify-center">
                      <Icon name="teacher" className="w-10 h-10 text-white" />
                    </div>
                  )}
                  {isEditing && (
                    <label className="absolute bottom-0 right-0 bg-green-600 text-white rounded-full p-2 cursor-pointer hover:bg-green-700 transition-colors">
                      <Icon name="camera" className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="hidden"
                        disabled={uploadingAvatar}
                      />
                    </label>
                  )}
                </div>
                <div>
                  <h2>{user?.name}</h2>
                  <p className="text-sm text-gray-600">{user?.idNumber}</p>
                  <span className="badge-success mt-1">{user?.role}</span>
                </div>
              </div>
              {!isEditing && (
                <button onClick={handleEdit} className="btn-primary">
                  <Icon name="edit" className="w-5 h-5 inline-block mr-2" />
                  Edit Profile
                </button>
              )}
            </div>
          </div>

          {/* Professional Information */}
          <div className="card mb-5">
            <h3 className="mb-4">Professional Information</h3>
            <div className="space-y-4">
              <div>
                <label className="input-label">Full Name</label>
                {isEditing ? (
                  <input
                    type="text"
                    className="input-field"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                ) : (
                  <p className="text-base font-medium">{user?.name}</p>
                )}
              </div>
              <div>
                <label className="input-label">Employee ID</label>
                <p className="text-base font-medium text-gray-500">{user?.idNumber} (Cannot be changed)</p>
              </div>
              <div>
                <label className="input-label">Email Address</label>
                {isEditing ? (
                  <input
                    type="email"
                    className="input-field"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                ) : (
                  <p className="text-base">{user?.email}</p>
                )}
              </div>
              <div>
                <label className="input-label">Subject(s)</label>
                <p className="text-base font-medium text-gray-500">
                  {normalizeSubjects(user?.subjects).join(', ') || user?.subject || 'Not assigned'} (Cannot be changed)
                </p>
              </div>
              <div>
                <label className="input-label">Contact Number</label>
                {isEditing ? (
                  <input
                    type="text"
                    className="input-field"
                    value={formData.contact}
                    onChange={(e) => setFormData({ ...formData, contact: e.target.value })}
                    placeholder="Enter contact number"
                  />
                ) : (
                  <p className="text-base">{user?.contact || 'Not provided'}</p>
                )}
              </div>
            </div>

            {isEditing && (
              <div className="flex gap-3 mt-6">
                <button onClick={handleSave} className="btn-primary">
                  <Icon name="save" className="w-5 h-5 inline-block mr-2" />
                  Save Changes
                </button>
                <button onClick={handleCancel} className="btn-secondary">
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Account Information */}
          <div className="card mb-5">
            <h3 className="mb-4">Account Information</h3>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-500 mb-1">Role</p>
                <span className="badge-success capitalize">{user?.role}</span>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Account Created</p>
                <p className="text-base">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</p>
              </div>
            </div>
          </div>

          {/* Change Password */}
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h3>Change Password</h3>
              {!showChangePassword && (
                <button 
                  onClick={() => setShowChangePassword(true)}
                  className="btn-secondary text-sm"
                >
                  <Icon name="edit" className="w-4 h-4 inline-block mr-2" />
                  Change Password
                </button>
              )}
            </div>

            {showChangePassword ? (
              <div className="space-y-4">
                <div>
                  <label className="input-label">Current Password</label>
                  <input
                    type="password"
                    className="input-field"
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                    placeholder="Enter current password"
                  />
                </div>
                <div>
                  <label className="input-label">New Password</label>
                  <input
                    type="password"
                    className="input-field"
                    value={passwordData.newPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                    placeholder="Enter new password (min. 6 characters)"
                  />
                </div>
                <div>
                  <label className="input-label">Confirm New Password</label>
                  <input
                    type="password"
                    className="input-field"
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                    placeholder="Confirm new password"
                  />
                </div>
                <div className="flex gap-3 mt-4">
                  <button 
                    onClick={handleChangePassword} 
                    className="btn-primary"
                    disabled={changingPassword}
                  >
                    {changingPassword ? 'Changing...' : 'Change Password'}
                  </button>
                  <button 
                    onClick={() => {
                      setShowChangePassword(false);
                      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                    }}
                    className="btn-secondary"
                    disabled={changingPassword}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500">Click "Change Password" to update your password</p>
            )}
          </div>
        </div>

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
