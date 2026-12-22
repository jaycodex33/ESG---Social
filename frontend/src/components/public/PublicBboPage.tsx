import React, { useCallback, useRef, useState } from 'react';
import { Camera, CheckCircle2, FileImage, Save, X } from 'lucide-react';

const OBSERVATION_TYPES = [
  'Safe Act',
  'At-Risk Behavior',
  'Unsafe Condition',
  'Near Miss',
];
const BEHAVIOR_CATEGORIES = [
  'PPE Usage',
  'Housekeeping',
  'Material Handling',
  'Electrical Safety',
  'Working at Height',
  'Tool & Equipment Use',
  'Fire & Emergency Preparedness',
  'Chemical & Hazardous Material',
  'Ergonomics & Manual Handling',
];

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const VALID_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

const emptyForm = () => ({
  employeeName: '',
  observationType: '',
  behaviorCategory: '',
  observationDescription: '',
  immediateAction: '',
  followUpRequired: 'No',
});

export const PublicBboPage: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(emptyForm());
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [ref, setRef] = useState('');
  const [analysis, setAnalysis] = useState<{
    observationType?: string;
    behaviorCategory?: string;
    riskLevel?: string;
    riskScore?: number;
    confidence?: number;
    analysisSummary?: string;
    detectedFeatures?: string[];
    previewUrl?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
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

  const imageUrl = imageFile ? URL.createObjectURL(imageFile) : '';

  const handleImageChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    const ext = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
      : '';
    if (!VALID_EXTENSIONS.includes(ext)) {
      setFormError('Unsupported file type. Allowed: JPG, JPEG, PNG, WEBP.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFormError('File too large. Maximum size is 10 MB.');
      return;
    }
    setImageFile(file);
    setFormError('');
  }, []);

  const retakeImage = useCallback(() => {
    setImageFile(null);
    setAnalysis(null);
    setForm(emptyForm());
    setFormError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError('');
    setStatus('idle');

    if (!imageFile) {
      setFormError('Please capture or upload an image.');
      return;
    }

    const payload = new FormData();
    payload.append('file', imageFile);
    payload.append('employeeName', form.employeeName.trim());
    payload.append('observationType', form.observationType);
    payload.append('behaviorCategory', form.behaviorCategory);
    payload.append('observationDescription', form.observationDescription);
    payload.append('immediateAction', form.immediateAction);
    payload.append('followUpRequired', form.followUpRequired);

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/public/bbo`, {
        method: 'POST',
        body: payload,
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
          if (err && typeof err.detail === 'string') detail = err.detail;
        } catch {
          // use default
        }
        setStatus('error');
        setMessage(detail);
        setSubmitting(false);
        return;
      }

      const data = await res.json();
      setRef(data.referenceNumber || data.reportId || '');
      setAnalysis({
        observationType: data.observationType,
        behaviorCategory: data.behaviorCategory,
        riskLevel: data.riskLevel,
        riskScore: data.riskScore,
        confidence: data.confidence,
        analysisSummary: data.analysisSummary,
        detectedFeatures: data.detectedFeatures,
        previewUrl: data.previewUrl,
      });
      setMessage(data.message || 'BBO observation submitted successfully.');
      setStatus('success');
    } catch {
      setStatus('error');
      setMessage('Unable to reach the server. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  const riskBadgeCls = (level: string): string => {
    switch (level) {
      case 'Critical':
        return 'bg-[#FEE2E2] text-[#991B1B]';
      case 'High':
        return 'bg-[#FECACA] text-[#DC2626]';
      case 'Medium':
        return 'bg-[#FEF3C7] text-[#92400E]';
      case 'Low':
        return 'bg-[#DCFCE7] text-[#15803D]';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F4F6]">
      {/* Header */}
      <header className="bg-[#063626] text-white px-4 py-3 shadow-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-[16px] font-bold leading-tight">BBO Observation</h1>
              <p className="text-[12px] text-[#CBD5E1]">Behavior Based Observation — capture a hazard, no login required.</p>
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
                <h2 className="text-[16px] font-bold text-[#063626]">BBO Observation Submitted</h2>
                <p className="text-[13px] text-[#064E3B]">{message}</p>
              </div>
            </div>
            {ref && (
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[13px] font-semibold text-[#063626]">Reference Number:</span>
                <span className="font-mono text-[13px] font-bold text-[#063626]">{ref}</span>
              </div>
            )}
            {analysis && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white p-3 rounded-lg border border-[#CBD5E1]">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Risk Level</p>
                  <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${riskBadgeCls(analysis.riskLevel || 'Low')}`}>
                    {analysis.riskLevel}
                  </span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-[#CBD5E1]">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Risk Score</p>
                  <span className="text-[13px] font-bold text-[#0F172A]">{analysis.riskScore ?? 0}</span>
                </div>
                <div className="bg-white p-3 rounded-lg border border-[#CBD5E1]">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Confidence</p>
                  <span className="text-[13px] font-bold text-[#0F172A]">{analysis.confidence ?? 0}%</span>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setStatus('idle');
                setMessage('');
                setRef('');
                setAnalysis(null);
                retakeImage();
              }}
              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#063626] px-[18px] py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D]"
            >
              <Save className="h-4 w-4" /> Submit Another Observation
            </button>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="bg-white border border-[#CBD5E1] rounded-xl p-5 sm:p-6 shadow-sm">
                <div className="mb-4 flex items-center gap-2">
                  <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                  <Camera className="h-3.5 w-3.5 shrink-0 text-[#063626]" />
                  <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>
                    Behavior Based Observation
                  </span>
                </div>

                {formError && (
                  <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                    {formError}
                  </div>
                )}

                {/* Image upload section */}
                <div className="mb-4">
                  <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                    Workplace Photo <span className="text-[#EF4444]">*</span>
                  </label>
                  <div className="flex flex-col gap-3">
                    {!imageFile ? (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="flex-1 flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] border-dashed bg-white px-4 py-3 text-[13px] text-slate-600 hover:border-[#063626] hover:text-[#063626] transition"
                        >
                          <FileImage className="h-4 w-4" /> Choose Image
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp"
                          onChange={handleImageChange}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const input = fileInputRef.current;
                            if (!input) return;
                            input.type = 'file';
                            input.accept = 'image/*';
                            input.capture = 'environment';
                            input.click();
                          }}
                          className="flex-shrink-0 h-10 w-10 rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center text-slate-600 hover:border-[#063626] hover:text-[#063626] transition"
                          title="Use camera"
                        >
                          <Camera className="h-5 w-5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="relative w-full max-w-xs">
                          <img
                            src={imageUrl}
                            alt="Uploaded observation photo"
                            className="w-full rounded-lg border border-[#CBD5E1] bg-slate-100 object-cover"
                          />
                          <button
                            type="button"
                            onClick={retakeImage}
                            className="absolute right-1 top-1 rounded-full bg-red-500/90 text-white p-1 hover:bg-red-600 transition"
                            aria-label="Remove image"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {imageFile.name} &bull; {(imageFile.size / 1024).toFixed(1)} KB
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {/* Observation details */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="relative">
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Employee Name <span className="text-[#EF4444]">*</span>
                    </label>
                    <input
                      type="text"
                      value={form.employeeName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => ({ ...prev, employeeName: val }));
                        if (val.trim()) {
                          fetchEmpSuggestions(val);
                        } else {
                          setEmpSuggestions([]);
                          setShowEmpSuggestions(false);
                        }
                      }}
                      onFocus={() => {
                        fetchEmpSuggestions(form.employeeName);
                      }}
                      onBlur={() => {
                        setTimeout(() => setShowEmpSuggestions(false), 150);
                      }}
                      placeholder="Search by employee name or ID..."
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                    {showEmpSuggestions && empSuggestions.length > 0 && (
                      <div className="absolute z-10 mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white shadow-lg max-h-48 overflow-y-auto">
                        {empSuggestions.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onClick={() => {
                              setForm((prev) => ({ ...prev, employeeName: name }));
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
                  </div>
                  <div>
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Observation Type
                    </label>
                    <select
                      value={form.observationType}
                      onChange={(e) => setForm((prev) => ({ ...prev, observationType: e.target.value }))}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626]"
                    >
                      <option value="">Select type</option>
                      {OBSERVATION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Behavior Category
                    </label>
                    <select
                      value={form.behaviorCategory}
                      onChange={(e) => setForm((prev) => ({ ...prev, behaviorCategory: e.target.value }))}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626]"
                    >
                      <option value="">Select category</option>
                      {BEHAVIOR_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Observation Description
                    </label>
                    <textarea
                      value={form.observationDescription}
                      onChange={(e) => setForm((prev) => ({ ...prev, observationDescription: e.target.value }))}
                      rows={3}
                      placeholder="Briefly describe what you observed..."
                      className="w-full resize-y rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-[14px] leading-relaxed text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626]"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Follow Up Required
                    </label>
                    <select
                      value={form.followUpRequired}
                      onChange={(e) => setForm((prev) => ({ ...prev, followUpRequired: e.target.value }))}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626]"
                    >
                      <option value="No">No</option>
                      <option value="Yes">Yes</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={retakeImage}
                  disabled={submitting}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-[18px] py-[9px] text-[13px] font-semibold text-[#334155] transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  disabled={submitting || !imageFile}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#063626] px-5 py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Submitting...' : <><Save className="h-4 w-4" /> Submit Observation</>}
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
          SUSTAIN 360 ESG Social &bull; Public BBO Portal
        </div>
      </footer>
    </div>
  );
};

export default PublicBboPage;
