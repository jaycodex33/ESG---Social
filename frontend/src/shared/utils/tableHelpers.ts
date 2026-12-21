import { EsgRecord, ModuleConfig } from '../types/esg';

/** Format a datetime-local value (YYYY-MM-DDTHH:MM) as DD-MM-YYYY hh:mm AM/PM; date-only values pass through. */
export function formatDateTimeDisplay(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw || raw === '—') return '—';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yyyy = dt.getFullYear();
  let hours = dt.getHours();
  const mins = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${mins} ${ampm}`;
}

export function getStatusBadgeClass(val: string): string {
  const normalized = val.toLowerCase();
  if (
    normalized === 'pass' ||
    normalized === 'active' ||
    normalized === 'approved' ||
    normalized === 'closed' ||
    normalized === 'compliant' ||
    normalized === 'completed' ||
    normalized === 'disbursed' ||
    normalized === 'present' ||
    normalized === 'segregated' ||
    normalized === 'working' ||
    normalized === 'non-hazardous' ||
    normalized === 'yes' ||
    normalized === 'implemented' ||
    normalized === 'effective' ||
    normalized === 'published' ||
    normalized === 'verified' ||
    normalized === 'accurate' ||
    normalized === 'resolved' ||
    normalized === 'reduced' ||
    normalized === 'met' ||
    normalized === 'satisfactory' ||
    normalized === 'secure' ||
    normalized === 'protected' ||
    normalized === 'recovered' ||
    normalized === 'substantiated' ||
    normalized === 'confirmed'
  ) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (
    normalized === 'fail' ||
    normalized === 'expired' ||
    normalized === 'rejected' ||
    normalized === 'non-compliant' ||
    normalized === 'overdue' ||
    normalized === 'critical' ||
    normalized === 'high' ||
    normalized === 'not working' ||
    normalized === 'not segregated' ||
    normalized === 'hazardous' ||
    normalized === 'missing' ||
    normalized === 'not met' ||
    normalized === 'escalated' ||
    normalized === 'inaccurate' ||
    normalized === 'ineffective' ||
    normalized === 'at risk' ||
    normalized === 'not implemented'
  ) {
    return 'border-rose-200 bg-rose-50 text-rose-700';
  }
  if (
    normalized === 'expiring soon' ||
    normalized === 'in progress' ||
    normalized === 'under review' ||
    normalized === 'under investigation' ||
    normalized === 'under assessment' ||
    normalized === 'under revision' ||
    normalized === 'needs improvement' ||
    normalized === 'partially segregated' ||
    normalized === 'pending' ||
    normalized === 'medium' ||
    normalized === 'open'
  ) {
    return 'border-amber-200 bg-amber-50 text-amber-700';
  }
  return 'border-emerald-200 bg-[#ECFDF5] text-[#0A3C2D]';
}

export interface RowSummary {
  subCode: string;
  subLabel: string;
  date: string;
  time: string;
  value: string;
  status: string;
  remarks: string;
}

export function deriveRowSummary(config: ModuleConfig, rec: EsgRecord): RowSummary {
  const subCode = String(
    rec.subModuleCode || config.subModules[0]?.code || config.shortName.toUpperCase()
  );
  const subMeta = config.subModules.find((s) => s.code === subCode) || config.subModules[0];
  const subLabel = subMeta ? subMeta.label : config.shortName;

  const dateField =
    rec.date ||
    rec.testDate ||
    rec.observationDate ||
    rec.reportDate ||
    rec.nmIncidentDate ||
    rec.incDate ||
    rec.dateOfJoining ||
    rec.requestDate ||
    rec.activityDate ||
    rec.projectStartDate ||
    rec.programmeDate ||
    rec.conductedDate ||
    rec.donationDate ||
    rec.volActivityDate ||
    rec.assessmentDate ||
    rec.accessibilityAssessmentDate ||
    rec.reviewDate ||
    rec.policyEffectiveDate ||
    rec.approvalDate ||
    rec.currentReviewDate ||
    rec.disclosureDate ||
    rec.verificationDate ||
    rec.engagementDate ||
    rec.riskIdentificationDate ||
    rec.mitigationStartDate ||
    rec.meetingDate ||
    rec.appointmentDate ||
    rec.policyApprovalDate ||
    rec.reportedDate ||
    rec.caseIssueDate ||
    rec.verificationDate ||
    rec.monitoringDate ||
    rec.sampleCollectionDate ||
    rec.generationDate ||
    rec.issueDate ||
    rec.createdAt?.slice(0, 10) ||
    '—';

  let time = String(
    rec.entryTime || rec.observationTime || rec.nmIncidentTime || rec.incTime || rec.meetingTime || ''
  );
  if (!time && rec.createdAt) {
    const dt = new Date(rec.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      time = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
  }
  if (!time) time = '—';

  let value = '—';
  let status = '';

  switch (config.id) {
    // Social Modules
    case 'employeeWelfare':
      const amt = rec.coverageAmount || rec.costAmount;
      value = `${rec.welfareCategory || 'Welfare'} • ${rec.policyNumber || (amt ? `₹${amt}` : rec.employeeNameOrId || '—')}`;
      status = String(rec.status || rec.approvalStatus || 'Active');
      break;
    case 'safety':
      if (subCode === 'SAF.N') {
        value = `${rec.nearMissCategory || 'Near Miss'} • ${rec.nmDepartment || ''}`;
        status = String(rec.nmStatus || rec.potentialSeverity || 'Open');
      } else if (subCode === 'SAF.A') {
        value = `${rec.incidentType || 'Incident'} • ${rec.personsAffected ?? 0} affected`;
        status = String(rec.incidentStatus || 'Reported');
      } else {
        value = `${rec.hazardCategory || 'Observation'} (${rec.workArea || 'Site'})`;
        status = String(rec.actionStatus || rec.riskLevel || 'Open');
      }
      break;

  }

  const remarks = String(
    rec.remarks ||
      rec.incRemarks ||
      rec.invRemarks ||
      rec.secRemarks ||
      rec.breachRemarks ||
      rec.monRemarks ||
      rec.caseRemarks ||
      rec.approvalRemarks ||
      rec.reviewRemarks ||
      rec.verRemarks ||
      rec.stakeholderRemarks ||
      rec.mitRemarks ||
      rec.monRemarks ||
      rec.directorRemarks ||
      rec.welfareRemarks ||
      rec.bboVerificationRemarks ||
      rec.nmVerificationRemarks ||
      rec.outcomeImpact ||
      rec.volActivityOutcome ||
      rec.assessmentResult ||
      rec.gdRemarks ||
      rec.epAssessmentRemarks ||
      rec.monitoringResult ||
      'Logged'
  );

  return { subCode, subLabel, date: formatDateTimeDisplay(dateField), time, value, status, remarks };
}
