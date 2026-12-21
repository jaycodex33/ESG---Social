import React, { useState } from 'react';
import {
  ArrowRight,
  Users,
  ShieldCheck,
  TrendingUp,
  CheckCircle2,
  Globe2,
  Compass,
  Award,
  BarChart3,
  FileCheck2,
  Sparkles,
  Building2,
  Scale,
  LogOut,
} from 'lucide-react';
import { ModuleId } from '../../types/esg';
import {
  SOCIAL_MODULE_ORDER,
  MODULE_CONFIGS,
} from '../../config/modulesRegistry';
import { MODULE_ICONS } from '../../constants/moduleIcons';
import { AuthUser } from '../../hooks/useAuth';
import { AuthMode } from '../auth/AuthModal';
import { EsgHeader } from './EsgHeader';
import { EsgFooter } from './EsgFooter';

interface EsgMainPortalProps {
  user: AuthUser | null;
  onOpenAuth: (mode: AuthMode, context?: string, targetModule?: ModuleId) => void;
  onEnterWorkspace: (targetModule?: ModuleId) => void;
  onSignOut: () => void;
  onNotify: (msg: string) => void;
}

type HeroTab = 'environment' | 'social';

const HERO_PILLAR_DATA: Record<
  HeroTab,
  {
    label: string;
    score: number;
    rating: string;
    trend: string;
    accent: string;
    ringStroke: string;
    bars: number[];
    metrics: Array<{ label: string; value: string; note: string }>;
  }
> = {
  environment: {
    label: 'Environmental Performance',
    score: 91,
    rating: 'AA+ Climate Leader',
    trend: '+6.4% YoY Improvement',
    accent: 'from-emerald-500 to-teal-500',
    ringStroke: '#10b981',
    bars: [58, 66, 72, 79, 85, 91],
    metrics: [
      { label: 'Water Circularity', value: '74.2%', note: 'ETP/STP Verified' },
      { label: 'Scope 1+2 Drop', value: '-18.4%', note: 'SBTi 1.5°C Path' },
      { label: 'Waste Diverted', value: '88.6%', note: 'Zero-to-Landfill' },
    ],
  },
  social: {
    label: 'Social & Workforce Impact',
    score: 87,
    rating: 'AA Workforce Equity',
    trend: '+4.8% YoY Improvement',
    accent: 'from-[#0A3C2D] to-emerald-600',
    ringStroke: '#0a3c2d',
    bars: [62, 68, 74, 78, 83, 87],
    metrics: [
      { label: 'Zero LTIR Streak', value: '142 Days', note: 'OSHA Compliant' },
      { label: 'Pay Parity', value: '0.99 : 1', note: 'GRI 405 Audited' },
    ],
  },
};

const STRATEGY_DETAILS: Record<
  HeroTab,
  {
    title: string;
    summary: string;
    standardFocus: string;
    targets: Array<{ name: string; current: number; goal: string }>;
    benchmarks: Array<{ label: string; baseline: string; current: string; target: string }>;
  }
> = {
  environment: {
    title: 'Environmental Stewardship & Decarbonization',
    summary:
      'Measure and reduce resource intensity across water intake, ambient air emissions, acoustic compliance, soil health, renewable energy procurement, and circular waste diversion.',
    standardFocus: 'Aligned with EU CSRD ESRS E1–E5, GHG Protocol, SBTi, and CPCB/WHO limits',
    targets: [
      { name: 'Renewable Energy Transition (Scope 2)', current: 76, goal: '100% by 2030' },
      { name: 'Closed-Loop Water Recycling Rate', current: 74, goal: '85% by 2028' },
      { name: 'Non-Hazardous Waste Diversion', current: 89, goal: '95% Zero-Landfill' },
    ],
    benchmarks: [
      { label: 'GHG Intensity', baseline: '4.8 tCO₂e', current: '3.1 tCO₂e', target: '1.5 tCO₂e' },
      { label: 'Water Recycled', baseline: '48.0%', current: '74.2%', target: '85.0%' },
      { label: 'Audit Pass Rate', baseline: '86.5%', current: '97.8%', target: '100%' },
    ],
  },
  social: {
    title: 'Workforce Wellbeing, Safety & Community Equity',
    summary:
      'Cultivate a zero-harm workplace and inclusive culture through proactive safety observations, equitable compensation ratios, and measurable CSR outreach.',
    standardFocus: 'Aligned with GRI 403/404/405, ISO 45001 OHS, and UN SDG 5 & 8',
    targets: [
      { name: 'Workplace Safety & PPE Adherence', current: 96, goal: 'Zero-Incident Culture' },
      { name: 'Leadership Gender & Inclusion Parity', current: 81, goal: '50% Representation' },
    ],
    benchmarks: [
      { label: 'LTIR Frequency', baseline: '1.42', current: '0.18', target: '0.00' },
      { label: 'CSR Beneficiaries', baseline: '14,200', current: '38,600', target: '50,000' },
    ],
  },
};

