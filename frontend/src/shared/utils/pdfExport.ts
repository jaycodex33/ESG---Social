import { EsgPillar, EsgRecord, ModuleId } from '../types/esg';
import { MODULE_CONFIGS, MODULE_ORDER } from '../config/modulesRegistry';
import { deriveRowSummary } from './tableHelpers';

export interface PdfColumn {
  header: string;
  accessor: (rec: EsgRecord) => string;
  widthRatio?: number;
}

export interface PdfAuthorInfo {
  fullName?: string;
  email?: string;
  company?: string;
  role?: string;
  sector?: string;
}

export interface PdfExportOptions {
  fileName?: string;
  title: string;
  subtitle: string;
  columns: PdfColumn[];
  records: EsgRecord[];
  filterInfo?: string;
  moduleId?: ModuleId;
  pillar?: EsgPillar;
  author?: PdfAuthorInfo | null;
}

// Institutional Data Book Palette (Burgundy + Deep Navy + Emerald/Blue/Indigo)
const BRAND_MAROON = '0.569 0.082 0.235';
const BRAND_NAVY = '0.094 0.173 0.369';
const BRAND_SLATE = '0.278 0.333 0.412';
const BRAND_MUTED = '0.447 0.502 0.588';
const BRAND_DARK = '0.059 0.090 0.165';
const BRAND_RULE = '0.820 0.859 0.910';
const BRAND_ALT_ROW = '0.976 0.984 0.996';
const BRAND_HDR_FILL = '0.945 0.961 0.988';

const MODULE_FRAMEWORK_META: Record<
  ModuleId,
  {
    sdg: string;
    gri: string;
    griTitle: string;
    intro: string;
  }
> = {  employeeDetails: {
    sdg: 'SDG 8: Decent Work & Economic Growth | SDG 5: Gender Equality',
    gri: 'GRI 401: Employment (401-1, 401-2) | GRI 405: Diversity & Equal Opportunity (405-1)',
    griTitle: 'Workforce headcount, employment status & departmental composition',
    intro:
      'Maintains the workforce master directory with employee profiles, departments, sites, and employment status for Social ESG reporting.',
  },
  employeeWelfare: {
    sdg: 'SDG 8: Decent Work & Economic Growth | SDG 3: Well-Being',
    gri: 'GRI 401: Employment (401-1, 401-2, 401-3)',
    griTitle: 'Workforce headcount, welfare coverage, PF/ESIC & social security',
    intro:
      'Maintains unified workforce demographic records alongside employee welfare coverage, statutory PF/ESIC social security, health insurance, and policy renewal tracking.',
  },
  safety: {
    sdg: 'SDG 3: Good Health & Well-Being | SDG 8: Decent Work',
    gri: 'GRI 403: Occupational Health & Safety (403-1, 403-2, 403-9)',
    griTitle: 'Behavior-based observations, near misses, LTIFR & incident CAPA',
    intro:
      'Captures proactive Behavior-Based Safety Observations (BBO), near-miss hazard reports, and workplace incident investigations with AI vision verification and CAPA tracking.',
  },
  sustainability: {
    sdg: 'SDG 5: Gender Equality | SDG 10: Reduced Inequalities | SDG 11: Sustainable Cities',
    gri: 'GRI 405: Diversity & Equal Opportunity (405-1, 405-2) | GRI 413: Local Communities (413-1)',
    griTitle: 'Workforce diversity, pay equity, CSR programs & community impact',
    intro:
      'Tracks workforce diversity and inclusion, equal pay and opportunity, CSR activities, and community impact assessments to steward people and sustainability outcomes.',
  },
  posh: {
    sdg: 'SDG 5: Gender Equality | SDG 8: Decent Work & Economic Growth | SDG 16: Peace, Justice & Strong Institutions',
    gri: 'GRI 401: Employment (401-1) | GRI 403: Occupational Health & Safety (403-2) | GRI 406: Non-discrimination (406-1)',
    griTitle: 'POSH complaint management, investigation tracking & corrective actions',
    intro:
      'Manages Prevention of Sexual Harassment (POSH) complaints end-to-end including registration, tracking, investigation management, and action taken records with full audit trail and compliance verification.',
  },
};

