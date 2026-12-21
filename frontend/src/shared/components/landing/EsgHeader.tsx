import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import esgLogo from '../../../assets/esgq.png';

const TICKER_ITEMS = [
  'Scope 1, 2 & 3 Carbon Intensity Tracking',
  'Water Circularity & Effluent Quality Monitoring',
  'CSRD · ISSB IFRS S1/S2 · GRI 2021 · SEBI BRSR',
  'Zero-Harm Workplace Safety & DEI Metrics',
  'Board Governance, Risk & Ethics Assurance',
  'Real-Time ESG Compliance & Audit Readiness',
];

const NAV_LINKS = [
  { id: 'hero', label: 'Overview' },
  { id: 'insights', label: 'ESG Strategy' },
  { id: 'modules-showcase', label: 'Capabilities' },
  { id: 'frameworks', label: 'Standards' },
  { id: 'stakeholders', label: 'Solutions' },
];

export const EsgHeader: React.FC = () => {
  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState('hero');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    setActiveNav(id);
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="sticky top-0 z-40 w-full">
      {/* Executive ESG Insight Ticker */}
      <div className="relative overflow-hidden border-b border-emerald-500/20 bg-[#0A3C2D] py-1.5 text-[11px] font-medium text-emerald-50">
        <div className="flex w-max animate-marquee-scroll items-center gap-8 whitespace-nowrap">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              <span className="tracking-wide">{item}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div
        className={`transition-all duration-300 ${
          scrolled
            ? 'border-b border-slate-200/90 bg-white/95 shadow-card-md backdrop-blur-xl'
            : 'border-b border-slate-200/70 bg-white/90 backdrop-blur-md'
        }`}
      >
        <div className="flex w-full items-center justify-between gap-4 px-6 py-3">
          {/* Brand Logo with Left-Top to Right-Bottom Diagonal Shine */}
          <button
            type="button"
            onClick={() => scrollToSection('hero')}
            className="logo-shine-wrap group relative flex items-center rounded-xl border border-slate-200/80 bg-white px-2.5 py-1 text-left shadow-card-sm transition-shadow duration-300 hover:shadow-card-md"
          >
            <img
              src={esgLogo}
              alt="ESG Management"
              className="relative z-10 h-12 w-auto object-contain brightness-100 contrast-105 transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span aria-hidden="true" className="logo-shine-sweep z-20" />
          </button>
          {/* Desktop Nav Links (shifted to right side) */}
          <nav className="ml-auto hidden items-center gap-1 rounded-2xl border border-slate-200/80 bg-slate-100/70 p-1 md:flex">
            {NAV_LINKS.map((link) => {
              const isActive = activeNav === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => scrollToSection(link.id)}
                  className={`rounded-xl px-4 py-1.5 text-xs font-semibold transition-all duration-200 sm:text-[13px] ${
                    isActive
                      ? 'bg-white text-[#0A3C2D] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle navigation menu"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="animate-dropdown-open border-t border-slate-100 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => scrollToSection(link.id)}
                  className="rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#ECFDF5] hover:text-[#0A3C2D]"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