const MODULE_OUTCOME_TAGS: Partial<Record<ModuleId, string>> = {
  employeeWelfare: 'GRI 401 Workforce Metrics',
  safety: 'ISO 45001 & OSHA Safety',
};

const FRAMEWORKS = [
  'CSRD / ESRS',
  'ISSB IFRS S1 & S2',
  'GRI Universal 2021',
  'TCFD Climate',
  'SBTi Net-Zero',
  'CDP Disclosure',
  'EU Taxonomy',
  'SEBI BRSR Core',
  'ISO 14001 EMS',
  'ISO 45001 OHS',
];

const FRAMEWORK_CARDS = [
  {
    name: 'EU CSRD & ESRS',
    scope: 'Double Materiality',
    desc: 'Structured environmental, workforce, and business conduct disclosures mapped directly to ESRS E1–E5, S1–S4, and G1 datapoints.',
  },
  {
    name: 'ISSB IFRS S1 & S2',
    scope: 'Investor-Grade Climate',
    desc: 'Connects governance oversight, climate-related risks, and Scope 1–2 emissions intensity into consistent capital-market disclosures.',
  },
  {
    name: 'GRI Universal 2021',
    scope: 'Global Multi-Stakeholder',
    desc: 'Granular topic standards covering water effluents (303), emissions (305), occupational health (403), training (404), and anti-corruption (205).',
  },
  {
    name: 'SEBI BRSR Core',
    scope: 'Assurance Attributes',
    desc: 'Tracks intensity ratios, waste circularity, employee safety, gender parity, and statutory governance metrics ready for external assurance.',
  },
];