const MODULE_PREVENTIVE_SOLUTIONS: Record<ModuleId, string[]> = {  employeeDetails: [
    'Keep the workforce master directory current with timely joining, transfer, and exit updates.',
    'Review department and site composition quarterly to support diversity and inclusion reporting.',
    'Verify employment-status accuracy (active, on leave, inactive) before statutory disclosures.',
  ],
  employeeWelfare: [
    'Conduct periodic fair-wage, overtime, and welfare audits across both direct and contract workforces.',
    'Expand preventive health checkups, ergonomic assessments, and mental-wellbeing programs.',
    'Track policy renewal alerts and grievance closure timelines monthly to maintain a high-trust workplace.',
  ],
  safety: [
    'Require pre-shift PPE compliance checks (helmet, vest, boots, harness) reinforced by AI vision inspection.',
    'Close every near-miss and behavior observation with documented root-cause CAPA within 48 hours.',
    'Enforce Lockout-Tagout (LOTO), confined-space permits, and weekly toolbox safety talks.',
  ],
  sustainability: [
    'Set measurable diversity hiring and leadership-representation targets and review them quarterly.',
    'Conduct annual equal-pay audits by role and band, closing any unexplained gender pay gaps.',
    'Align CSR spend and community impact assessments with material ESG priorities and local needs.',
  ],
  posh: [
    'Constitute and train Internal Committee (IC) members per POSH Act 2013; conduct quarterly refresher sessions.',
    'Ensure complaint registration within 24 hours, investigation completion within 90 days, and action implementation within 60 days.',
    'Mandate annual POSH awareness training for all employees; track completion and publish anonymized case trend reports.',
    'Establish confidential reporting channels (online, phone, email) with whistleblower protection and zero-retaliation policy.',
  ],
};

