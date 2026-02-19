'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/context/AuthContext';
import { staffRegistryAPI, classAPI } from '@/utils/api';
import { GRADE_LEVELS, SECTIONS_BY_GRADE, SUBJECTS } from '@/utils/constants';
import Icon from '@/components/Icon';

const inputClass =
  'w-full px-4 py-3 rounded-xl border-2 border-white/30 bg-white/10 backdrop-blur-sm text-white placeholder-white/60 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-white/50 transition-all shadow-lg';
const selectClass =
  'w-full px-4 py-3 rounded-xl border-2 border-white/30 bg-white/10 backdrop-blur-sm text-white focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-white/50 transition-all shadow-lg [&>option]:bg-gray-800 [&>option]:text-white';
const labelClass = 'block text-white mb-2 font-medium text-sm drop-shadow-sm';

export default function RegisterFacultyPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    idNumber: '',
    password: '',
    confirmPassword: '',
    contact: '',
  });
  const [subjectAssignments, setSubjectAssignments] = useState([{ subject: '', gradeLevel: '', section: '' }]);
  const [advisory, setAdvisory] = useState({ gradeLevel: '', section: '', subject: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [advisoryTaken, setAdvisoryTaken] = useState([]);
  const [subjectTaken, setSubjectTaken] = useState([]);
  const { registerStaff } = useAuth();

  useEffect(() => {
    Promise.all([
      classAPI.getAdvisoryTaken().then((r) => setAdvisoryTaken(r.data || [])),
      classAPI.getSubjectAssignmentsTaken().then((r) => setSubjectTaken(r.data || [])),
    ]).catch(() => {});
  }, []);

  const sectionsForGrade = (grade) => (grade ? (SECTIONS_BY_GRADE[grade] || []) : []);

  const availableAdvisoryOptions = useMemo(() => {
    const takenSet = new Set(advisoryTaken.map((t) => `${t.gradeLevel}|${t.section}`));
    const list = [];
    GRADE_LEVELS.forEach((g) => {
      (SECTIONS_BY_GRADE[g] || []).forEach((s) => {
        if (!takenSet.has(`${g}|${s}`)) list.push({ gradeLevel: g, section: s });
      });
    });
    return list;
  }, [advisoryTaken]);

  const availableAdvisorySectionsForGrade = (grade) =>
    availableAdvisoryOptions.filter((o) => o.gradeLevel === grade).map((o) => o.section);

  const isSubjectClassTaken = (gradeLevel, section, subject) =>
    subjectTaken.some((t) => t.gradeLevel === gradeLevel && t.section === section && t.subject === subject);

  const availableSectionsForSubjectRow = (row) => {
    const sections = sectionsForGrade(row.gradeLevel);
    if (!row.subject) return sections;
    return sections.filter((s) => !isSubjectClassTaken(row.gradeLevel, s, row.subject));
  };

  const handleIdBlur = async () => {
    const id = formData.idNumber?.trim();
    if (!id) return;
    setLookupLoading(true);
    setError('');
    try {
      const { data } = await staffRegistryAPI.lookup(id);
      if (data.found) {
        setFormData((prev) => ({ ...prev, name: data.name || prev.name }));
      } else if (data.alreadyRegistered) {
        setError('This ID is already registered.');
      } else {
        setError('ID number not in the allowed list. Contact the school admin.');
      }
    } catch (_) {
      setError('Could not verify ID. Try again.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubjectRowChange = (index, field, value) => {
    const next = [...subjectAssignments];
    next[index] = { ...next[index], [field]: value };
    if (field === 'gradeLevel') next[index].section = '';
    if (field === 'subject') {
      const row = next[index];
      if (row.gradeLevel && row.section && isSubjectClassTaken(row.gradeLevel, row.section, value)) next[index].section = '';
    }
    setSubjectAssignments(next);
  };

  const addSubjectRow = () => {
    setSubjectAssignments([...subjectAssignments, { subject: '', gradeLevel: '', section: '' }]);
  };

  const removeSubjectRow = (index) => {
    if (subjectAssignments.length <= 1) return;
    setSubjectAssignments(subjectAssignments.filter((_, i) => i !== index));
  };

  const handleAdvisoryChange = (field, value) => {
    setAdvisory((prev) => ({ ...prev, [field]: value, ...(field === 'gradeLevel' ? { section: '' } : {}) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    const assignments = subjectAssignments
      .filter((row) => row.subject && row.gradeLevel && row.section)
      .map((row) => ({ subject: row.subject, gradeLevel: row.gradeLevel, section: row.section }));
    const advisoryPayload =
      advisory.gradeLevel && advisory.section
        ? { gradeLevel: advisory.gradeLevel, section: advisory.section, subject: advisory.subject || undefined }
        : null;
    setLoading(true);
    const result = await registerStaff({
      name: formData.name,
      email: formData.email,
      idNumber: formData.idNumber,
      password: formData.password,
      contact: formData.contact || undefined,
      advisory: advisoryPayload,
      subjectAssignments: assignments,
    });
    if (!result.success) {
      setError(result.error);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 overflow-hidden">
      <div className="absolute inset-0 z-0">
        <Image src="/logo2.jpg" alt="ZNHS Logo Background" fill className="object-cover" priority quality={90} />
        <div className="absolute inset-0 backdrop-blur-sm bg-gradient-to-br from-gray-900/80 via-blue-900/70 to-indigo-900/80" />
      </div>

      <div className="relative z-10 glass-dark rounded-3xl p-8 max-w-lg w-full shadow-2xl border border-white/30 max-h-[90vh] overflow-y-auto">
        <div className="text-center mb-6">
          <div className="w-20 h-20 relative mx-auto mb-3">
            <Image src="/znhslogo.png" alt="ZNHS Logo" fill className="object-contain drop-shadow-lg" />
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-1 drop-shadow-lg">Faculty Registration</h1>
          <p className="text-white/95 text-sm drop-shadow-md">Create your ZNHS faculty account</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-500/90 backdrop-blur-sm text-white px-4 py-3 rounded-xl flex items-center gap-2 text-sm border border-red-400/30">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className={labelClass}>ID Number (Employee ID) *</label>
            <div className="relative">
              <input
                type="text"
                name="idNumber"
                value={formData.idNumber}
                onChange={handleChange}
                onBlur={handleIdBlur}
                className={inputClass}
                placeholder="Enter ID then tab or click away to auto-fill name"
                required
              />
              {lookupLoading && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-white/70 text-sm">Checking...</span>}
            </div>
          </div>
          <div>
            <label className={labelClass}>Full Name *</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className={inputClass}
              placeholder="Auto-filled from ID or enter"
              required
            />
          </div>
          <div>
            <label className={labelClass}>Email *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className={inputClass}
              placeholder="your.email@example.com"
              required
            />
          </div>
          <div>
            <label className={labelClass}>Contact Number</label>
            <input
              type="tel"
              name="contact"
              value={formData.contact}
              onChange={handleChange}
              className={inputClass}
              placeholder="09XX XXX XXXX"
            />
          </div>

          <div className="border-t border-white/20 pt-4">
            <label className={labelClass}>Advisory Class (optional)</label>
            <p className="text-white/70 text-xs mb-2">Pick one class you will advise. Only classes without an adviser are listed.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <select
                  value={advisory.gradeLevel}
                  onChange={(e) => handleAdvisoryChange('gradeLevel', e.target.value)}
                  className={selectClass}
                >
                  <option value="">Grade</option>
                  {GRADE_LEVELS.filter((g) => availableAdvisorySectionsForGrade(g).length > 0).map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <select
                  value={advisory.section}
                  onChange={(e) => handleAdvisoryChange('section', e.target.value)}
                  className={selectClass}
                  disabled={!advisory.gradeLevel}
                >
                  <option value="">Section</option>
                  {availableAdvisorySectionsForGrade(advisory.gradeLevel).map((sec) => (
                    <option key={sec} value={sec}>{sec}</option>
                  ))}
                </select>
              </div>
              <div>
                <select
                  value={advisory.subject}
                  onChange={(e) => handleAdvisoryChange('subject', e.target.value)}
                  className={selectClass}
                >
                  <option value="">Subject</option>
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="border-t border-white/20 pt-4">
            <div className="flex items-center justify-between mb-3">
              <label className={labelClass}>Subject & Class *</label>
              <button
                type="button"
                onClick={addSubjectRow}
                className="text-sm bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-lg transition-colors"
              >
                + Add
              </button>
            </div>
            <p className="text-white/70 text-xs mb-2">Select grade, section, then subject for each class you teach. Already-assigned slots are hidden.</p>
            <div className="space-y-3">
              {subjectAssignments.map((row, index) => (
                <div key={index} className="flex gap-2 items-end flex-wrap">
                  <div className="flex-1 min-w-[90px]">
                    <select
                      value={row.gradeLevel}
                      onChange={(e) => handleSubjectRowChange(index, 'gradeLevel', e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Grade</option>
                      {GRADE_LEVELS.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 min-w-[100px]">
                    <select
                      value={row.section}
                      onChange={(e) => handleSubjectRowChange(index, 'section', e.target.value)}
                      className={selectClass}
                      disabled={!row.gradeLevel}
                    >
                      <option value="">Section</option>
                      {availableSectionsForSubjectRow(row).map((sec) => (
                        <option key={sec} value={sec}>{sec}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 min-w-[100px]">
                    <select
                      value={row.subject}
                      onChange={(e) => handleSubjectRowChange(index, 'subject', e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Subject</option>
                      {SUBJECTS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSubjectRow(index)}
                    className="p-2 text-red-300 hover:text-red-200 hover:bg-red-500/20 rounded-lg transition-colors"
                    aria-label="Remove row"
                  >
                    <Icon name="close" className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={labelClass}>Password *</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                className={inputClass}
                placeholder="At least 6 characters"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/80 hover:text-white"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <Icon name={showPassword ? 'close' : 'view'} className="w-5 h-5" />
              </button>
            </div>
          </div>
          <div>
            <label className={labelClass}>Confirm Password *</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={inputClass}
                placeholder="Re-enter password"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/80 hover:text-white"
                aria-label={showConfirmPassword ? 'Hide' : 'Show'}
              >
                <Icon name={showConfirmPassword ? 'close' : 'view'} className="w-5 h-5" />
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white font-bold py-3 rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all shadow-xl disabled:opacity-50 border border-white/20"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Creating Account...
              </span>
            ) : (
              'Register'
            )}
          </button>
        </form>

        <div className="mt-5 text-center space-y-2">
          <p className="text-white/90 text-sm">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold hover:text-white hover:underline">
              Login here
            </Link>
          </p>
          <Link href="/" className="text-white/80 text-sm inline-flex items-center gap-1 hover:text-white">
            <span>←</span> Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
