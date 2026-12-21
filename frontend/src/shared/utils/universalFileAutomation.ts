import { FieldDefinition, ModuleConfig } from '../types/esg';

export interface FileParseResult {
  extracted: Record<string, string | number>;
  foundFieldLabels: string[];
  missingRequiredLabels: string[];
  hasAllRequired: boolean;
  fileName: string;
}

export interface ModuleCheckEvaluation {
  status: 'Pass' | 'Fail' | 'Not Evaluated';
  headline: string;
  passedChecks: string[];
  failedChecks: string[];
}

const hasVal = (v: unknown): boolean =>
  v !== undefined && v !== null && String(v).trim() !== '';

const num = (v: unknown): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const parsed = Number(String(v ?? '').replace(/,/g, '').trim());
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeToken = (s: string): string =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]/g, '');

const FIELD_ALIASES: Record<string, string[]> = {
  pm25Value: ['pm25', 'pm25value', 'pm2.5'],
  pm10Value: ['pm10', 'pm10value'],
  assessmentScore: ['assessmentscore', 'score'],
  targetValue: ['targetvalue', 'target'],
  actualValue: ['actualvalue', 'actual'],
  remarks: ['remarks', 'remark', 'notes', 'comment', 'comments', 'observation'],
};

// Key evaluation fields per module & sub-module that must be present in an uploaded
// report file before manual inputs can be safely hidden.
const SUBMODULE_REQUIRED_EVAL_KEYS: Record<string, string[]> = {
};