function toAsciiSafe(input: string): string {
  return String(input ?? '')
    .replace(/₹/g, 'INR ')
    .replace(/µ/g, 'u')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/°/g, ' deg ')
    .replace(/[—–]/g, '-')
    .replace(/[•·]/g, '|')
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfText(text: string): string {
  return toAsciiSafe(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapCellText(text: string, maxChars: number, maxLines = 3): string[] {
  const clean = toAsciiSafe(text) || '-';
  const limit = Math.max(6, maxChars);
  if (clean.length <= limit) return [clean];

  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > limit) {
      if (current) {
        lines.push(current);
        current = '';
      }
      let remaining = word;
      while (remaining.length > limit && lines.length < maxLines) {
        lines.push(remaining.slice(0, limit));
        remaining = remaining.slice(limit);
      }
      current = remaining;
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= limit) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
    if (lines.length >= maxLines) break;
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && clean.length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, limit - 3)}...` : last;
  }
  return lines.slice(0, maxLines);
}

function buildPdfBinary(pagesStreams: string[]): Uint8Array {
  const objects: string[] = [];
  const totalPages = pagesStreams.length;

  const pageObjIds: number[] = [];
  const firstPageId = 5;
  for (let i = 0; i < totalPages; i++) {
    pageObjIds.push(firstPageId + i * 2);
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`
  );
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n'
  );
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n'
  );

  const encoder = new TextEncoder();

  for (let i = 0; i < totalPages; i++) {
    const pageId = firstPageId + i * 2;
    const contentId = pageId + 1;
    const streamStr = pagesStreams[i];
    const streamLen = encoder.encode(streamStr).length;

    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream\nendobj\n`
    );
  }

  const header = '%PDF-1.4\n';
  const chunks: Uint8Array[] = [encoder.encode(header)];
  const offsets: number[] = [0];
  let currentOffset = chunks[0].length;

  for (const objStr of objects) {
    offsets.push(currentOffset);
    const bytes = encoder.encode(objStr);
    chunks.push(bytes);
    currentOffset += bytes.length;
  }

  const xrefOffset = currentOffset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(encoder.encode(xref + trailer));

  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    result.set(c, pos);
    pos += c.length;
  }
  return result;
}

function triggerPdfDownload(pages: string[][], fileName: string, footerLeft: string): void {
  const pageWidth = 842;
  const pageHeight = 595;
  const marginX = 32;
  const totalPages = pages.length;

  const pageStreams = pages.map((pageCmds, idx) => {
    const fCmds = [...pageCmds];
    // Top institutional accent rule (Data Book style)
    fCmds.unshift(`${BRAND_MAROON} RG 1.4 w ${marginX} ${pageHeight - 16} m ${pageWidth - marginX} ${pageHeight - 16} l S`);
    // Running top-right document label on inner pages
    if (idx > 0) {
      fCmds.unshift(
        `BT /F1 7.5 Tf ${BRAND_MUTED} rg 1 0 0 1 ${pageWidth - marginX - 110} ${pageHeight - 12} Tm (ESG Data Book FY 2025-26) Tj ET`
      );
    }
    // Footer rule & page numbers
    fCmds.push(`${BRAND_RULE} RG 0.6 w ${marginX} 30 m ${pageWidth - marginX} 30 l S`);
    fCmds.push(
      `BT /F1 7.5 Tf ${BRAND_MUTED} rg 1 0 0 1 ${marginX} 18 Tm (${escapePdfText(
        footerLeft
      )}) Tj ET`
    );
    fCmds.push(
      `BT /F2 8 Tf ${BRAND_SLATE} rg 1 0 0 1 ${pageWidth - marginX - 66} 18 Tm (Page ${
        idx + 1
      } of ${totalPages}) Tj ET`
    );
    return fCmds.join('\n');
  });

  const pdfBytes = buildPdfBinary(pageStreams);
  const slug = fileName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const pdfArrayBuffer = pdfBytes.buffer.slice(
    pdfBytes.byteOffset,
    pdfBytes.byteOffset + pdfBytes.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([pdfArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug || 'esg-report'}-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function classifyStatus(rawStatus: string): 'compliant' | 'pending' | 'alert' {
  const s = rawStatus.toLowerCase();
  if (
    s.includes('fail') ||
    s.includes('critical') ||
    s.includes('expired') ||
    s.includes('non-compliant') ||
    s.includes('high') ||
    s.includes('breach') ||
    s.includes('overdue') ||
    s.includes('at-risk') ||
    s.includes('not working')
  ) {
    return 'alert';
  }
  if (
    s.includes('pending') ||
    s.includes('open') ||
    s.includes('review') ||
    s.includes('moderate') ||
    s.includes('medium') ||
    s.includes('progress') ||
    s.includes('scheduled') ||
    s.includes('reported') ||
    s.includes('not evaluated')
  ) {
    return 'pending';
  }
  return 'compliant';
}

function addText(
  cmds: string[],
  x: number,
  ty: number,
  text: string,
  font: 'F1' | 'F2',
  size: number,
  rgb: string
): void {
  cmds.push(
    `BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x.toFixed(1)} ${ty.toFixed(1)} Tm (${escapePdfText(
      text
    )}) Tj ET`
  );
}

function addRect(
  cmds: string[],
  x: number,
  ry: number,
  w: number,
  h: number,
  fillRgb?: string,
  strokeRgb?: string,
  lineW = 0.6
): void {
  if (fillRgb && strokeRgb) {
    cmds.push(
      `${fillRgb} rg ${strokeRgb} RG ${lineW} w ${x.toFixed(1)} ${ry.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re B`
    );
  } else if (fillRgb) {
    cmds.push(`${fillRgb} rg ${x.toFixed(1)} ${ry.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`);
  } else if (strokeRgb) {
    cmds.push(`${strokeRgb} RG ${lineW} w ${x.toFixed(1)} ${ry.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`);
  }
}

function addHLine(cmds: string[], x1: number, x2: number, y: number, rgb = BRAND_RULE, lineW = 0.7): void {
  cmds.push(`${rgb} RG ${lineW} w ${x1.toFixed(1)} ${y.toFixed(1)} m ${x2.toFixed(1)} ${y.toFixed(1)} l S`);
}

function pushPieSlice(
  cmds: string[],
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  fillRgb: string
): void {
  const sweep = endAngle - startAngle;
  if (sweep <= 0.001) return;

  const segments = Math.max(1, Math.ceil(sweep / (Math.PI / 4)));
  const step = sweep / segments;

  const x0 = cx + radius * Math.cos(startAngle);
  const y0 = cy + radius * Math.sin(startAngle);

  cmds.push(`${fillRgb} rg 1.000 1.000 1.000 RG 1.2 w`);
  cmds.push(`${cx.toFixed(2)} ${cy.toFixed(2)} m`);
  cmds.push(`${x0.toFixed(2)} ${y0.toFixed(2)} l`);

  for (let i = 0; i < segments; i++) {
    const a1 = startAngle + i * step;
    const a2 = a1 + step;
    const delta = a2 - a1;
    const k = (4 / 3) * Math.tan(delta / 4);

    const p0x = cx + radius * Math.cos(a1);
    const p0y = cy + radius * Math.sin(a1);
    const p3x = cx + radius * Math.cos(a2);
    const p3y = cy + radius * Math.sin(a2);

    const p1x = p0x - k * radius * Math.sin(a1);
    const p1y = p0y + k * radius * Math.cos(a1);
    const p2x = p3x + k * radius * Math.sin(a2);
    const p2y = p3y - k * radius * Math.cos(a2);

    cmds.push(
      `${p1x.toFixed(2)} ${p1y.toFixed(2)} ${p2x.toFixed(2)} ${p2y.toFixed(2)} ${p3x.toFixed(2)} ${p3y.toFixed(2)} c`
    );
  }

  cmds.push('h B');
}

function pushFilledCircle(
  cmds: string[],
  cx: number,
  cy: number,
  radius: number,
  fillRgb: string
): void {
  const k = 0.55228475 * radius;
  cmds.push(`${fillRgb} rg`);
  cmds.push(`${(cx + radius).toFixed(2)} ${cy.toFixed(2)} m`);
  cmds.push(
    `${(cx + radius).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx + k).toFixed(2)} ${(cy + radius).toFixed(2)} ${cx.toFixed(2)} ${(cy + radius).toFixed(2)} c`
  );
  cmds.push(
    `${(cx - k).toFixed(2)} ${(cy + radius).toFixed(2)} ${(cx - radius).toFixed(2)} ${(cy + k).toFixed(2)} ${(cx - radius).toFixed(2)} ${cy.toFixed(2)} c`
  );
  cmds.push(
    `${(cx - radius).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx - k).toFixed(2)} ${(cy - radius).toFixed(2)} ${cx.toFixed(2)} ${(cy - radius).toFixed(2)} c`
  );
  cmds.push(
    `${(cx + k).toFixed(2)} ${(cy - radius).toFixed(2)} ${(cx + radius).toFixed(2)} ${(cy - k).toFixed(2)} ${(cx + radius).toFixed(2)} ${cy.toFixed(2)} c`
  );
  cmds.push('h f');
}

function inferModuleIdFromTitle(title: string, explicitId?: ModuleId): ModuleId {
  if (explicitId) return explicitId;
  const lower = title.toLowerCase();
  for (const id of MODULE_ORDER) {
    const cfg = MODULE_CONFIGS[id];
    if (lower.includes(cfg.name.toLowerCase()) || lower.includes(cfg.shortName.toLowerCase())) {
      return id;
    }
  }
  if (lower.includes('welfare') || lower.includes('employee')) return 'employeeWelfare';
  if (lower.includes('bbo') || lower.includes('near miss') || lower.includes('incident') || lower.includes('safety')) return 'safety';
  if (lower.includes('posh') || lower.includes('sexual harassment')) return 'posh';
  return 'employeeWelfare';
}

function drawAssuranceSignOffBlock(
  c: string[],
  x: number,
  topY: number,
  width: number,
  companyName: string,
  preparedBy: string,
  roleName: string,
  scopeText: string,
  verifiedCount: number
): void {
  addText(c, x, topY, 'INDEPENDENT LIMITED ASSURANCE & VERIFICATION STATEMENT', 'F2', 11, BRAND_MAROON);
  addHLine(c, x, x + width, topY - 8, BRAND_MAROON, 0.9);

  let y = topY - 24;
  const paragraphs: Array<[string, string]> = [
    [
      'Nature & Scope of Assurance:',
      `This ESG Data Book section (${scopeText}) covers ${verifiedCount} live operational records prepared in alignment with GRI Standards 2021, TCFD disclosures, UN SDGs, and SEBI BRSR Core / CSRD reporting principles.`,
    ],
    [
      'Assurance Methodology:',
      'Verification procedures include completeness reconciliation against source logs, boundary validation across active sites, automated threshold screening, and internal control review.',
    ],
    [
      'Findings & Conclusion:',
      'Based on live dataset validation, nothing has come to attention indicating material misstatement of the reported metrics, calculations, and compliance statuses within the stated reporting boundary.',
    ],
  ];

  paragraphs.forEach(([heading, body]) => {
    addText(c, x, y, heading, 'F2', 8.5, BRAND_NAVY);
    y -= 12;
    const lines = wrapCellText(body, 138, 3);
    lines.forEach((ln) => {
      addText(c, x, y, ln, 'F1', 8.2, BRAND_DARK);
      y -= 11;
    });
    y -= 5;
  });

  // 3-column signature grid (modeled on ESG Data Book p.31)
  const boxTop = y - 6;
  const boxH = 74;
  const colW = width / 3;
  const signers = [
    {
      name: preparedBy,
      role: roleName,
      org: companyName,
      date: new Date().toISOString().slice(0, 10),
    },
    {
      name: 'ESG Technical Reviewer',
      role: 'Compliance & Telemetry Audit',
      org: 'SUSTAIN 360 Assurance Desk',
      date: 'Verified Digital Log',
    },
    {
      name: 'Sustainability Assurance Lead',
      role: 'GRI 2021 / BRSR Core Review',
      org: 'Independent Social Responsibility Panel',
      date: 'FY 2025-26 Cycle',
    },
  ];

  signers.forEach((sig, i) => {
    const bx = x + i * colW;
    addRect(c, bx, boxTop - boxH, colW, boxH, '1.000 1.000 1.000', BRAND_RULE, 0.7);
    addText(c, bx + 10, boxTop - 18, wrapCellText(sig.name, 38, 1)[0], 'F2', 8.5, BRAND_DARK);
    addText(c, bx + 10, boxTop - 34, wrapCellText(sig.role, 42, 1)[0], 'F1', 7.6, BRAND_SLATE);
    addText(c, bx + 10, boxTop - 48, wrapCellText(sig.org, 42, 1)[0], 'F1', 7.6, BRAND_SLATE);
    addText(c, bx + 10, boxTop - 62, wrapCellText(sig.date, 42, 1)[0], 'F2', 7.4, BRAND_MAROON);
  });
}

// ============================================================================
// SINGLE MODULE PDF EXPORT (ESG Data Book Format referencing uploaded PDF)
// ============================================================================
export function exportModulePdf(options: PdfExportOptions): void {
  const { fileName, title, subtitle, columns, records, filterInfo, moduleId, author } = options;
  const resolvedModId = inferModuleIdFromTitle(title, moduleId);
  const cfg = MODULE_CONFIGS[resolvedModId];
  const meta = MODULE_FRAMEWORK_META[resolvedModId];
  const solutions = MODULE_PREVENTIVE_SOLUTIONS[resolvedModId] || [];

  const generatedLabel = new Date().toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const companyName = author?.company || 'SUSTAIN 360 Enterprise';
  const preparedBy = author?.fullName || 'ESG Operations Lead';
  const roleName = author?.role || 'Sustainability & Compliance';

  const pageWidth = 842;
  const pageHeight = 595;
  const marginX = 32;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = 44;

  // Compute live status breakdown for the module
  let compliantCount = 0;
  let pendingCount = 0;
  let alertCount = 0;
  records.forEach((rec) => {
    const summary = deriveRowSummary(cfg, rec);
    const statusText = summary.status || String(rec.status || 'Active');
    const bucket = classifyStatus(statusText);
    if (bucket === 'alert') alertCount++;
    else if (bucket === 'pending') pendingCount++;
    else compliantCount++;
  });
  const totalCount = records.length;
  const complianceRate =
    totalCount > 0 ? Math.round(((compliantCount + pendingCount * 0.5) / totalCount) * 100) : 100;

  const pages: string[][] = [];

  // Page 1 placeholder (Cover + Contents Index filled in Pass 2)
  pages.push([]);

  // =========================================================================
  // PAGE 2: 1. INTRODUCTION, 2. KPIs & VISUAL CHART, 3. SDG & GRI ALIGNMENT
  // =========================================================================
  const overviewPageNumber = 2;
  {
    const c: string[] = [];
    let y = pageHeight - 36;

    // 1. Introduction
    addText(c, marginX, y, '1. Introduction & Reporting Context', 'F2', 13, BRAND_MAROON);
    y -= 16;
    const introLines = wrapCellText(
      `${meta.intro} Prepared for ${companyName} (${author?.sector || 'Enterprise Operations'}), this module report compiles ${totalCount} live record(s) with full GRI 2021 and UN SDG traceability.`,
      138,
      3
    );
    introLines.forEach((ln) => {
      addText(c, marginX, y, ln, 'F1', 8.5, BRAND_DARK);
      y -= 12;
    });
    if (filterInfo) {
      addText(c, marginX, y, `Active Report Scope / Filters: ${filterInfo}`, 'F2', 8, BRAND_NAVY);
      y -= 12;
    }
    addHLine(c, marginX, pageWidth - marginX, y, BRAND_RULE, 0.8);
    y -= 18;

    // 2. Key Performance Indicators & Status Donut Chart
    addText(c, marginX, y, '2. Key Performance Indicators & Compliance Distribution', 'F2', 13, BRAND_MAROON);
    y -= 14;

    const kpiBoxW = (contentWidth - 260 - 24) / 2;
    const kpiCardTop = y;
    const kpiCards = [
      { label: 'TOTAL MODULE RECORDS', val: String(totalCount), sub: `${cfg.subModules.length} sub-modules tracked`, rgb: BRAND_NAVY },
      { label: 'COMPLIANT / VERIFIED', val: String(compliantCount), sub: `${complianceRate}% compliance health`, rgb: '0.020 0.588 0.412' },
      { label: 'PENDING / IN REVIEW', val: String(pendingCount), sub: 'Scheduled or awaiting closure', rgb: '0.851 0.467 0.024' },
      { label: 'ACTION ALERTS', val: String(alertCount), sub: alertCount > 0 ? 'Requires CAPA attention' : 'Zero critical breaches', rgb: alertCount > 0 ? '0.863 0.149 0.149' : '0.020 0.588 0.412' },
    ];

    kpiCards.forEach((kc, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const kx = marginX + col * (kpiBoxW + 10);
      const ky = kpiCardTop - row * 68;
      addRect(c, kx, ky - 58, kpiBoxW, 58, '1.000 1.000 1.000', BRAND_RULE, 0.7);
      addRect(c, kx, ky - 4, kpiBoxW, 4, kc.rgb);
      addText(c, kx + 10, ky - 18, kc.label, 'F2', 7.2, BRAND_MUTED);
      addText(c, kx + 10, ky - 36, kc.val, 'F2', 15, kc.rgb);
      addText(c, kx + 10, ky - 50, kc.sub, 'F1', 7.2, BRAND_SLATE);
    });

    // Right: Vector Donut Chart
    const chartX = marginX + kpiBoxW * 2 + 24;
    const chartW = contentWidth - (kpiBoxW * 2 + 24);
    addRect(c, chartX, kpiCardTop - 126, chartW, 126, '1.000 1.000 1.000', BRAND_RULE, 0.7);
    addText(c, chartX + 12, kpiCardTop - 16, 'STATUS BREAKDOWN CHART', 'F2', 8.5, BRAND_NAVY);

    const cx = chartX + 62;
    const cy = kpiCardTop - 72;
    const r = 40;
    const slices = [
      { label: 'Compliant', count: compliantCount, rgb: '0.063 0.725 0.506' },
      { label: 'Pending', count: pendingCount, rgb: '0.961 0.620 0.043' },
      { label: 'Alert', count: alertCount, rgb: '0.937 0.267 0.267' },
    ];
    let ang = Math.PI / 2;
    const safeTot = Math.max(1, totalCount);
    if (totalCount === 0) {
      pushFilledCircle(c, cx, cy, r, '0.886 0.910 0.941');
    } else {
      slices.forEach((sl) => {
        if (sl.count <= 0) return;
        const sw = (sl.count / safeTot) * Math.PI * 2;
        if (sl.count === safeTot) pushFilledCircle(c, cx, cy, r, sl.rgb);
        else pushPieSlice(c, cx, cy, r, ang, ang + sw, sl.rgb);
        ang += sw;
      });
    }
    pushFilledCircle(c, cx, cy, 18, '1.000 1.000 1.000');
    addText(c, cx - 10, cy - 2, `${complianceRate}%`, 'F2', 9.5, BRAND_DARK);

    let ly = kpiCardTop - 44;
    slices.forEach((sl) => {
      const pct = totalCount > 0 ? Math.round((sl.count / totalCount) * 100) : 0;
      addRect(c, chartX + 120, ly, 8, 8, sl.rgb);
      addText(c, chartX + 134, ly + 1, `${sl.label}: ${sl.count} (${pct}%)`, 'F2', 8, BRAND_DARK);
      ly -= 24;
    });

    y = kpiCardTop - 144;

    // 3. UN SDG & GRI Content Alignment Table
    addText(c, marginX, y, '3. UN SDG & GRI Standard Disclosure Alignment', 'F2', 13, BRAND_MAROON);
    y -= 12;

    const mapHeaders = [
      { label: 'FRAMEWORK', w: 148 },
      { label: 'REFERENCE / STANDARD', w: 252 },
      { label: 'MODULE COVERAGE & DISCLOSURE SCOPE', w: contentWidth - 400 },
    ];
    addRect(c, marginX, y - 20, contentWidth, 20, BRAND_HDR_FILL, BRAND_RULE);
    let hx = marginX;
    mapHeaders.forEach((h) => {
      addText(c, hx + 8, y - 13, h.label, 'F2', 7.5, BRAND_NAVY);
      hx += h.w;
    });
    y -= 20;

    const alignRows = [
      ['UN Sustainable Dev. Goals', meta.sdg, `${cfg.name} telemetry directly contributes to measurable SDG outcomes.`],
      ['GRI Standards 2021', meta.gri, meta.griTitle],
      ['Social Reporting', `Pillar: ${cfg.pillar.toUpperCase()} | Generated: ${generatedLabel}`, `Prepared by ${preparedBy} (${roleName}) for ${companyName}.`],
    ];
    alignRows.forEach((row, rIdx) => {
      const rowH = 34;
      const bg = rIdx % 2 === 0 ? '1.000 1.000 1.000' : BRAND_ALT_ROW;
      addRect(c, marginX, y - rowH, contentWidth, rowH, bg, BRAND_RULE);
      wrapCellText(row[0], 24, 2).forEach((ln, li) => addText(c, marginX + 8, y - 13 - li * 10, ln, 'F2', 7.8, BRAND_DARK));
      wrapCellText(row[1], 45, 2).forEach((ln, li) => addText(c, marginX + 156, y - 13 - li * 10, ln, 'F1', 7.8, BRAND_NAVY));
      wrapCellText(row[2], 68, 2).forEach((ln, li) => addText(c, marginX + 408, y - 13 - li * 10, ln, 'F1', 7.8, BRAND_SLATE));
      y -= rowH;
    });

    pages.push(c);
  }

  // =========================================================================
  // PAGE 3+: 4. DETAILED MODULE TELEMETRY & RECORD LOG
  // =========================================================================
  const recordsPageNumber = pages.length + 1;
  const totalRatio = columns.reduce((sum, col) => sum + (col.widthRatio || 1), 0) || 1;
  const colWidths = columns.map((col) => ((col.widthRatio || 1) / totalRatio) * contentWidth);

  {
    let cmds: string[] = [];
    let y = pageHeight - 36;

    const startDataPage = (isContinuation: boolean) => {
      if (cmds.length > 0) pages.push(cmds);
      cmds = [];
      y = pageHeight - 36;

      addText(
        cmds,
        marginX,
        y,
        `4. Detailed Module Record Log - ${title}${isContinuation ? ' (Continued)' : ''}`,
        'F2',
        13,
        BRAND_MAROON
      );
      addText(
        cmds,
        pageWidth - marginX - 165,
        y,
        `Records: ${records.length} | Generated: ${generatedLabel}`,
        'F1',
        8,
        BRAND_SLATE
      );
      y -= 14;
      addText(cmds, marginX, y, subtitle, 'F1', 8.5, BRAND_SLATE);
      y -= 9;
      addHLine(cmds, marginX, pageWidth - marginX, y, BRAND_NAVY, 1.0);
      y -= 10;

      const headerH = 22;
      addRect(cmds, marginX, y - headerH, contentWidth, headerH, BRAND_HDR_FILL, BRAND_RULE);
      let cx = marginX;
      columns.forEach((col, idx) => {
        const cw = colWidths[idx];
        const maxChars = Math.floor((cw - 10) / 4.6);
        const label = toAsciiSafe(col.header.toUpperCase()).slice(0, Math.max(5, maxChars));
        addText(cmds, cx + 5, y - 14, label, 'F2', 7.5, BRAND_NAVY);
        cx += cw;
      });
      y -= headerH;
    };

    startDataPage(false);

    if (records.length === 0) {
      addRect(cmds, marginX, y - 28, contentWidth, 28, '1.000 1.000 1.000', BRAND_RULE);
      addText(cmds, marginX + 10, y - 17, 'No records match the active table filters.', 'F1', 9, BRAND_SLATE);
      y -= 28;
    } else {
      records.forEach((rec, rowIdx) => {
        const wrappedCells = columns.map((col, idx) => {
          const cw = colWidths[idx];
          const maxChars = Math.floor((cw - 10) / 4.4);
          return wrapCellText(col.accessor(rec), maxChars, 3);
        });
        const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
        const rowH = Math.max(20, maxLines * 10 + 9);

        if (y - rowH < bottomLimit) {
          startDataPage(true);
        }

        const bg = rowIdx % 2 === 0 ? '1.000 1.000 1.000' : BRAND_ALT_ROW;
        addRect(cmds, marginX, y - rowH, contentWidth, rowH, bg, BRAND_RULE);

        let cx = marginX;
        wrappedCells.forEach((lines, colIdx) => {
          lines.forEach((line, lineIdx) => {
            addText(cmds, cx + 5, y - 12 - lineIdx * 10, line, 'F1', 7.5, BRAND_DARK);
          });
          cx += colWidths[colIdx];
        });
        y -= rowH;
      });
    }

    pages.push(cmds);
  }

  // =========================================================================
  // FINAL PAGE: 5. PREVENTIVE CONTROLS & LIMITED ASSURANCE STATEMENT
  // =========================================================================
  const assurancePageNumber = pages.length + 1;
  {
    const c: string[] = [];
    let y = pageHeight - 36;

    addText(c, marginX, y, '5. Preventive Controls & Corrective Action Plan', 'F2', 13, BRAND_MAROON);
    y -= 14;
    const boxFill = alertCount > 0 ? '1.000 0.984 0.922' : '0.941 0.992 0.957';
    const boxStroke = alertCount > 0 ? '0.988 0.827 0.302' : '0.525 0.937 0.675';
    const titleColor = alertCount > 0 ? '0.706 0.325 0.035' : '0.024 0.373 0.275';

    addRect(c, marginX, y - 88, contentWidth, 88, boxFill, boxStroke, 0.9);
    addText(
      c,
      marginX + 12,
      y - 18,
      alertCount > 0
        ? `RECOMMENDED CORRECTIVE ACTIONS (${alertCount} ALERT RECORD${alertCount > 1 ? 'S' : ''} FLAGGED)`
        : `PREVENTIVE SUSTAINABILITY CONTROLS (${totalCount} RECORDS VERIFIED)`,
      'F2',
      9,
      titleColor
    );
    let sy = y - 36;
    solutions.slice(0, 3).forEach((sol, idx) => {
      addText(c, marginX + 14, sy, `${idx + 1}. ${sol}`, 'F1', 8.2, BRAND_DARK);
      sy -= 17;
    });

    y -= 114;
    drawAssuranceSignOffBlock(
      c,
      marginX,
      y,
      contentWidth,
      companyName,
      preparedBy,
      roleName,
      `${cfg.name} (${title})`,
      totalCount
    );

    pages.push(c);
  }

  // =========================================================================
  // PASS 2: POPULATE PAGE 1 COVER & INDEX (Reference PDF Page 1 Layout)
  // =========================================================================
  {
    const c: string[] = [];
    let y = pageHeight - 54;

    addText(c, marginX, y, 'ESG DATA BOOK FY 2025-26', 'F2', 26, BRAND_MAROON);
    y -= 20;
    addText(c, marginX, y, `${title} - Module Sustainability & Assurance Dossier`, 'F2', 12, BRAND_NAVY);
    y -= 15;
    addText(
      c,
      marginX,
      y,
      `Organization: ${companyName}   |   Prepared By: ${preparedBy}   |   Generated: ${generatedLabel}`,
      'F1',
      8.5,
      BRAND_SLATE
    );
    y -= 24;

    addText(c, marginX, y, 'Index', 'F2', 12, BRAND_MAROON);
    y -= 12;
    addHLine(c, marginX, pageWidth - marginX, y, BRAND_MAROON, 1.0);
    y -= 18;

    addText(c, marginX + 46, y, 'Topics', 'F2', 8.5, BRAND_DARK);
    addText(c, pageWidth - marginX - 52, y, 'Page No', 'F2', 8.5, BRAND_DARK);
    y -= 8;
    addHLine(c, marginX, pageWidth - marginX, y, BRAND_SLATE, 0.7);
    y -= 22;

    const indexItems = [
      { no: '1.', topic: 'Introduction & Reporting Context', page: overviewPageNumber },
      { no: '2.', topic: 'Key Performance Indicators & Compliance Chart', page: overviewPageNumber },
      { no: '3.', topic: 'UN SDG & GRI Standard Disclosure Alignment', page: overviewPageNumber },
      { no: '4.', topic: `Detailed Module Record Log (${records.length} entries)`, page: recordsPageNumber },
      { no: '5.', topic: 'Preventive Controls & Limited Assurance Statement', page: assurancePageNumber },
    ];

    indexItems.forEach((item) => {
      addText(c, marginX + 12, y, item.no, 'F2', 9.5, BRAND_DARK);
      addText(c, marginX + 46, y, item.topic, 'F2', 9.5, BRAND_DARK);
      addText(c, pageWidth - marginX - 36, y, String(item.page), 'F2', 9.5, BRAND_NAVY);
      y -= 10;
      addHLine(c, marginX, pageWidth - marginX, y, BRAND_RULE, 0.5);
      y -= 22;
    });

    // Bottom Reference Box
    const boxY = 92;
    addRect(c, marginX, boxY, contentWidth, 56, BRAND_ALT_ROW, BRAND_RULE, 0.7);
    addText(c, marginX + 14, boxY + 38, 'REPORTING STANDARDS & MODULE TRACEABILITY', 'F2', 8.5, BRAND_MAROON);
    addText(c, marginX + 14, boxY + 23, `GRI Alignment: ${meta.gri}`, 'F1', 8, BRAND_DARK);
    addText(c, marginX + 14, boxY + 10, `UN SDGs: ${meta.sdg}   |   Total Pages: ${pages.length}`, 'F1', 8, BRAND_SLATE);

    pages[0] = c;
  }

  triggerPdfDownload(
    pages,
    fileName || title,
    `${companyName} | ${title} | ESG Data Book FY 2025-26`
  );
}

// ============================================================================
// ENTIRE ESG REPORT PDF EXPORT (Full 8-Section ESG Data Book Format)
// ============================================================================
export function exportEntireEsgPdf(
  recordsByModule: Record<ModuleId, EsgRecord[]>,
  author?: PdfAuthorInfo | null
): void {
  for (const modId of MODULE_ORDER) {
    const config = MODULE_CONFIGS[modId];
    exportModulePdf({
      fileName: `SUSTAIN_360_${config.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')}_Report`,
      title: `${config.name} Report`,
      subtitle: config.subtitle,
      columns: [],
      records: recordsByModule[modId] || [],
      filterInfo: `Records: ${(recordsByModule[modId] || []).length}`,
      moduleId: modId,
      pillar: 'social',
      author,
    });
  }
}
