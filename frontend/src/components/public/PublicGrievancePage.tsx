import React, { useState } from 'react';
import { MessageSquare, Save, X, CheckCircle2 } from 'lucide-react';

const DEPARTMENTS = ['HSE & Safety', 'Operations', 'HR', 'Maintenance', 'Admin'];
const CATEGORIES = [
  'Salary / Payroll',
  'Working Conditions',
  'Harassment / Behavior',
  'Safety Concern',
  'Discrimination',
  'Management / Policy',
  'Other',
];
const STATUSES = ['Open', 'In Progress', 'Resolved / Closed'];

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

const emptyForm = () => ({
  employeeName: '',
  isAnonymous: false,
  department: '',
  category: '',
  dateReported: new Date().toISOString().slice(0, 10),
  description: '',
  status: 'Open',
});

export const PublicGrievancePage: React.FC = () => {
  const [form, setForm] = useState(emptyForm());
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [ref, setRef] = useState('');
  const [formError, setFormError] = useState('');
  const [empSuggestions, setEmpSuggestions] = useState<string[]>([]);
  const [showEmpSuggestions, setShowEmpSuggestions] = useState(false);

  const fetchEmpSuggestions = async (query: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/public/employee-names?search=${encodeURIComponent(query)}`);
      if (res.ok) {
        const names = await res.json();
        setEmpSuggestions(names);
        setShowEmpSuggestions(names.length > 0);
      } else {
        setEmpSuggestions([]);
        setShowEmpSuggestions(false);
      }
    } catch {
      setEmpSuggestions([]);
      setShowEmpSuggestions(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    setStatus('idle');

    if (!form.department) {
      setFormError('Department / Site is required.');
      return;
    }
    if (!form.category) {
      setFormError('Grievance Category is required.');
      return;
    }
    if (!form.dateReported) {
      setFormError('Date Reported is required.');
      return;
    }
    if (!form.description.trim()) {
      setFormError('Description is required.');
      return;
    }
    if (!form.status) {
      setFormError('Status is required.');
      return;
    }
    if (!form.isAnonymous && !form.employeeName.trim()) {
      setFormError('Employee Name is required, or select Anonymous.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        employeeName: form.isAnonymous ? 'Anonymous' : form.employeeName.trim(),
        isAnonymous: form.isAnonymous ? 'true' : 'false',
        department: form.department.trim(),
        grievanceCategory: form.category.trim(),
        grievanceDate: form.dateReported,
        grievanceDescription: form.description.trim(),
        grievanceStatus: form.status.trim(),
        status: form.status.trim(),
      };

      const res = await fetch(`${API_BASE}/api/public/grievance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.status === 429) {
        setStatus('error');
        setMessage('Too many submissions. Please try again later.');
        setSubmitting(false);
        return;
      }

      if (!res.ok) {
        let detail = 'Submission failed.';
        try {
          const err = await res.json();
          if (err && err.errors && Array.isArray(err.errors)) {
            detail = err.errors.join(' ');
          } else if (err && typeof err.detail === 'string') {
            detail = err.detail;
          }
        } catch {
          // use default
        }
        setStatus('error');
        setMessage(detail);
        setSubmitting(false);
        return;
      }

      const data = await res.json();
      setRef(data.referenceNumber || data.grievanceId || '');
      setMessage(data.message || 'Grievance submitted successfully.');
      setStatus('success');
      setForm(emptyForm());
    } catch {
      setStatus('error');
      setMessage('Unable to reach the server. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F4F6]">
      {/* Header */}
      <header className="bg-[#063626] text-white px-4 py-3 shadow-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-[16px] font-bold leading-tight">Register Grievance</h1>
              <p className="text-[12px] text-[#CBD5E1]">Submit a workplace grievance — no login required.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              window.location.href = '/';
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
            title="Back to portal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">
        {status === 'success' ? (
          <div
            className="rounded-xl border border-[#DCFCE7] bg-[#ECFDF5] px-5 py-4 shadow-sm"
            role="status"
            aria-label="Submission success"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-[#063626]">Grievance Submitted</h2>
                <p className="text-[13px] text-[#064E3B]">{message}</p>
              </div>
            </div>
            {ref && (
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-semibold text-[#063626]">Reference Number:</span>
                <span className="font-mono text-[13px] font-bold text-[#063626]">{ref}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setStatus('idle');
                setMessage('');
                setRef('');
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#063626] px-[18px] py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D]"
            >
              <Save className="h-4 w-4" /> Submit Another Grievance
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="bg-white border border-[#CBD5E1] rounded-xl p-5 sm:p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                  <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#063626]" />
                  <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>
                    Grievance Management
                  </span>
                </div>

                {formError && (
                  <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                    {formError}
                  </div>
                )}

                <p className="mb-4 text-[12px] text-slate-500">
                  <span className="text-[#EF4444] font-bold">*</span> Fields marked are required.
                </p>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Employee Name */}
                  <div className="relative">
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Employee Name <span className="text-[#EF4444]">*</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        disabled={form.isAnonymous}
                        value={form.employeeName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((prev) => ({ ...prev, employeeName: val, isAnonymous: false }));
                          if (val.trim() && !form.isAnonymous) {
                            fetchEmpSuggestions(val);
                          } else {
                            setEmpSuggestions([]);
                            setShowEmpSuggestions(false);
                          }
                        }}
                        onFocus={() => {
                          if (!form.isAnonymous) {
                            fetchEmpSuggestions(form.employeeName);
                          }
                        }}
                        onBlur={() => {
                          setTimeout(() => setShowEmpSuggestions(false), 150);
                        }}
                        placeholder="Search by employee name or ID..."
                        className="flex-1 h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                      />
                      {showEmpSuggestions && empSuggestions.length > 0 && (
                        <div className="absolute z-10 mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white shadow-lg max-h-48 overflow-y-auto">
                          {empSuggestions.map((name) => (
                            <button
                              key={name}
                              type="button"
                              onClick={() => {
                                setForm((prev) => ({ ...prev, employeeName: name, isAnonymous: false }));
                                setEmpSuggestions([]);
                                setShowEmpSuggestions(false);
                              }}
                              className="w-full text-left px-3 py-2 text-[13px] text-slate-900 hover:bg-[#F3F4F6] hover:text-[#063626] transition"
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                      )}
                      <label className="flex shrink-0 items-center gap-2 text-[13px] font-semibold text-[#334155]">
                        <input
                          type="checkbox"
                          checked={form.isAnonymous}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              isAnonymous: e.target.checked,
                              employeeName: e.target.checked ? 'Anonymous' : '',
                              department: e.target.checked ? '' : prev.department,
                            }))
                          }
                          className="h-4 w-4 accent-[#063626]"
                        />
                        Anonymous
                      </label>
                    </div>
                  </div>

                  {/* Department / Site */}
                  <div>
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Department / Site <span className="text-[#EF4444]">*</span>
                    </label>
                    <select
                      value={form.department}
                      onChange={(e) => setForm((prev) => ({ ...prev, department: e.target.value }))}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    >
                      <option value="">Select department / site</option>
                      {DEPARTMENTS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Grievance Category */}
                  <div>
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Grievance Category <span className="text-[#EF4444]">*</span>
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    >
                      <option value="">Select category</option>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Date Reported */}
                  <div>
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Date Reported <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="date"
                      value={form.dateReported}
                      onChange={(e) => setForm((prev) => ({ ...prev, dateReported: e.target.value }))}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Status <span className="text-[#EF4444]">*</span>
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Description */}
                  <label className="block sm:col-span-2">
                    <span className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Description <span className="text-[#EF4444]">*</span>
                    </span>
                    <textarea
                      value={form.description}
                      onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                      rows={4}
                      placeholder="Describe the grievance in detail..."
                      className="w-full resize-y rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-[14px] leading-relaxed text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </label>
                </div>

              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setForm(emptyForm())}
                  disabled={submitting}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-[18px] py-[9px] text-[13px] font-semibold text-[#334155] transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#063626] px-5 py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Submitting...' : <><Save className="h-4 w-4" /> Register Grievance</>}
                </button>
              </div>
            </form>

            {status === 'error' && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-700 shadow-sm">
                {message}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="bg-[#063626] text-white px-4 py-3">
        <div className="max-w-6xl mx-auto text-[12px] text-[#CBD5E1] text-center">
          SUSTAIN 360 ESG Social &bull; Public Grievance Portal
        </div>
      </footer>
    </div>
  );
};

export default PublicGrievancePage;
