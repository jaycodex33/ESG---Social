import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Factory,
  Leaf,
  Loader2,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import type { AuthUser } from '../../hooks/useAuth';
import type { SignInHandler } from './AuthModal';

export type SignUpHandler = (payload: {
  fullName: string;
  email: string;
  password: string;
  company: string;
  role: string;
  sector: string;
}) => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;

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

interface ModuleTile {
  id: string;
  label: string;
  metric: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  bars: number[];
  highlights: string[];
}

const MODULE_TILES: ModuleTile[] = [
  {
    id: 'esg',
    label: 'ESG & CSR',
    metric: 'BRSR · GRI',
    caption: 'CSR impact, equal pay equity & community assessments with instant PDF/Excel exports.',
    icon: Leaf,
    accent: 'from-emerald-400 to-teal-300',
    bars: [48, 62, 74, 86, 94],
    highlights: ['CSR Activities', 'Equal Pay', 'Community Impact'],
  },
  {
    id: 'safety',
    label: 'AI Safety (BBO)',
    metric: 'ISO 45001',
    caption: 'QR mobile safety capture, near-miss triage & AI-assisted observation analytics.',
    icon: QrCode,
    accent: 'from-teal-300 to-cyan-300',
    bars: [55, 68, 72, 88, 96],
    highlights: ['Mobile QR Scan', 'Near-Miss Triage', 'Incident CAPA'],
  },
  {
    id: 'people',
    label: 'People & POSH',
    metric: '100% SLA',
    caption: 'Employee welfare records, confidential POSH tracking & grievance workflows.',
    icon: Users,
    accent: 'from-emerald-300 to-lime-300',
    bars: [60, 70, 82, 90, 98],
    highlights: ['Employee Master', 'POSH Cases', 'Grievance SLA'],
  },
];