function parseCsvRows(text: string): Record<string, string> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return {};
  const sep = lines[0].includes('\t') ? '\t' : ',';
  const headers = lines[0]
    .split(sep)
    .map((h) => h.replace(/^["']|["']$/g, '').trim());
  const rowVals = lines[1]
    .split(sep)
    .map((v) => v.replace(/^["']|["']$/g, '').trim());
  const map: Record<string, string> = {};
  headers.forEach((h, i) => {
    if (h && rowVals[i] !== undefined) {
      map[normalizeToken(h)] = rowVals[i];
    }
  });
  return map;
}

function parseKeyValuePairs(text: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([a-zA-Z0-9 _()./%-]+?)\s*[:=,\t]\s*([^\r\n]+)$/);
    if (m) {
      const k = normalizeToken(m[1]);
      const v = m[2].replace(/^["']|["']$/g, '').trim();
      if (k && v) map[k] = v;
    }
  }
  return map;
}

function parseJsonObject(text: string): Record<string, string> {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return {};
  try {
    const parsed = JSON.parse(trimmed);
    const obj = Array.isArray(parsed) ? parsed[0] : parsed;
    if (!obj || typeof obj !== 'object') return {};
    const map: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== null && v !== undefined) {
        map[normalizeToken(k)] = String(v).trim();
      }
    }
    return map;
  } catch {
    return {};
  }
}

function coerceFieldValue(field: FieldDefinition, raw: string): string | number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (field.type === 'number') {
    const m = trimmed.match(/(-?\d+(?:,\d+)*(?:\.\d+)?)/);
    if (!m) return undefined;
    const n = Number(m[1].replace(/,/g, ''));
    return Number.isFinite(n) ? n : undefined;
  }

  if (field.type === 'date') {
    const iso = trimmed.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    if (iso) return iso[1];
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return undefined;
  }

  if ((field.type === 'select' || field.type === 'autocomplete') && field.options?.length) {
    const exact = field.options.find(
      (opt) => opt.toLowerCase() === trimmed.toLowerCase()
    );
    if (exact) return exact;
    const partial = field.options.find((opt) =>
      trimmed.toLowerCase().includes(opt.toLowerCase())
    );
    if (partial) return partial;
  }

  return trimmed;
}

export async function parseModuleFile(
  file: File,
  config: ModuleConfig,
  visibleFields: FieldDefinition[],
  subCode?: string
): Promise<FileParseResult> {
  let rawText = '';
  try {
    rawText = await file.text();
  } catch {
    rawText = '';
  }

  const kvMap = {
    ...parseKeyValuePairs(rawText),
    ...parseCsvRows(rawText),
    ...parseJsonObject(rawText),
  };

  // Search across visibleFields + any cross-section evaluation fields for this module
  const subKey = `${config.id}:${subCode || ''}`;
  const extraEvalKeys = SUBMODULE_REQUIRED_EVAL_KEYS[subKey] || [];
  const candidateFields: FieldDefinition[] = [...visibleFields];
  for (const key of extraEvalKeys) {
    if (!candidateFields.some((f) => f.key === key)) {
      const found = config.fields.find((f) => f.key === key);
      if (found) candidateFields.push(found);
    }
  }

  // Always check remarks too
  if (!candidateFields.some((f) => f.key === 'remarks')) {
    candidateFields.push({
      key: 'remarks',
      label: 'Remarks',
      type: 'textarea',
      section: '',
    });
  }

  const extracted: Record<string, string | number> = {};

  for (const field of candidateFields) {
    if (field.type === 'auto' || field.type === 'file' || field.type === 'image') continue;

    const tokens = new Set<string>([
      normalizeToken(field.key),
      normalizeToken(field.label),
      ...(FIELD_ALIASES[field.key] || []),
    ]);

    let rawMatch: string | undefined;
    for (const [k, v] of Object.entries(kvMap)) {
      if (tokens.has(k)) {
        rawMatch = v;
        break;
      }
    }

    // Fallback regex scan for numeric fields in unstructured text reports
    if (!rawMatch && field.type === 'number') {
      const aliases = [field.key, field.label.replace(/\(.*?\)/g, '').trim(), ...(FIELD_ALIASES[field.key] || [])];
      for (const alias of aliases) {
        if (!alias || alias.length < 2) continue;
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rx = new RegExp(`\\b${escaped}\\s*[:=,\\-]?\\s*(-?\\d+(?:,\\d+)*(?:\\.\\d+)?)`, 'i');
        const m = rawText.match(rx);
        if (m?.[1]) {
          rawMatch = m[1];
          break;
        }
      }
    }

    if (rawMatch !== undefined) {
      const coerced = coerceFieldValue(field, rawMatch);
      if (coerced !== undefined) {
        extracted[field.key] = coerced;
      }
    }
  }

  // Determine required fields for deciding whether to hide manual inputs
  const requiredFieldDefs: FieldDefinition[] = [];
  const addReq = (f: FieldDefinition) => {
    if (!requiredFieldDefs.some((r) => r.key === f.key)) {
      requiredFieldDefs.push(f);
    }
  };

  visibleFields
    .filter((f) => f.required && f.type !== 'auto' && f.type !== 'file' && f.type !== 'image')
    .forEach(addReq);

  for (const k of extraEvalKeys) {
    const def = candidateFields.find((f) => f.key === k);
    if (def) addReq(def);
  }

  // If a subtopic has neither required fields nor explicit eval keys, require at least
  // the editable non-file/non-remarks fields that hold primary data (first 2 editable fields)
  if (requiredFieldDefs.length === 0) {
    visibleFields
      .filter(
        (f) =>
          f.type !== 'auto' &&
          f.type !== 'file' &&
          f.type !== 'image' &&
          !f.key.toLowerCase().includes('remark')
      )
      .slice(0, 2)
      .forEach(addReq);
  }

  const foundFieldLabels = candidateFields
    .filter((f) => hasVal(extracted[f.key]))
    .map((f) => f.label);

  const missingRequiredLabels = requiredFieldDefs
    .filter((f) => !hasVal(extracted[f.key]))
    .map((f) => f.label);

  return {
    extracted,
    foundFieldLabels,
    missingRequiredLabels,
    hasAllRequired: requiredFieldDefs.length > 0 && missingRequiredLabels.length === 0,
    fileName: file.name,
  };
}

export function evaluateModuleValues(
  config: ModuleConfig,
  values: Record<string, string | number | undefined>,
  subCode?: string
): ModuleCheckEvaluation {
  const auto = config.computeAutoFields(
    values as Record<string, string | number>,
    { subCode }
  );

  const passedChecks: string[] = [];
  const failedChecks: string[] = [];

  switch (config.id) {
    default: {
      // Social-module generic real-time Pass/Fail check from auto-calculated status fields
      const statusCandidate =
        auto.assessmentResult ||
        auto.quorumStatus ||
        auto.policyStatus ||
        auto.performanceStatus ||
        values.complianceStatus ||
        values.verificationStatus;

      if (hasVal(values.assessmentScore)) {
        const score = num(values.assessmentScore);
        if (score >= 60) passedChecks.push(`Assessment Score ${score}% (≥ 60%)`);
        else failedChecks.push(`Assessment Score ${score}% (< 60%)`);
        return {
          status: score >= 60 ? 'Pass' : 'Fail',
          headline: `Training Assessment — ${score >= 60 ? 'Pass' : 'Fail'}`,
          passedChecks,
          failedChecks,
        };
      }

      if (hasVal(values.targetValue) && hasVal(values.actualValue)) {
        const ach = num(auto.performanceAchievement);
        if (ach >= 100) passedChecks.push(`Achievement ${ach}% of target`);
        else failedChecks.push(`Achievement ${ach}% (< 100% target)`);
        return {
          status: ach >= 100 ? 'Pass' : 'Fail',
          headline: `KPI Performance — ${ach}%`,
          passedChecks,
          failedChecks,
        };
      }

      if (hasVal(values.maxSalary) && hasVal(values.minSalary)) {
        const diffPct = num(auto.payDifferencePercentage);
        if (diffPct <= 10) passedChecks.push(`Pay Gap ${diffPct}% (≤ 10%)`);
        else failedChecks.push(`Pay Gap ${diffPct}% (> 10%)`);
        return {
          status: diffPct <= 10 ? 'Pass' : 'Fail',
          headline: `Equal Pay Check — ${diffPct}% diff`,
          passedChecks,
          failedChecks,
        };
      }

      if (hasVal(statusCandidate)) {
        const s = String(statusCandidate);
        const isFail = ['fail', 'expired', 'not met', 'rejected', 'critical', 'ineffective'].includes(
          s.toLowerCase()
        );
        if (isFail) failedChecks.push(s);
        else passedChecks.push(s);
        return {
          status: isFail ? 'Fail' : 'Pass',
          headline: `${config.shortName} Check — ${s}`,
          passedChecks,
          failedChecks,
        };
      }
    }
  }

  return {
    status: 'Not Evaluated',
    headline: 'Upload report file or enter values for real-time evaluation',
    passedChecks,
    failedChecks,
  };
}
