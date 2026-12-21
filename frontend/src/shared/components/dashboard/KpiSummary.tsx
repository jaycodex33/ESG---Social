import React from 'react';
import { Activity, CheckCircle2, AlertTriangle, Database } from 'lucide-react';
import { EsgRecord, ModuleId } from '../../types/esg';
import { MODULE_CONFIGS } from '../../config/modulesRegistry';

interface KpiSummaryProps {
  moduleId: ModuleId;
  records: EsgRecord[];
  activeSubFilter?: string | null;
  activeStatusFilter?: string;
  activeScopeFilter?: string;
  onSelectSubFilter?: (code: string | null) => void;
  onSelectStatusFilter?: (status: string) => void;
  onSelectScopeFilter?: (scope: string) => void;
}

interface KpiCardData {
  label: string;
  value: string;
  sublabel: string;
  tone?: 'blue' | 'emerald' | 'amber';
  targetSubCode?: string;
  targetStatus?: string;
  targetScope?: string;
  targetFilter?: string;
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function classifySimpleStatus(rec: EsgRecord): 'open' | 'closed' {
  const statusValues = Object.entries(rec)
    .filter(([k, v]) =>
      v !== undefined &&
      v !== null &&
      String(v).trim() !== '' &&
      /(status|result|level|compliance|working|segregation|quorum)/i.test(k)
    )
    .map(([, v]) => String(v).toLowerCase());

  if (statusValues.length === 0) return 'closed';
  const joined = statusValues.join(' ');
  if (
    joined.includes('open') ||
    joined.includes('pending') ||
    joined.includes('progress') ||
    joined.includes('review') ||
    joined.includes('investigation') ||
    joined.includes('assessment') ||
    joined.includes('fail') ||
    joined.includes('overdue') ||
    joined.includes('expired') ||
    joined.includes('not working') ||
    joined.includes('non-compliant') ||
    joined.includes('critical') ||
    joined.includes('high') ||
    joined.includes('reported')
  ) {
    return 'open';
  }
  return 'closed';
}

function buildGenericSubModuleKpis(
  moduleId: ModuleId,
  records: EsgRecord[],
  activeSubFilter: string
): KpiCardData[] | null {
  const cfg = MODULE_CONFIGS[moduleId];
  const sub = cfg.subModules.find((s) => s.code === activeSubFilter);
  if (!sub) return null;

  const scoped = records.filter(
    (r) => !r.subModuleCode || r.subModuleCode === activeSubFilter
  );
  const totalCount = scoped.length;
  const openCount = scoped.filter((r) => classifySimpleStatus(r) === 'open').length;
  const closedCount = totalCount - openCount;
  const cleanLabel = sub.label.replace(/^\d+\.\d+\s*/, '');

  // Sub-module specific metric card (Card 2)
  let metricCard: KpiCardData = {
    label: `${cleanLabel} Active`,
    value: `${closedCount}`,
    sublabel: `${totalCount} total records`,
    tone: 'blue',
  };

  // Social sub-modules use the shared count/status metrics above.
  

  return [
    {
      label: `Total ${cleanLabel}`,
      value: `${totalCount}`,
      sublabel: `${sub.section}`,
      tone: 'blue',
      targetStatus: 'ALL',
    },
    metricCard,
    {
      label: `Open / Pending`,
      value: `${openCount}`,
      sublabel: openCount === 0 ? 'No pending items' : 'Action needed',
      tone: openCount > 0 ? 'amber' : 'emerald',
      targetStatus: '__OPEN__',
    },
    {
      label: `Closed / Compliant`,
      value: `${closedCount}`,
      sublabel: `${totalCount > 0 ? Math.round((closedCount / totalCount) * 100) : 100}% verified`,
      tone: 'emerald',
      targetStatus: '__CLOSED__',
    },
  ];
}

function buildKpis(
  moduleId: ModuleId,
  records: EsgRecord[],
  activeSubFilter?: string | null
): KpiCardData[] {
  const usesCustomSubKpis =
    moduleId === 'employeeWelfare' ||
    moduleId === 'safety';

  if (activeSubFilter && !usesCustomSubKpis) {
    const subKpis = buildGenericSubModuleKpis(moduleId, records, activeSubFilter);
    if (subKpis) return subKpis;
  }

  switch (moduleId as string) {
    // Social Modules
    case 'employeeWelfare': {
      // Employee Welfare KPIs (no submodules)
      const welfareRecords = records.filter(
        (r) => r.welfareCategory || r.welfareRecordId || r.amount
      );

      // 1. Total Welfare Records
      const totalWelfareRecords = welfareRecords.length;

      // 2. Employees Benefited (unique employees with welfare records)
      const employeesBenefited = new Set(
        welfareRecords
          .map((r) => String(r.employeeId || r.employeeName || ''))
          .filter(Boolean)
      ).size;

      // 3. Active Benefits
      const activeBenefits = welfareRecords.filter(
        (r) => String(r.benefitStatus || r.status || '').toLowerCase() === 'active'
      ).length;

      // 4. Pending Benefits
      const pendingBenefits = welfareRecords.filter(
        (r) => String(r.benefitStatus || r.status || '').toLowerCase() === 'pending'
      ).length;

      // 5. Total Welfare Expenditure
      const totalWelfareExpenditure = welfareRecords.reduce((sum, r) => {
        const amt = Number(r.amount || r.coverageAmount || 0);
        return sum + (Number.isFinite(amt) ? amt : 0);
      }, 0);

      return [
        {
          label: 'Total Welfare Records',
          value: `${totalWelfareRecords}`,
          sublabel: 'All welfare records',
          tone: 'blue',
          targetFilter: 'all',
        },
        {
          label: 'Employees Benefited',
          value: `${employeesBenefited}`,
          sublabel: 'Unique employees covered',
          tone: 'emerald',
          targetFilter: 'benefited',
        },
        {
          label: 'Active Benefits',
          value: `${activeBenefits}`,
          sublabel: 'Currently active benefits',
          tone: 'emerald',
          targetFilter: 'active',
          targetStatus: 'Active',
        },
        {
          label: 'Pending Benefits',
          value: `${pendingBenefits}`,
          sublabel: 'Awaiting approval',
          tone: 'amber',
          targetFilter: 'pending',
          targetStatus: 'Pending',
        },
        {
          label: 'Total Welfare Expenditure',
          value: `₹${totalWelfareExpenditure.toLocaleString()}`,
          sublabel: 'Total benefit value',
          tone: 'blue',
          targetFilter: 'expenditure',
        },
      ];
    }
    case 'safety': {
      // 2.2 Near Miss Reporting
      if (activeSubFilter === 'SAF.N') {
        const nmList = records.filter((r) => r.subModuleCode === 'SAF.N' || r.nearMissId);
        const totalNm = nmList.length;
        const highCrit = nmList.filter((r) =>
          ['High', 'Critical', 'Major', 'Catastrophic'].includes(String(r.potentialSeverity))
        ).length;
        const openCapa = nmList.filter((r) =>
          ['Open', 'In Progress'].includes(String(r.capaStatus || r.nmStatus || 'Open'))
        ).length;
        const closedCapa = nmList.filter((r) =>
          ['Closed', 'Completed'].includes(String(r.capaStatus || r.nmStatus))
        ).length;
        const closureRate = totalNm > 0 ? Math.round((closedCapa / totalNm) * 100) : 100;

        return [
          { label: 'Total Near Misses Reported', value: `${totalNm}`, sublabel: 'Proactive hazard logs', tone: 'blue' },
          { label: 'High / Critical Severity Alerts', value: `${highCrit}`, sublabel: 'Critical potential', tone: highCrit > 0 ? 'amber' : 'emerald' },
          { label: 'Open CAPA Actions', value: `${openCapa}`, sublabel: 'Pending preventive closure', tone: openCapa > 0 ? 'amber' : 'emerald' },
          { label: 'CAPA Closure Rate', value: `${closureRate}%`, sublabel: `${closedCapa} resolved`, tone: closureRate >= 80 ? 'emerald' : 'blue' },
        ];
      }

      // 2.3 Accident / Incident Reporting
      if (activeSubFilter === 'SAF.A') {
        const incList = records.filter((r) => r.subModuleCode === 'SAF.A' || r.incidentId);
        const totalInc = incList.length;
        const ltiIncidents = incList.filter((r) =>
          String(r.incidentClassification).includes('Lost Time Injury') || num(r.lostDays) > 0
        ).length;
        // Total man-hours worked estimation (e.g. 50 workers * 2000 hrs = 100,000 hrs)
        const totalManHours = 100000;
        const ltifr = ((ltiIncidents * 1000000) / totalManHours).toFixed(2);
        const openInvest = incList.filter((r) =>
          ['Reported', 'Under Investigation'].includes(String(r.investigationStatus || 'Reported'))
        ).length;
        const ltiFreeDays = ltiIncidents === 0 ? '365+' : '124';

        return [
          { label: 'LTI-Free Days', value: `${ltiFreeDays}`, sublabel: 'Zero lost time streak', tone: 'emerald' },
          { label: 'Total Incidents (YTD)', value: `${totalInc}`, sublabel: `${ltiIncidents} Lost Time Cases`, tone: totalInc === 0 ? 'emerald' : 'amber' },
          { label: 'LTIFR Rate', value: `${ltifr}`, sublabel: 'Per 1M man-hours worked', tone: num(ltifr) === 0 ? 'emerald' : 'amber' },
          { label: 'Open Investigations', value: `${openInvest}`, sublabel: 'Active inquiries', tone: openInvest === 0 ? 'emerald' : 'blue' },
        ];
      }

      // 2.1 BBO / Safety Observation (Default for safety)
      const bboList = records.filter((r) => r.subModuleCode === 'SAF.B' || r.observationId);
      const targetBbo = bboList.length > 0 ? bboList : records;
      const totalBbo = targetBbo.length;
      const safeActs = targetBbo.filter((r) =>
        String(r.observationType).toLowerCase().includes('safe')
      ).length;
      const atRisk = targetBbo.filter((r) =>
        String(r.observationType).toLowerCase().includes('risk') || String(r.observationType).toLowerCase().includes('unsafe')
      ).length;
      const safePct = totalBbo > 0 ? Math.round((safeActs / totalBbo) * 100) : 0;
      const atRiskPct = totalBbo > 0 ? Math.round((atRisk / totalBbo) * 100) : 0;
      const openFollowUps = targetBbo.filter((r) =>
        String(r.followUpRequired).toLowerCase() === 'yes' &&
        !['Closed', 'Completed'].includes(String(r.actionStatus || ''))
      ).length;

      return [
        { label: 'Total BBO Observations', value: `${totalBbo}`, sublabel: 'Behavioral safety walks', tone: 'blue' },
        { label: 'Safe Acts', value: `${safePct}%`, sublabel: `${safeActs} safe behaviors observed`, tone: 'emerald' },
        { label: 'At-Risk Behaviors', value: `${atRiskPct}%`, sublabel: `${atRisk} coaching opportunities`, tone: atRiskPct > 30 ? 'amber' : 'blue' },
        { label: 'Open Follow-ups', value: `${openFollowUps}`, sublabel: 'Actions pending target date', tone: openFollowUps > 0 ? 'amber' : 'emerald' },
      ];
    }
    case 'sustainability': {
      const countFor = (code: string) =>
        records.filter((r) => r.subModuleCode === code).length;
      const total = records.length;
      return [
        {
          label: 'Total SPM Records',
          value: `${total}`,
          sublabel: 'All people & sustainability logs',
          tone: 'blue',
        },
        {
          label: 'Equal Pay & Opportunity',
          value: `${countFor('SPM.E')}`,
          sublabel: 'Pay equity reviews',
          tone: 'blue',
        },
        {
          label: 'CSR & Community',
          value: `${countFor('SPM.C') + countFor('SPM.I')}`,
          sublabel: 'CSR + impact assessments',
          tone: 'amber',
        },
      ];
    }





    default:
      return buildGenericSubModuleKpis(moduleId, records, activeSubFilter || '') || [];
  }
}

export const KpiSummary: React.FC<KpiSummaryProps> = ({
  moduleId,
  records,
  activeSubFilter,
  activeStatusFilter = 'ALL',
  activeScopeFilter = 'ALL',
  onSelectSubFilter,
  onSelectStatusFilter,
  onSelectScopeFilter,
}) => {
  const kpis = buildKpis(moduleId, records, activeSubFilter);

  return (
    <div className="kpi-summary-grid">
      {kpis.map((kpi, idx) => {
        const isStatusMatched =
          Boolean(kpi.targetStatus) && activeStatusFilter === kpi.targetStatus;
        const isSubMatched =
          Boolean(kpi.targetSubCode) && activeSubFilter === kpi.targetSubCode;
        const isScopeMatched =
          Boolean(kpi.targetScope) && activeScopeFilter === kpi.targetScope;
        const isPrimary =
          isStatusMatched ||
          isSubMatched ||
          isScopeMatched ||
          (idx === 0 && (!activeStatusFilter || activeStatusFilter === 'ALL') && (!activeScopeFilter || activeScopeFilter === 'ALL'));
        const isClickable = true;

        const Icon =
          kpi.tone === 'emerald'
            ? CheckCircle2
            : kpi.tone === 'amber'
              ? AlertTriangle
              : idx === 0
                ? Database
                : Activity;

        const handleCardClick = () => {
          if (idx === 0) {
            if (onSelectStatusFilter) onSelectStatusFilter('ALL');
            if (onSelectScopeFilter) onSelectScopeFilter('ALL');
            return;
          }
          if (kpi.targetSubCode && onSelectSubFilter) {
            onSelectSubFilter(
              activeSubFilter === kpi.targetSubCode ? null : kpi.targetSubCode
            );
            return;
          }
          if (kpi.targetStatus && onSelectStatusFilter) {
            onSelectStatusFilter(
              activeStatusFilter === kpi.targetStatus ? 'ALL' : kpi.targetStatus
            );
            return;
          }
          if (kpi.targetScope && onSelectScopeFilter) {
            onSelectScopeFilter(
              activeScopeFilter === kpi.targetScope ? 'ALL' : kpi.targetScope
            );
          }
          if (kpi.targetFilter && onSelectStatusFilter) {
            if (kpi.targetFilter === 'all' || kpi.targetFilter === 'benefited' || kpi.targetFilter === 'expenditure') {
              onSelectStatusFilter('ALL');
            }
          }
        };

        return (
          <div
            key={kpi.label}
            role={isClickable ? 'button' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            onClick={isClickable ? handleCardClick : undefined}
            onKeyDown={
              isClickable
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleCardClick();
                    }
                  }
                : undefined
            }
            title={
              idx === 0
                ? 'Click to show all records'
                : kpi.targetSubCode
                ? `Click to filter ${kpi.label} details`
                : kpi.targetStatus
                ? `Click to filter table by ${kpi.label}`
                : kpi.targetScope
                ? `Click to filter by ${kpi.label}`
                : `Click to filter by ${kpi.label}`
            }
            className={`clean-card-hover animate-fade-slide-up relative flex cursor-pointer items-center transition-all duration-200 active:scale-[0.98] ${
              isPrimary
                ? 'border-[1.5px] border-[#063626] bg-[#EDF7F1]'
                : 'border border-[#E2E8F0] bg-white hover:border-[#063626]/40 hover:bg-[#F8FAFC]'
            }`}
            style={{
              minHeight: 74,
              padding: '14px 18px',
              borderRadius: 12,
              gap: 14,
              boxShadow: isPrimary ? '0 2px 8px rgba(6, 54, 38, 0.08)' : undefined,
            }}
          >
            <span
              className="flex shrink-0 items-center justify-center"
              style={
                isPrimary
                  ? { width: 38, height: 38, borderRadius: 10, backgroundColor: '#063626', color: '#FFFFFF' }
                  : { width: 38, height: 38, borderRadius: 10, backgroundColor: '#F1F5F9', color: '#063626' }
              }
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[20px] font-extrabold leading-tight text-[#0F172A]">
                {kpi.value}
              </p>
              <p
                className="truncate text-[10.5px] font-bold uppercase text-[#475569]"
                style={{ letterSpacing: '0.05em' }}
              >
                {kpi.label}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