export const EsgMainPortal: React.FC<EsgMainPortalProps> = ({
  user,
  onOpenAuth,
  onEnterWorkspace,
  onSignOut,
  onNotify,
}) => {
  const [heroTab, setHeroTab] = useState<HeroTab>('environment');
  const [strategyTab, setStrategyTab] = useState<HeroTab>('environment');
  const [showcaseFilter, setShowcaseFilter] = useState<'all' | 'environment' | 'social'>('all');

  const activeHero = HERO_PILLAR_DATA[heroTab];
  const activeStrategy = STRATEGY_DETAILS[strategyTab];

  const heroCircumference = 2 * Math.PI * 50;
  const heroDashOffset = heroCircumference - (activeHero.score / 100) * heroCircumference;

  const handleModuleCardClick = (modId: ModuleId, label: string) => {
    if (user) {
      onEnterWorkspace(modId);
    } else {
      onOpenAuth('signin', `Sign in to view and manage ${label} inside your workspace.`, modId);
    }
  };

  // Uniform, normal-sized capability cards across Environment, Social & Governance
  const renderNormalPillarCards = (
    ids: ModuleId[],
    tone: { iconBox: string; badge: string; footer: string; fallbackTag: string }
  ) => (
    <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {ids.map((modId) => {
        const cfg = MODULE_CONFIGS[modId];
        const Icon = MODULE_ICONS[modId];
        return (
          <button
            key={modId}
            type="button"
            onClick={() => handleModuleCardClick(modId, cfg.name)}
            className="clean-card clean-card-hover group flex h-full flex-col justify-between rounded-xl p-3.5 text-left"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 ${tone.iconBox}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${tone.badge}`}>
                  {cfg.badgeLabel}
                </span>
              </div>
              <h4 className="mt-2.5 text-sm font-bold text-slate-900 group-hover:text-[#0A3C2D]">
                {cfg.name}
              </h4>
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">
                {cfg.subtitle}
              </p>
            </div>
            <div
              className={`mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[14px] font-semibold ${tone.footer}`}
            >
              <span>{MODULE_OUTCOME_TAGS[modId] || tone.fallbackTag}</span>
              <ArrowRight className="h-3 w-3 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f7f6] text-slate-900">
      <EsgHeader />

      {/* ==================== HERO SECTION (BIGGER WEBSITE PROPORTIONS) ==================== */}
      <section
        id="hero"
        className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-[#f4f7f6] to-[#ecf3f0] pb-16 pt-12 sm:pb-20 sm:pt-16"
      >
        <div className="pointer-events-none absolute -left-24 top-8 h-80 w-80 animate-float-slow rounded-full bg-emerald-300/20 blur-3xl" />
        <div className="pointer-events-none absolute right-0 top-12 h-96 w-96 animate-float-slow rounded-full bg-[#0A3C2D]/10 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.32]"
          style={{
            backgroundImage: 'radial-gradient(#86b3a3 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="relative grid w-full items-center gap-10 px-6 lg:grid-cols-12">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-3.5 py-1.5 text-xs font-bold text-emerald-800 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>Enterprise Sustainability & ESG Intelligence</span>
            </div>

            <h1 className="mt-5 text-3xl font-extrabold leading-[1.12] tracking-tight text-slate-950 sm:text-5xl">
              Measurable Impact Across{' '}
              <span className="animate-shimmer-sweep bg-gradient-to-r from-[#0A3C2D] via-emerald-600 to-teal-600 bg-[length:200%_auto] bg-clip-text text-transparent">
                Climate, People & Governance
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Unify environmental stewardship, workforce wellbeing, and corporate governance in one executive platform. Track carbon intensity, water circularity, workplace safety, and board compliance with audit-ready precision.
            </p>

            {/* Primary CTAs */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => onEnterWorkspace('employeeWelfare')}
                    className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0A3C2D] via-[#0E523D] to-emerald-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
                  >
                    Open ESG Workspace
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0A3C2D] via-[#0E523D] to-emerald-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signin')}
                    className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-[#0A3C2D] shadow-sm transition hover:-translate-y-0.5 hover:border-[#0A3C2D]/40 hover:bg-[#ECFDF5]"
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>

            {/* Executive Value Highlights */}
            <div className="mt-8 grid grid-cols-1 gap-3 border-t border-slate-200 pt-6 sm:grid-cols-3">
              {[
                {
                  k: 'Climate & Net-Zero',
                  v: 'Scope 1, 2 & resource circularity',
                },
                {
                  k: 'People & Safety',
                  v: 'Zero-harm EHS, DEI & CSR impact',
                },
                {
                  k: 'Board Governance',
                  v: 'CSRD, ISSB, GRI & BRSR ready',
                },
              ].map((stat) => (
                <div
                  key={stat.k}
                  className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-card-sm backdrop-blur-sm"
                >
                  <div className="text-sm font-extrabold text-slate-900">{stat.k}</div>
                  <div className="mt-0.5 text-xs font-medium text-slate-500">{stat.v}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Interactive Animated ESG Telemetry Card */}
          <div className="lg:col-span-6">
            <div className="relative rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-2xl backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#0A3C2D]">
                    Interactive ESG Scorecard
                  </div>
                  <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">{activeHero.label}</h2>
                </div>
                <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
                  {(['environment', 'social'] as HeroTab[]).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setHeroTab(tab)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-all ${
                        heroTab === tab
                          ? 'bg-white text-[#0A3C2D] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid items-center gap-5 sm:grid-cols-12">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:col-span-5">
                  <div className="relative flex h-32 w-32 items-center justify-center">
                    <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120">
                      <circle cx="60" cy="60" r="50" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                      <circle
                        cx="60"
                        cy="60"
                        r="50"
                        fill="none"
                        stroke={activeHero.ringStroke}
                        strokeWidth="10"
                        strokeLinecap="round"
                        strokeDasharray={heroCircumference}
                        strokeDashoffset={heroDashOffset}
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <div className="text-2xl font-extrabold text-slate-900">{activeHero.score}</div>
                      <div className="font-mono text-[10px] font-bold text-slate-500">/ 100 SCORE</div>
                    </div>
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[14px] font-bold text-emerald-700">
                    <TrendingUp className="h-3 w-3" />
                    {activeHero.trend}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-600">{activeHero.rating}</div>
                </div>

                <div className="space-y-3 sm:col-span-7">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-600">
                      <span>6-Quarter ESG Trajectory</span>
                      <span className="font-mono text-[#0A3C2D]">Q1 → Q6</span>
                    </div>
                    <div className="flex h-20 items-end gap-2">
                      {activeHero.bars.map((val, idx) => (
                        <div key={`${heroTab}-${idx}`} className="flex flex-1 flex-col items-center gap-1">
                          <div className="flex h-14 w-full items-end overflow-hidden rounded-md bg-slate-200/70">
                            <div
                              style={{ height: `${val}%` }}
                              className={`animate-bar-grow w-full origin-bottom rounded-md bg-gradient-to-t ${activeHero.accent} transition-all duration-500`}
                            />
                          </div>
                          <span className="font-mono text-[10px] font-semibold text-slate-500">
                            Q{idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {activeHero.metrics.map((m) => (
                      <div key={m.label} className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-card-sm">
                        <div className="text-[10px] font-semibold text-slate-500">{m.label}</div>
                        <div className="mt-0.5 text-sm font-extrabold text-slate-900">{m.value}</div>
                        <div className="text-[10px] font-medium text-emerald-600">{m.note}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== INTERACTIVE ESG STRATEGY & MATERIALITY ==================== */}
      <section id="insights" className="border-b border-slate-200 bg-white py-16">
        <div className="w-full px-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[14px] font-bold uppercase tracking-wider text-emerald-700">
                <Compass className="h-3.5 w-3.5" />
                Double Materiality & Strategy
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                Turning Sustainability Commitments Into Verified Outcomes
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                Compare baseline performance against current operational metrics and long-term 2030 targets across every ESG dimension.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
              {[
                { id: 'environment', label: 'Environment' },
                { id: 'social', label: 'Social' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStrategyTab(t.id as HeroTab)}
                  className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-all sm:text-sm ${
                    strategyTab === t.id
                      ? 'bg-[#0A3C2D] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-[#0A3C2D]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            {/* Left Strategic Overview + Milestone Progress */}
            <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-[#f4f7f6] to-white p-6 shadow-card-sm lg:col-span-7">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#0A3C2D]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {activeStrategy.standardFocus}
              </div>
              <h3 className="mt-3 text-xl font-extrabold text-slate-900">
                {activeStrategy.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {activeStrategy.summary}
              </p>

              <div className="mt-6 space-y-4">
                {activeStrategy.targets.map((target) => (
                  <div key={target.name} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card-sm">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold sm:text-sm">
                      <span className="text-slate-800">{target.name}</span>
                      <span className="text-emerald-700">
                        {target.current}% · <span className="font-medium text-slate-500">{target.goal}</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        style={{ width: `${target.current}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[#0A3C2D] to-emerald-500 transition-all duration-700 ease-out"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Baseline vs Current vs Target Benchmarks */}
            <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#083024] bg-gradient-to-br from-[#0A3C2D] via-[#0D4A38] to-[#083024] p-6 text-white shadow-xl lg:col-span-5">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                  Progress Benchmarks
                </div>
                <h3 className="mt-1 text-lg font-extrabold sm:text-xl">Baseline to 2030 Trajectory</h3>
                <p className="mt-1 text-xs text-slate-300 sm:text-sm">
                  Audited year-over-year performance indicators tracked across global facilities.
                </p>
              </div>

              <div className="space-y-3">
                {activeStrategy.benchmarks.map((b) => (
                  <div
                    key={b.label}
                    className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-sm"
                  >
                    <div className="text-xs font-bold text-white sm:text-sm">{b.label}</div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <div className="text-slate-400">Baseline</div>
                        <div className="font-semibold text-slate-200">{b.baseline}</div>
                      </div>
                      <div>
                        <div className="text-emerald-300">Current</div>
                        <div className="font-extrabold text-emerald-300">{b.current}</div>
                      </div>
                      <div>
                        <div className="text-teal-200">2030 Target</div>
                        <div className="font-bold text-emerald-100">{b.target}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => (user ? onEnterWorkspace('employeeWelfare') : onOpenAuth('signup'))}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-300 sm:text-sm"
              >
                {user ? 'Open Executive Workspace' : 'Start Tracking Your ESG Targets'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== COMPREHENSIVE ESG CAPABILITIES (NORMAL SIZE CARDS) ==================== */}
      <section id="modules-showcase" className="w-full px-6 py-16">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Comprehensive ESG Platform Capabilities
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Structured sustainability tracking, regulatory alignment, and board-level governance across every operational pillar.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-card-sm">
            {[
              { id: 'all', label: 'All Pillars' },
              { id: 'environment', label: 'Environment' },
              { id: 'social', label: 'Social' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setShowcaseFilter(tab.id as typeof showcaseFilter)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all sm:text-sm ${
                  showcaseFilter === tab.id
                    ? 'bg-[#0A3C2D] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-[#ECFDF5] hover:text-[#0A3C2D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 space-y-9">


          {(showcaseFilter === 'all' || showcaseFilter === 'social') && (
            <div>
              <div className="mb-3.5 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8F8EF] text-[#0A3C2D]">
                  <Users className="h-4 w-4" />
                </span>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-800">
                  Social Impact & Workforce
                </h3>
              </div>
              {renderNormalPillarCards(SOCIAL_MODULE_ORDER, {
                iconBox: 'bg-[#ECFDF5] text-[#0A3C2D] group-hover:bg-[#0A3C2D] group-hover:text-white',
                badge: 'bg-[#ECFDF5] text-[#0A3C2D]',
                footer: 'text-[#0A3C2D]',
                fallbackTag: 'Social Accountability',
              })}
            </div>
          )}
        </div>
      </section>

      {/* ==================== GLOBAL FRAMEWORKS & DISCLOSURE STANDARDS ==================== */}
      <section id="frameworks" className="border-y border-slate-200 bg-white py-16">
        <div className="w-full px-6">
          <div className="text-center">
            <span className="font-mono text-[14px] font-bold uppercase tracking-widest text-[#0A3C2D]">
              Global Regulatory Alignment
            </span>
            <h2 className="mt-1.5 text-2xl font-extrabold text-slate-950 sm:text-3xl">
              Built for International ESG Disclosure Standards
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
              Map operational sustainability metrics once and generate consistent, audit-ready disclosures across major global reporting frameworks.
            </p>
          </div>

          <div className="relative mt-7 overflow-hidden py-2">
            <div className="flex w-max animate-marquee-scroll items-center gap-4">
              {[...FRAMEWORKS, ...FRAMEWORKS].map((fw, idx) => (
                <div
                  key={`${fw}-${idx}`}
                  className="inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-[#ECFDF5] px-5 py-2.5 text-xs font-extrabold text-[#0A3C2D] shadow-card-sm sm:text-sm"
                >
                  <Globe2 className="h-4 w-4 text-emerald-600" />
                  {fw}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {FRAMEWORK_CARDS.map((fw) => (
              <div key={fw.name} className="clean-card clean-card-hover rounded-2xl p-5">
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-700">
                  {fw.scope}
                </span>
                <h3 className="mt-3 text-base font-extrabold text-slate-900">{fw.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-[13px]">{fw.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== STAKEHOLDER SOLUTIONS & ASSURANCE ==================== */}
      <section id="stakeholders" className="w-full px-6 py-16">
        <div className="text-center">
          <span className="font-mono text-[14px] font-bold uppercase tracking-widest text-emerald-700">
            Built for Every Sustainability Leader
          </span>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Empowering Cross-Functional ESG Teams
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">
            Give sustainability executives, plant EHS engineers, HR leaders, and legal committees one single source of truth.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              role: 'Chief Sustainability Officers',
              desc: 'Track net-zero decarbonization pathways, monitor composite ESG performance, and brief investors with confidence.',
              icon: Sparkles,
              tone: 'from-emerald-500 to-teal-500',
            },
            {
              role: 'EHS & Plant Operations',
              desc: 'Monitor water effluent quality, air stack emissions, noise thresholds, and site safety compliance in real time.',
              icon: Building2,
              tone: 'from-[#0A3C2D] to-emerald-600',
            },
            {
              role: 'HR & People Leaders',
              desc: 'Advance workforce wellbeing, training coverage, pay equity, and measurable corporate social responsibility initiatives.',
              icon: Users,
              tone: 'from-teal-600 to-emerald-500',
            },
            {
              role: 'Legal, Risk & Audit',
              desc: 'Maintain policy governance, enterprise risk scoring, anti-corruption controls, and GDPR-aligned privacy records.',
              icon: Scale,
              tone: 'from-[#083024] to-teal-700',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.role} className="clean-card clean-card-hover rounded-3xl p-6">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${card.tone} text-white shadow-md`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-extrabold text-slate-900">{card.role}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-[13px]">{card.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Assurance Pillars */}
        <div className="mt-8 grid gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-card-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: ShieldCheck,
              title: 'Automated Threshold Checks',
              text: 'Instant compliance evaluation against environmental and workplace safety standards.',
            },
            {
              icon: BarChart3,
              title: 'Executive KPI Scorecards',
              text: 'Live pillar-level trend visibility for quarterly board and investor reviews.',
            },
            {
              icon: FileCheck2,
              title: 'Assurance-Ready Documentation',
              text: 'Centralized evidence management for lab reports, certificates, and audit trails.',
            },
            {
              icon: Award,
              title: 'Consolidated ESG Reporting',
              text: 'Seamless executive summaries formatted for annual sustainability disclosures.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3 rounded-2xl bg-[#f4f7f6] p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F8EF] text-[#0A3C2D]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900 sm:text-sm">{item.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <EsgFooter onNotify={onNotify} />
    </div>
  );
};
