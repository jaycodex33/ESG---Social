import { EsgRecord, ModuleConfig, ModuleId } from '../types/esg';
import { MODULE_CONFIGS, MODULE_ORDER } from '../config/modulesRegistry';
import { deriveRowSummary } from './tableHelpers';

export interface CsvColumn {
  header: string;
  accessor: (rec: EsgRecord) => string;
}

/** BBO home-page report naming: `SUSTAIN_360_<Name>_Report`. */
const toReportFileBase = (name: string): string =>
  `SUSTAIN_360_${name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '')}_Report`;

function triggerCsvDownload(fileName: string, csvContent: string): void {
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileName}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCustomCsv(
  fileName: string,
  columns: CsvColumn[],
  records: EsgRecord[]
): void {
  const headers = columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
  const rows = records.map((rec) =>
    columns
      .map((c) => {
        const val = String(c.accessor(rec) ?? '').replace(/"/g, '""');
        return `"${val}"`;
      })
      .join(',')
  );

  triggerCsvDownload(fileName, [headers, ...rows].join('\n'));
}

export function buildModuleCsvColumns(config: ModuleConfig): CsvColumn[] {
  return [
    { header: 'Module', accessor: (r) => deriveRowSummary(config, r).subLabel },
    { header: 'Date', accessor: (r) => deriveRowSummary(config, r).date },
    { header: 'Time', accessor: (r) => deriveRowSummary(config, r).time },
    { header: 'Value', accessor: (r) => deriveRowSummary(config, r).value },
    { header: 'Status', accessor: (r) => deriveRowSummary(config, r).status || String(r.status || '—') },
    { header: 'Remarks', accessor: (r) => deriveRowSummary(config, r).remarks },
  ];
}

export function exportModuleCsv(config: ModuleConfig, records: EsgRecord[]): void {
  exportCustomCsv(toReportFileBase(config.name), buildModuleCsvColumns(config), records);
}

export function exportEntireEsgCsv(recordsByModule: Record<ModuleId, EsgRecord[]>): void {
  const flatRows: EsgRecord[] = [];

  for (const modId of MODULE_ORDER) {
    const cfg = MODULE_CONFIGS[modId];
    const recs = recordsByModule[modId] || [];
    for (const rec of recs) {
      const summary = deriveRowSummary(cfg, rec);
      flatRows.push({
        id: rec.id,
        subModuleCode: summary.subCode,
        createdAt: rec.createdAt,
        entryTime: summary.time,
        _pillar: cfg.pillar.toUpperCase(),
        _module: cfg.name,
        _subModule: summary.subLabel,
        _recordId: String(
          rec.employeeId ||
            rec.observationId ||
            rec.nearMissId ||
            rec.incidentId ||
            rec.policyId ||
            rec.riskId ||
            rec.regulationId ||
            rec.complianceId ||
            rec.caseId ||
            rec.securityId ||
            rec.sampleId ||
            rec.id
        ),
        _date: summary.date,
        _time: summary.time,
        _value: summary.value,
        _status: summary.status || String(rec.status || 'Active'),
        _remarks: summary.remarks,
      });
    }
  }

  const columns: CsvColumn[] = [
    { header: 'Pillar', accessor: (r) => String(r._pillar || '') },
    { header: 'Module', accessor: (r) => String(r._module || '') },
    { header: 'Sub-Module', accessor: (r) => String(r._subModule || '') },
    { header: 'Record ID', accessor: (r) => String(r._recordId || r.id) },
    { header: 'Date', accessor: (r) => String(r._date || '') },
    { header: 'Time', accessor: (r) => String(r._time || '') },
    { header: 'Key Metric / Value', accessor: (r) => String(r._value || '') },
    { header: 'Status', accessor: (r) => String(r._status || '') },
    { header: 'Remarks', accessor: (r) => String(r._remarks || '') },
  ];

  exportCustomCsv('SUSTAIN_360_Entire_ESG_Report', columns, flatRows);
}
