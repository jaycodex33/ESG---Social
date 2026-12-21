import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  HelpCircle,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import esgLogo from '../../../assets/esgq.png';
import jayLogo from '../../../assets/jay.png';

import { ModuleId } from '../../types/esg';
import { MODULE_CONFIGS, SOCIAL_MODULE_ORDER } from '../../config/modulesRegistry';
import { MODULE_ICONS, SUBMODULE_ICONS } from '../../constants/moduleIcons';

interface SidebarProps {
  activeModule: ModuleId | 'overview';
  activeSubFilter: string | null;
  onSelectOverview: () => void;
  onSelectModule: (id: ModuleId) => void;
  onSelectSubModule: (id: ModuleId, subCode: string) => void;
  onExportAllCsv: () => void;
  onExportAllPdf: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  activeSubFilter,
  onSelectOverview,
  onSelectModule,
  onSelectSubModule,
}) => {
  const [socialOpen, setSocialOpen] = useState(true);
  const [expandedModules, setExpandedModules] = useState<Partial<Record<ModuleId, boolean>>>(() =>
    activeModule !== 'overview' ? { [activeModule]: true } : {}
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (activeModule !== 'overview') {
      setExpandedModules((prev) => ({ ...prev, [activeModule]: true }));
    }
  }, [activeModule]);

  const toggleModuleExpand = (modId: ModuleId) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  };

  const activeCfg = activeModule !== 'overview' ? MODULE_CONFIGS[activeModule] : null;
  const isGrievanceActive = activeModule === 'posh' && activeSubFilter === 'POSH.G';
  const mobileTitle = isGrievanceActive
    ? 'Grievance Management'
    : activeCfg
      ? activeCfg.name
      : 'Dashboard';
  const mobileCrumb = isGrievanceActive
    ? 'Social / Grievance Management'
    : activeCfg
      ? `${
          activeCfg.id === 'safety'
            ? 'Safety'
            : activeCfg.pillar.charAt(0).toUpperCase() + activeCfg.pillar.slice(1)
        } / ${activeCfg.name}`
      : 'Overview / Dashboard';

  const renderModuleList = (ids: ModuleId[]) =>
    ids.map((modId) => {
      const cfg = MODULE_CONFIGS[modId];
      const Icon = MODULE_ICONS[modId];
      const isModuleActive = modId === activeModule;
      const isExpanded = Boolean(expandedModules[modId]);
      // Employee Details and Employee Welfare are standalone Main Modules:
      // no sub-modules and no chevron in the sidebar.
      const isStandalone =
        modId === 'employeeDetails' || modId === 'employeeWelfare';
      const hasSubModules = !isStandalone && Boolean(cfg.subModules && cfg.subModules.length > 0);
      const isModuleHighlight = isModuleActive && !activeSubFilter;

      return (
        <div key={modId} className="space-y-2">
          <button
            type="button"
            onClick={() => {
              if (isStandalone) {
                onSelectModule(modId);
                setMobileOpen(false);
              } else if (hasSubModules) {
                toggleModuleExpand(modId);
              } else {
                setExpandedModules((prev) => ({ ...prev, [modId]: true }));
                onSelectModule(modId);
                setMobileOpen(false);
              }
            }}
            aria-expanded={hasSubModules ? isExpanded : undefined}
                  className={`group flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] leading-[1.3] transition-all duration-150 active:scale-[0.98] ${
              isModuleHighlight
                ? 'rounded-[10px] border-l-[5px] border-solid border-white bg-[rgba(255,255,255,0.22)] font-semibold text-white'
                : 'rounded-[10px] border-l-[5px] border-solid border-transparent font-medium text-white hover:text-white'
            }`}
          >
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <Icon
                className="h-4 w-4 shrink-0 text-white transition-transform duration-150 group-hover:scale-110"
              />
              <span className="whitespace-normal break-words leading-[1.3]">{cfg.name}</span>
            </span>
            {hasSubModules && (
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-white/70 transition-transform duration-200 ${
                  isExpanded ? 'rotate-180 text-white' : ''
                }`}
              />
            )}
          </button>

          {isExpanded && hasSubModules && (
            <div className="animate-dropdown-open ml-4 space-y-2 pl-3.5 py-2">
              {cfg.subModules.map((sub) => {
                const SubIcon = SUBMODULE_ICONS[sub.iconKey] || Plus;
                const displayLabel = sub.label.replace(/^\d+\.\d+\s*/, '');
                const isSubActive = isModuleActive && activeSubFilter === sub.code;

                return (
                  <button
                    key={sub.code}
                    type="button"
                    onClick={() => {
                      onSelectSubModule(modId, sub.code);
                      setMobileOpen(false);
                    }}
                    className={`group flex w-full items-center gap-3 px-3 py-2 text-left text-[12px] leading-[1.3] transition-all duration-150 active:scale-[0.98] ${
                      isSubActive
                        ? 'rounded-[10px] border-l-[5px] border-solid border-white bg-[rgba(255,255,255,0.22)] font-semibold text-white'
                        : 'rounded-[10px] border-l-[5px] border-solid border-transparent font-medium text-white hover:text-white'
                    }`}
                  >
                    <SubIcon
                      className="h-4 w-4 shrink-0 text-white/90"
                    />
                    <span className="whitespace-normal break-words leading-[1.3]">{displayLabel}</span>
                  </button>
                );
              })}
            </div>
          )}

        </div>
      );
    });

  const sidebarBody = (
    <div className="flex min-h-full flex-col justify-between bg-[#063626] p-4 text-white">
      <div className="space-y-4">
        {/* Sidebar Logo */}
        <div className="mb-4 max-h-[220px] w-full overflow-hidden rounded-[12px] bg-white flex items-center justify-center">
          <img
            src={esgLogo}
            alt="ESG Management"
            className="w-full h-full object-contain"
          />
        </div>

        {/* DASHBOARD Section */}
        <div className="rounded-[14px] border border-white/15 bg-white/[0.04] p-3">
          <button
            type="button"
            id="overall-esg-dashboard-btn"
            onClick={() => {
              onSelectOverview();
              setMobileOpen(false);
            }}
            className={`group flex w-full items-center px-3 py-2 text-left text-[13px] leading-[1.3] transition-all duration-200 active:scale-[0.98] ${
              activeModule === 'overview'
                ? 'rounded-[10px] border-l-[5px] border-solid border-white bg-[rgba(255,255,255,0.22)] font-semibold text-white'
                : 'rounded-[10px] border-l-[5px] border-solid border-transparent font-medium text-white hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3">
              <LayoutDashboard
                className="h-4 w-4 shrink-0 text-white transition-transform duration-150 group-hover:scale-110"
              />
              <span>Dashboard</span>
            </span>
          </button>
        </div>

        {/* SOCIAL Section */}
        <div className="rounded-[14px] border border-white/15 bg-white/[0.04] p-3">
          <button
            type="button"
            id="social-dropdown-btn"
            onClick={() => setSocialOpen((prev) => !prev)}
            aria-expanded={socialOpen}
            className="flex w-full items-center justify-between gap-2 px-1.5 pb-2 text-left text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#A3B8B0] transition hover:text-white"
          >
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true">—</span>
              <span>Social</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#A3B8B0] transition-transform duration-200 ${
                socialOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          {socialOpen && (
            <div className="animate-dropdown-open mt-2 space-y-2">
              {renderModuleList(SOCIAL_MODULE_ORDER)}

              {/* Grievance Management: standalone Main Module under SOCIAL (no chevron) */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelectSubModule('posh', 'POSH.G');
                    setMobileOpen(false);
                  }}
            className={`group flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[13px] leading-[1.3] transition-all duration-150 active:scale-[0.98] ${
                    isGrievanceActive
                      ? 'rounded-[10px] border-l-[5px] border-solid border-white bg-[rgba(255,255,255,0.22)] font-semibold text-white'
                      : 'rounded-[10px] border-l-[5px] border-solid border-transparent font-medium text-white hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 flex-1 items-center gap-3">
                    <MessageSquare className="h-4 w-4 shrink-0 text-white transition-transform duration-150 group-hover:scale-110" />
                    <span className="whitespace-normal break-words leading-[1.3]">
                      Grievance Management
                    </span>
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Bottom Jay Logo */}
      <div className="flex justify-center pt-4 pb-1">
        <img
          src={jayLogo}
          alt="Jay Logo"
          className="h-auto w-44 object-contain"
        />
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Header (global white top bar, < 1024px) */}
      <div
        className="sticky top-0 z-40 flex items-center justify-between bg-white lg:hidden"
        style={{ height: 64, padding: '0 16px', borderBottom: '1px solid #E2E8F0' }}
      >
        <div className="flex min-w-0 items-center"         style={{ gap: 12 }}>
          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle menu"
            className="flex h-6 w-6 items-center justify-center text-[#0F172A]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-[28px] w-[28px]" />}
          </button>
          <div className="min-w-0">
            <div
              className="truncate text-[18px] text-[#0F172A]"
              style={{ fontWeight: 700, lineHeight: 1.2 }}
            >
              {mobileTitle}
            </div>
            <div
              className="truncate text-[12px] text-[#64748B]"
              style={{ fontWeight: 500, lineHeight: 1.2 }}
            >
              {mobileCrumb}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center" style={{ gap: 14 }}>
          <button
            type="button"
            title="Help"
            className="flex items-center justify-center text-slate-500"
            style={{ width: 36, height: 36, border: '1px solid #E2E8F0', borderRadius: 9999 }}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
          <div
            className="flex items-center justify-center rounded-full bg-[#063626] font-bold text-white"
            style={{ width: 36, height: 36 }}
          >
            A
          </div>
        </div>
      </div>

      {/* Mobile Backdrop */}
      <div
        className={`fixed inset-0 z-40 transition-opacity duration-[250ms] lg:hidden ${
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
        onClick={() => setMobileOpen(false)}
      />

      {/* Mobile Slide-Over Drawer */}
      <div
        className={`fixed left-0 top-0 z-50 h-screen overflow-y-auto overscroll-contain bg-[#063626] shadow-xl transition-transform duration-[250ms] ease-out lg:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ width: 350, maxWidth: '85vw' }}
      >
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
          className="absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {sidebarBody}
      </div>

      {/* Desktop Left Sidebar */}
      <aside className="hidden w-[295px] min-w-[295px] shrink-0 border-r border-[#083024] bg-[#063626] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarBody}</div>
      </aside>
    </>
  );
};
