import React, { useEffect, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Building2,
  Briefcase,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Factory,
  Loader2,
  Sparkles,
  ChevronDown,
  AlertTriangle,
} from 'lucide-react';
import esgLogo from '../../../assets/esgq.png';
import jayLogo from '../../../assets/jay.png';
import { AuthUser } from '../../hooks/useAuth';

export type AuthMode = 'signin' | 'signup';

export type SignInHandler = (
  email: string,
  password: string,
  rememberMe?: boolean
) => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;

interface AuthModalProps {
  isOpen: boolean;
  initialMode: AuthMode;
  promptContext?: string | null;
  onClose: () => void;
  onSignIn: SignInHandler;
  onSignUp: (payload: {
    fullName: string;
    email: string;
    password: string;
    company: string;
    role: string;
    sector: string;
  }) => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
}

const ROLES = [
  'Chief Sustainability Officer',
  'ESG & Compliance Director',
  'Environmental Engineer',
  'Social Impact & HR Lead',
  'Corporate Governance Counsel',
  'Sustainability Analyst',
];

const SECTORS = [
  'Manufacturing & Industrial',
  'Energy & Utilities',
  'Technology & Cloud',
  'Financial Services',
  'Logistics & Supply Chain',
  'Healthcare & Life Sciences',
];

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  promptContext,
  onClose,
  onSignIn,
  onSignUp,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign In fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Sign Up fields
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState(ROLES[0]);
  const [sector, setSector] = useState(SECTORS[0]);
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [capsLockOn, setCapsLockOn] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setSubmitting(false);
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, submitting]);

  if (!isOpen) return null;

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginEmail.trim() || !loginPassword) {
      setError('Please enter both your work email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onSignIn(loginEmail, loginPassword, rememberMe);
      if (!res.ok) {
        setError(res.error || 'Invalid email or password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || !signupEmail.trim() || !company.trim()) {
      setError('Please fill in your full name, work email, and organization.');
      return;
    }
    if (signupPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!agreedTerms) {
      setError('Please accept the ESG Data Governance Charter and Privacy Policy.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onSignUp({
        fullName,
        email: signupEmail,
        password: signupPassword,
        company,
        role,
        sector,
      });
      if (!res.ok) {
        setError(res.error || 'Unable to create account.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isSignupEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim());

  const handleCapsLockCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const passwordChecks = {
    length: signupPassword.length >= 6,
    mixed: /[A-Z]/.test(signupPassword) && /[a-z]/.test(signupPassword),
    numOrSym: /\d/.test(signupPassword) || /[^A-Za-z0-9]/.test(signupPassword),
  };

  const passwordStrength = (() => {
    if (!signupPassword) return { score: 0, label: '', barCls: 'bg-slate-200', textCls: 'text-slate-400' };
    let score = 0;
    if (passwordChecks.length) score += 1;
    if (signupPassword.length >= 10) score += 1;
    if (passwordChecks.mixed) score += 1;
    if (passwordChecks.numOrSym) score += 1;
    if (score <= 1) return { score: 1, label: 'Weak', barCls: 'bg-rose-500', textCls: 'text-rose-600' };
    if (score === 2) return { score: 2, label: 'Fair', barCls: 'bg-amber-500', textCls: 'text-amber-600' };
    if (score === 3) return { score: 3, label: 'Good', barCls: 'bg-teal-500', textCls: 'text-teal-600' };
    return { score: 4, label: 'Strong', barCls: 'bg-emerald-600', textCls: 'text-emerald-700' };
  })();

  const passwordsMatch =
    confirmPassword.length > 0 && signupPassword.length > 0 && signupPassword === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && signupPassword !== confirmPassword;

  const signupCompletedSteps = [
    fullName.trim().length >= 2,
    isSignupEmailValid,
    company.trim().length >= 2,
    passwordChecks.length && passwordsMatch,
    agreedTerms,
  ].filter(Boolean).length;
  const signupProgressPct = Math.round((signupCompletedSteps / 5) * 100);

  const previewInitials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'S3';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'signin' ? 'Sign In to SUSTAIN 360' : 'Create SUSTAIN 360 Account'}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 transition-opacity"
        style={{
          backgroundColor: mode === 'signup' ? 'rgba(3, 24, 17, 0.72)' : 'rgba(255, 255, 255, 0.15)',
          backdropFilter: mode === 'signup' ? 'blur(10px)' : 'blur(3px)',
        }}
        onClick={() => !submitting && onClose()}
      />

      {/* Clean Focused Popup Window */}
      <div
        className={`animate-fade-slide-up relative z-10 w-full overflow-hidden rounded-[26px] border bg-white shadow-2xl ${
          mode === 'signup'
            ? 'max-w-4xl border-white/20 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.65)]'
            : 'max-w-lg border-slate-200'
        }`}
      >
        {/* Top Accent Strip */}
        <div className="relative h-1.5 w-full overflow-hidden bg-gradient-to-r from-[#0A3C2D] via-emerald-600 to-teal-500">
          {submitting && mode === 'signup' && (
            <div className="animate-progress-slide absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
          )}
        </div>

        {mode === 'signin' ? (
          <div className="relative max-h-[88vh] overflow-y-auto p-6 sm:p-8">
            <button
              type="button"
              onClick={() => !submitting && onClose()}
              aria-label="Close modal"
              className="absolute right-5 top-5 rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Brand & Mode Switcher */}
            <div className="mb-6 flex flex-col gap-4 pr-10">
              <img src={esgLogo} alt="ESG Management" className="h-12 w-auto self-start object-contain" />

              <div className="inline-flex w-fit rounded-2xl border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className="rounded-xl bg-white px-5 py-2 text-xs font-bold text-[#0A3C2D] shadow-sm transition-all"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="rounded-xl px-5 py-2 text-xs font-bold text-slate-600 transition-all hover:text-slate-900"
                >
                  Sign Up
                </button>
              </div>
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                Welcome back
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {promptContext || 'Sign in to access your SUSTAIN 360 sustainability workspace.'}
              </p>

              <form onSubmit={handleSignInSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0A3C2D] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0A3C2D] focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="flex cursor-pointer items-center gap-2 text-slate-600">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#0A3C2D] focus:ring-[#0A3C2D]"
                    />
                    Keep me signed in
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                    className="font-semibold text-[#0A3C2D] hover:text-[#083024]"
                  >
                    Create an account
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="blue-btn flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </div>

            <div className="mt-5 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-4 text-[14px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span>Enterprise-grade security · SUSTAIN 360 Platform</span>
            </div>
          </div>
        ) : (
          <div className="relative grid max-h-[90vh] overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
            {/* Left Dark-Emerald Live Onboarding Preview Rail */}
            <aside
              className="relative flex flex-col justify-between bg-[#063626] p-6 text-white lg:col-span-5 lg:p-7"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px), radial-gradient(circle at 18% 12%, rgba(16,185,129,0.28), transparent 45%), radial-gradient(circle at 85% 90%, rgba(13,148,136,0.24), transparent 45%), linear-gradient(155deg, #031f16 0%, #063626 55%, #074431 100%)',
                backgroundSize: '34px 34px, 34px 34px, auto, auto, auto',
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 rounded-xl bg-white px-2.5 py-1 shadow-md">
                    <img src={esgLogo} alt="Sustain360" className="h-6 w-auto object-contain" />
                  </div>
                  <img src={jayLogo} alt="Jay" className="h-6 w-auto object-contain opacity-95" />
                </div>

                <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#5EEAD4]/30 bg-[#0D9488]/25 px-3 py-1">
                  <Sparkles className="h-3.5 w-3.5 text-[#5EEAD4]" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5EEAD4]">
                    ESG Onboarding Studio
                  </span>
                </div>

                <h2 className="mt-3 text-[24px] font-extrabold leading-[1.15] tracking-tight text-white">
                  Create your ESG account
                </h2>
                <p className="mt-1.5 text-[12px] leading-relaxed text-emerald-100/75">
                  Configure your organization profile to unlock sustainability, safety, and people governance analytics.
                </p>

                {/* Live Workspace Profile Preview Card */}
                <div className="mt-5 rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#5EEAD4]">
                      Live Workspace Badge
                    </span>
                    <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      {signupProgressPct}% Ready
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#5EEAD4] to-emerald-400 text-sm font-extrabold text-[#04291E] shadow-sm">
                      {previewInitials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-bold text-white">
                        {fullName.trim() || 'Your Full Name'}
                      </p>
                      <p className="truncate text-[11px] font-medium text-emerald-100/80">
                        {role} · {company.trim() || 'Your Organization'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="rounded-lg border border-white/15 bg-white/[0.07] px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                      {sector}
                    </span>
                    {isSignupEmailValid && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[#5EEAD4]/30 bg-[#0D9488]/25 px-2 py-0.5 text-[10px] font-semibold text-[#5EEAD4]">
                        <CheckCircle2 className="h-3 w-3" /> Verified Email
                      </span>
                    )}
                  </div>

                  {/* Setup completion bar */}
                  <div className="mt-3.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#5EEAD4] to-emerald-300 transition-all duration-300"
                        style={{ width: `${signupProgressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Left Footer */}
              <div className="mt-6 flex items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-emerald-100/70">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#5EEAD4]" />
                  BRSR · GRI · ISO 45001
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className="font-semibold text-[#5EEAD4] hover:underline"
                >
                  Sign In instead
                </button>
              </div>
            </aside>

            {/* Right Crisp Registration Form */}
            <div className="relative flex flex-col justify-between bg-white p-5 sm:p-7 lg:col-span-7 lg:max-h-[90vh] lg:overflow-y-auto">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signin');
                        setError(null);
                      }}
                      className="rounded-lg px-3.5 py-1.5 text-[11.5px] font-bold text-slate-600 transition hover:text-slate-900"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signup');
                        setError(null);
                      }}
                      className="rounded-lg bg-white px-3.5 py-1.5 text-[11.5px] font-bold text-[#063626] shadow-sm"
                    >
                      Create Account
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => !submitting && onClose()}
                    aria-label="Close modal"
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {error && (
                  <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSignUpSubmit} className="mt-4 space-y-3.5">
                  {/* Section 01: Identity & Organization */}
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-3.5 sm:p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#063626]">
                        01 · Identity &amp; Organization
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        Step 1 of 2
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                            Full Name
                          </label>
                          <div className="relative">
                            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="Alex Rivera"
                              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:ring-4 focus:ring-[#0D9488]/15"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                              Work Email
                            </label>
                            {isSignupEmailValid && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                                <CheckCircle2 className="h-3 w-3" /> Valid
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                              type="email"
                              value={signupEmail}
                              onChange={(e) => setSignupEmail(e.target.value)}
                              placeholder="alex@enterprise.com"
                              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:ring-4 focus:ring-[#0D9488]/15"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                          Organization
                        </label>
                        <div className="relative">
                          <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={company}
                            onChange={(e) => setCompany(e.target.value)}
                            placeholder="Global Renewables Ltd."
                            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:ring-4 focus:ring-[#0D9488]/15"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                            Role
                          </label>
                          <div className="relative">
                            <Briefcase className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <select
                              value={role}
                              onChange={(e) => setRole(e.target.value)}
                              className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-10 pr-8 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:ring-4 focus:ring-[#0D9488]/15"
                            >
                              {ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          </div>
                        </div>

                        <div>
                          <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                            Industry Sector
                          </label>
                          <div className="relative">
                            <Factory className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <select
                              value={sector}
                              onChange={(e) => setSector(e.target.value)}
                              className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-10 pr-8 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:ring-4 focus:ring-[#0D9488]/15"
                            >
                              {SECTORS.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Section 02: Security Credentials */}
                  <div className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-3.5 sm:p-4">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-[#063626]">
                        02 · Security Credentials
                      </span>
                      <div className="flex items-center gap-2">
                        {capsLockOn && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                            <AlertTriangle className="h-3 w-3" /> Caps ON
                          </span>
                        )}
                        {passwordStrength.score > 0 && (
                          <span className={`text-[10.5px] font-bold ${passwordStrength.textCls}`}>
                            {passwordStrength.label}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                          Password
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={signupPassword}
                            onChange={(e) => setSignupPassword(e.target.value)}
                            onKeyDown={handleCapsLockCheck}
                            onKeyUp={handleCapsLockCheck}
                            placeholder="Min 6 characters"
                            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-xs font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:ring-4 focus:ring-[#0D9488]/15"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((p) => !p)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                          >
                            {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                        <div className="mt-1.5 grid grid-cols-4 gap-1" aria-hidden="true">
                          {[1, 2, 3, 4].map((seg) => (
                            <span
                              key={seg}
                              className={`h-1 rounded-full transition-colors ${
                                passwordStrength.score >= seg ? passwordStrength.barCls : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
                            Confirm Password
                          </label>
                          {passwordsMatch && (
                            <span className="text-[10px] font-bold text-emerald-600">Matched</span>
                          )}
                          {passwordsMismatch && (
                            <span className="text-[10px] font-bold text-rose-600">Mismatch</span>
                          )}
                        </div>
                        <div className="relative">
                          <CheckCircle2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            onKeyDown={handleCapsLockCheck}
                            onKeyUp={handleCapsLockCheck}
                            placeholder="Re-enter password"
                            className={`h-10 w-full rounded-xl border bg-white pl-10 pr-3 text-xs font-medium text-slate-900 outline-none transition focus:ring-4 ${
                              passwordsMismatch
                                ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                                : 'border-slate-200 focus:border-[#0D9488] focus:ring-[#0D9488]/15'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Password criteria chips */}
                    <div className="mt-2.5 flex flex-wrap gap-2 text-[10.5px]">
                      {[
                        { ok: passwordChecks.length, text: '6+ characters' },
                        { ok: passwordChecks.mixed, text: 'Upper & lowercase' },
                        { ok: passwordChecks.numOrSym, text: 'Number or symbol' },
                      ].map((rule) => (
                        <span
                          key={rule.text}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold transition ${
                            rule.ok
                              ? 'bg-emerald-100/80 text-emerald-800'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {rule.text}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Styled Charter Acceptance Card */}
                  <label
                    className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs transition ${
                      agreedTerms
                        ? 'border-emerald-200 bg-emerald-50/60 text-slate-700'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={agreedTerms}
                      onChange={(e) => setAgreedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0D9488] focus:ring-[#0D9488]/30"
                    />
                    <span className="leading-relaxed">
                      I accept the <span className="font-semibold text-[#063626]">SUSTAIN 360 Data Governance Charter</span> &amp; Privacy Policy.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#063626] via-[#0A4A35] to-[#0D9488] text-xs font-bold text-white shadow-[0_12px_24px_-12px_rgba(6,54,38,0.8)] transition-all duration-200 hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Create SUSTAIN 360 Account
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