interface LoginPageProps {
  onSignIn: SignInHandler;
  onSignUp: SignUpHandler;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onSignIn,
  onSignUp,
}) => {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const rememberMe = true;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline Create Account fields
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState(ROLES[0]);
  const [sector, setSector] = useState(SECTORS[0]);
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(true);

  const [selectedTileIdx, setSelectedTileIdx] = useState(0);
  const [cyclePaused, setCyclePaused] = useState(false);

  useEffect(() => {
    if (cyclePaused) return;
    const id = window.setInterval(() => {
      setSelectedTileIdx((prev) => (prev + 1) % MODULE_TILES.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [cyclePaused]);

  const activeTile = MODULE_TILES[selectedTileIdx];

  const handleCapsLockCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Please enter both your username and password.');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      const res = await onSignIn(email.trim(), password, rememberMe);
      if (!res.ok) {
        setError(res.error || 'Invalid username or password. Please try again.');
      }
    } catch {
      setError('Something went wrong while signing in. Please try again.');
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
      setError('Please accept the SUSTAIN 360 Data Governance Charter & Privacy Policy.');
      return;
    }

    setSubmitting(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 450));
      const res = await onSignUp({
        fullName: fullName.trim(),
        email: signupEmail.trim(),
        password: signupPassword,
        company: company.trim(),
        role,
        sector,
      });
      if (!res.ok) {
        setError(res.error || 'Unable to create account.');
      }
    } catch {
      setError('Something went wrong while creating your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const isSignupEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(signupEmail.trim());
  const passwordsMatch =
    confirmPassword.length > 0 && signupPassword.length > 0 && signupPassword === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && signupPassword !== confirmPassword;

  const passwordStrength = (() => {
    if (!signupPassword) return { score: 0, label: '', barCls: 'bg-slate-200', textCls: 'text-slate-400' };
    let score = 0;
    if (signupPassword.length >= 6) score += 1;
    if (signupPassword.length >= 10) score += 1;
    if (/[A-Z]/.test(signupPassword) && /[a-z]/.test(signupPassword)) score += 1;
    if (/\d/.test(signupPassword) || /[^A-Za-z0-9]/.test(signupPassword)) score += 1;
    if (score <= 1) return { score: 1, label: 'Weak', barCls: 'bg-rose-500', textCls: 'text-rose-600' };
    if (score === 2) return { score: 2, label: 'Fair', barCls: 'bg-amber-500', textCls: 'text-amber-600' };
    if (score === 3) return { score: 3, label: 'Good', barCls: 'bg-teal-500', textCls: 'text-teal-600' };
    return { score: 4, label: 'Strong', barCls: 'bg-emerald-600', textCls: 'text-emerald-700' };
  })();

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-y-auto text-white"
      style={{
        background:
          'radial-gradient(circle at 12% 15%, rgba(16, 185, 129, 0.22), transparent 38%), radial-gradient(circle at 88% 82%, rgba(13, 148, 136, 0.24), transparent 42%), linear-gradient(145deg, #021811 0%, #063626 48%, #04251a 100%)',
      }}
    >
      {/* Architectural Grid & Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none fixed -left-28 top-16 h-80 w-80 rounded-full bg-[#10B981]/20 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="animate-float-slow pointer-events-none fixed -right-24 bottom-8 h-96 w-96 rounded-full bg-[#0D9488]/25 blur-[130px]"
        style={{ animationDelay: '2.2s', animationDuration: '6.5s' }}
      />

      {/* Main Centered Bento Workspace */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1140px] flex-1 items-center justify-center px-4 py-5 sm:px-8">
        <div className="animate-fade-slide-up grid w-full overflow-hidden rounded-[28px] border border-white/15 bg-white/[0.06] shadow-[0_32px_90px_-28px_rgba(0,0,0,0.75)] backdrop-blur-xl lg:min-h-[630px] lg:grid-cols-12">
          {/* Left Bento Column: Command Overview & Interactive Modules */}
          <section className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 lg:p-9">
            <div>
              <div
                className="dash-fade-up inline-flex items-center gap-2 rounded-full border border-[#5EEAD4]/25 bg-[#0D9488]/20 px-3 py-1"
                style={{ animationDelay: '100ms' }}
              >
                <span className="relative flex h-2 w-2">
                  <span className="sustain-radar-ring" />
                  <span className="sustain-badge-pulse h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#5EEAD4]">
                  SUSTAIN 360 Enterprise
                </span>
              </div>

              <h1
                className="dash-fade-up mt-4 text-[26px] font-extrabold leading-[1.12] tracking-tight text-white sm:text-[32px]"
                style={{ animationDelay: '220ms' }}
              >
                Unified{' '}
                <span className="bg-gradient-to-r from-[#5EEAD4] via-emerald-300 to-teal-200 bg-clip-text text-transparent">
                  ESG, Safety &amp; Social
                </span>{' '}
                Command Center
              </h1>

              <p
                className="dash-fade-up mt-2.5 max-w-md text-[13px] leading-relaxed text-emerald-50/70"
                style={{ animationDelay: '320ms' }}
              >
                Sign in to monitor sustainability KPIs, mobile QR safety observations, and
                workforce compliance in real time.
              </p>

              {/* Interactive Module Selector Cards */}
              <div
                className="mt-6 space-y-3"
                onMouseEnter={() => setCyclePaused(true)}
                onMouseLeave={() => setCyclePaused(false)}
              >
                <div className="grid grid-cols-3 gap-2">
                  {MODULE_TILES.map((tile, idx) => {
                    const Icon = tile.icon;
                    const active = idx === selectedTileIdx;
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        onClick={() => {
                          setSelectedTileIdx(idx);
                          setCyclePaused(true);
                        }}
                        style={{ animationDelay: `${380 + idx * 90}ms` }}
                        className={`dash-fade-up flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition-all duration-300 hover:-translate-y-0.5 ${
                          active
                            ? 'border-[#5EEAD4]/50 bg-white/[0.14] shadow-lg'
                            : 'border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <Icon
                            className={`h-4 w-4 transition-transform duration-300 ${
                              active ? 'scale-110 text-[#5EEAD4]' : 'text-emerald-200/70'
                            }`}
                          />
                          <span className="text-[9.5px] font-bold uppercase tracking-wider text-[#5EEAD4]/90">
                            {tile.metric}
                          </span>
                        </div>
                        <span className="text-[11.5px] font-bold text-white">{tile.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Telemetry Detail Box */}
                <div
                  key={activeTile.id}
                  className="animate-fade-slide-up rounded-2xl border border-white/15 bg-[#031F16]/70 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br ${activeTile.accent} text-[#04291E] shadow-sm`}
                      >
                        <activeTile.icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-[12.5px] font-bold text-white">{activeTile.label}</p>
                        <p className="text-[10.5px] font-medium text-[#5EEAD4]">
                          {activeTile.metric} Assurance Ready
                        </p>
                      </div>
                    </div>

                    {/* Mini Live Bar Sparkline */}
                    <div className="flex h-7 items-end gap-1" aria-hidden="true">
                      {activeTile.bars.map((heightPct, i) => (
                        <span
                          key={i}
                          className="animate-bar-grow w-1.5 origin-bottom rounded-t bg-gradient-to-t from-[#0D9488] to-[#5EEAD4]"
                          style={{
                            height: `${heightPct}%`,
                            animationDelay: `${i * 110}ms`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2.5 text-[11.5px] leading-relaxed text-emerald-50/75">
                    {activeTile.caption}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {activeTile.highlights.map((chip, chipIdx) => (
                      <span
                        key={chip}
                        className="dash-fade-up inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-semibold text-emerald-100"
                        style={{ animationDelay: `${120 + chipIdx * 90}ms` }}
                      >
                        <CheckCircle2 className="h-3 w-3 text-[#5EEAD4]" />
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Workspace Capabilities Summary Strip */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: '4 Pillars', label: 'Welfare · Safety · ESG' },
                    { value: 'PDF & XLSX', label: 'Audit-Ready Exports' },
                    { value: 'Mobile QR', label: 'Instant Field Capture' },
                  ].map((stat, statIdx) => (
                    <div
                      key={stat.value}
                      style={{ animationDelay: `${560 + statIdx * 100}ms` }}
                      className="dash-fade-up rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2.5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#5EEAD4]/35 hover:bg-white/[0.08]"
                    >
                      <p className="text-[12px] font-extrabold text-[#5EEAD4]">{stat.value}</p>
                      <p className="mt-0.5 text-[10px] font-medium text-emerald-50/65">
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom Assurance Badges */}
            <div
              className="dash-fade-up mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-emerald-100/60"
              style={{ animationDelay: '780ms' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#5EEAD4]" />
                TLS 1.3 · RBAC Protected
              </span>
              <span>© 2026 SUSTAIN 360</span>
            </div>
          </section>

          {/* Right Bento Column: Sign In / Create Account toggle */}
          <section className="flex min-h-[610px] flex-col justify-between bg-white p-6 text-slate-900 sm:p-8 lg:col-span-6 lg:min-h-[630px] lg:p-9">
            <div className="flex flex-1 flex-col justify-center">
              {/* Animated progress bar when signing in */}
              {submitting && (
                <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="animate-progress-slide h-full w-1/2 rounded-full bg-gradient-to-r from-[#063626] via-[#0D9488] to-emerald-400" />
                </div>
              )}

              <div
                key={`heading-${authMode}`}
                className="dash-fade-up flex items-start justify-between gap-3"
                style={{ animationDelay: '120ms' }}
              >
                <div>
                  <h2 className="text-[24px] font-extrabold tracking-tight text-[#0F172A] sm:text-[26px]">
                    {authMode === 'signin' ? 'Sign In' : 'Create Account'}
                  </h2>
                  <p className="mt-1 text-[12.5px] text-slate-600">
                    {authMode === 'signin'
                      ? 'Enter your username and password.'
                      : 'Set up your organization profile to access SUSTAIN 360.'}
                  </p>
                </div>
              </div>

            {error && (
              <div
                role="alert"
                className="animate-fade-slide-up mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[12px] font-medium text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {authMode === 'signin' ? (
              <form onSubmit={handleSubmit} className="dash-fade-up mt-5 space-y-4" style={{ animationDelay: '240ms' }}>
                <div>
                  <div className="mb-1.5">
                    <label
                      htmlFor="login-email"
                      className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F172A]"
                    >
                      Username
                    </label>
                  </div>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="login-email"
                      name="username"
                      type="text"
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your username"
                      disabled={submitting}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 text-[14px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15 disabled:opacity-70"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="login-password"
                      className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F172A]"
                    >
                      Password
                    </label>
                    {capsLockOn && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                        <AlertTriangle className="h-3 w-3" />
                        Caps Lock ON
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={handleCapsLockCheck}
                      onKeyUp={handleCapsLockCheck}
                      placeholder="Enter your password"
                      disabled={submitting}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-11 text-[14px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15 disabled:opacity-70"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="group relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#063626] via-[#094833] to-[#0D9488] text-[14px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(6,54,38,0.8)] transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_16px_30px_-12px_rgba(13,148,136,0.7)] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-[320%]"
                  />
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Login
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-[12px] text-slate-600">New to SUSTAIN 360?</p>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signup');
                      setError(null);
                    }}
                    className="font-semibold text-[#0D9488] transition hover:text-[#063626] hover:underline"
                  >
                    Create account
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSignUpSubmit} className="animate-fade-slide-up mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="signup-fullname"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        id="signup-fullname"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Rivera"
                        disabled={submitting}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-[13px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label
                        htmlFor="signup-email"
                        className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
                      >
                        Work Email
                      </label>
                      {isSignupEmailValid && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                          <CheckCircle2 className="h-3 w-3" /> Valid
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        id="signup-email"
                        type="email"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="alex@enterprise.com"
                        disabled={submitting}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-[13px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-company"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
                  >
                    Organization
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      id="signup-company"
                      type="text"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Global Renewables Ltd."
                      disabled={submitting}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-[13px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="signup-role"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
                    >
                      Role
                    </label>
                    <div className="relative">
                      <Briefcase className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <select
                        id="signup-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        disabled={submitting}
                        className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-8 text-[12.5px] font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="signup-sector"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
                    >
                      Industry Sector
                    </label>
                    <div className="relative">
                      <Factory className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <select
                        id="signup-sector"
                        value={sector}
                        onChange={(e) => setSector(e.target.value)}
                        disabled={submitting}
                        className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-8 text-[12.5px] font-medium text-slate-900 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15"
                      >
                        {SECTORS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="signup-password"
                        className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
                      >
                        Password
                      </label>
                      {passwordStrength.score > 0 && (
                        <span className={`text-[10px] font-bold ${passwordStrength.textCls}`}>
                          {passwordStrength.label}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <input
                        id="signup-password"
                        type={showPassword ? 'text' : 'password'}
                        value={signupPassword}
                        onChange={(e) => setSignupPassword(e.target.value)}
                        onKeyDown={handleCapsLockCheck}
                        onKeyUp={handleCapsLockCheck}
                        placeholder="Min 6 characters"
                        disabled={submitting}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-9 text-[13px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-4 focus:ring-[#0D9488]/15"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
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
                      <label
                        htmlFor="signup-confirm-password"
                        className="block text-[11px] font-bold uppercase tracking-[0.06em] text-[#0F172A]"
                      >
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
                      <CheckCircle2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="signup-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        onKeyDown={handleCapsLockCheck}
                        onKeyUp={handleCapsLockCheck}
                        placeholder="Re-enter password"
                        disabled={submitting}
                        className={`h-10 w-full rounded-xl border bg-slate-50/60 pl-9 pr-3 text-[13px] font-medium text-slate-900 placeholder:text-slate-400 outline-none transition focus:bg-white focus:ring-4 ${
                          passwordsMismatch
                            ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15'
                            : 'border-slate-200 focus:border-[#0D9488] focus:ring-[#0D9488]/15'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11.5px] text-slate-600">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => setAgreedTerms(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-[#0D9488] focus:ring-[#0D9488]/30"
                  />
                  <span>
                    I accept the <span className="font-semibold text-[#063626]">SUSTAIN 360 Data Governance Charter</span> &amp; Privacy Policy.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  aria-busy={submitting}
                  className="group flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#063626] via-[#094833] to-[#0D9488] text-[13.5px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(6,54,38,0.8)] transition-all duration-200 hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating Account...
                    </>
                  ) : (
                    <>
                      Create Account
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>

                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-[12px] text-slate-500">Already have an account?</p>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('signin');
                      setError(null);
                    }}
                    className="font-semibold text-[#0D9488] transition hover:text-[#063626] hover:underline"
                  >
                    Sign in
                  </button>
                </div>
              </form>
            )}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" /> Secure
              </span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default LoginPage;
