import React, { useState } from 'react';
import { X, Sparkles, Eye, Layers } from 'lucide-react';
import { EsgRecord, ModuleConfig } from '../../types/esg';
import { StatusBadge } from '../common/StatusBadge';
import { evaluateModuleValues } from '../../utils/universalFileAutomation';
import { formatDateTimeDisplay } from '../../utils/tableHelpers';

interface RecordDetailModalProps {
  record: EsgRecord | null;
  config: ModuleConfig;
  onClose: () => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  record,
  config,
  onClose,
}) => {
  const [showAllSections, setShowAllSections] = useState(false);

  if (!record) return null;

  const matchedSub = record.subModuleCode
    ? config.subModules.find((s) => s.code === record.subModuleCode)
    : undefined;

  // By default, show ONLY the relevant sub-topic section matching this row.
  // If no subModuleCode is present, show only sections that actually contain data.
  const sectionsToDisplay = showAllSections
    ? config.sections
    : matchedSub
      ? [matchedSub.section]
      : config.sections.filter((sec) =>
          config.fields
            .filter((f) => f.section === sec)
            .some((f) => record[f.key] !== undefined && String(record[f.key]).trim() !== '')
        );

  const visibleSections =
    sectionsToDisplay.length > 0 ? sectionsToDisplay : [config.sections[0]];

  const hasRemarksFieldInDisplayed = visibleSections.some((sec) =>
    config.fields.some(
      (f) => f.section === sec && f.key.toLowerCase().includes('remark')
    )
  );

  const extraRemarkKey = [
    'remarks',
    'approvalRemarks',
    'reviewRemarks',
    'verRemarks',
    'stakeholderRemarks',
    'mitRemarks',
    'monRemarks',
    'directorRemarks',
    'govRemarks',
    'welfareRemarks',
    'bboVerificationRemarks',
    'nmVerificationRemarks',
    'gdRemarks',
    'epAssessmentRemarks',
  ].find((k) => record[k] !== undefined && String(record[k]).trim() !== '');

  const moduleEval = evaluateModuleValues(config, record, matchedSub?.code);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="animate-fade-slide-up flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white"
        style={{ boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)' }}
      >
        <div className="flex items-center justify-between border-b border-white/15 bg-gradient-to-r from-[#0A3C2D] to-[#0E523D] px-5 py-3.5 text-white">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[13px] uppercase tracking-widest text-emerald-100">
                {config.name}
              </span>
            </div>
            <h3 className="mt-0.5 text-sm font-bold sm:text-base">
              {matchedSub ? matchedSub.label.replace(/^\d+\.\d+\s*/, '') : 'Entry Details'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg bg-white/15 p-1.5 text-white transition hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto bg-[#F4F7F6] px-5 py-4">
          {visibleSections.map((section) => {
            const allSectionFields = config.fields.filter((f) => f.section === section);
            // Show fields that actually have data; if none are populated, fall back to all fields in this relevant section
            const populatedFields = allSectionFields.filter(
              (f) => record[f.key] !== undefined && String(record[f.key]).trim() !== ''
            );
            const fieldsToRender =
              populatedFields.length > 0 ? populatedFields : allSectionFields;
            const subTag = config.subModules.find((s) => s.section === section);

            return (
              <div
                key={section}
                className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card-sm"
              >
                <div className="mb-2.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0A3C2D]">
                    {subTag ? subTag.label.replace(/^\d+\.\d+\s*/, '') : section}
                  </h4>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {fieldsToRender.map((f) => {
                    const val = record[f.key];
                    const str =
                      val !== undefined && val !== ''
                        ? f.type === 'datetime-local'
                          ? formatDateTimeDisplay(val)
                          : String(val)
                        : '—';
                    const isStatusField =
                      f.key.toLowerCase().includes('status') && str !== '—';
                    return (
                      <div
                        key={f.key}
                        className={`rounded-lg border p-2.5 ${
                          f.type === 'textarea' ? 'sm:col-span-2' : ''
                        } ${
                          f.type === 'auto'
                            ? 'border-emerald-200 bg-[#ECFDF5]'
                            : 'border-slate-100 bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[13px] text-slate-500">
                          <span>{f.label}</span>
                          {f.type === 'auto' && <Sparkles className="h-2.5 w-2.5 text-[#0A3C2D]" />}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-900 break-words">
                          {isStatusField ? (
                            <StatusBadge value={str} />
                          ) : (
                            <>
                              {str}
                              {str !== '—' && f.unit ? (
                                <span className="ml-1 text-[#0A3C2D]">{f.unit}</span>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Real-time Automated Prediction Breakdown */}
          {moduleEval.status !== 'Not Evaluated' && (
            <div
              className={`rounded-xl border p-3.5 ${
                moduleEval.status === 'Pass'
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-rose-200 bg-rose-50/70'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  {moduleEval.headline}
                </span>
                <StatusBadge value={moduleEval.status} />
              </div>
              {moduleEval.failedChecks.length > 0 && (
                <p className="mt-1.5 text-[14px] font-medium text-rose-700">
                  Failed limits: {moduleEval.failedChecks.join(' • ')}
                </p>
              )}
              {moduleEval.passedChecks.length > 0 && (
                <p className="mt-1 text-[14px] text-emerald-700">
                  Passed checks: {moduleEval.passedChecks.join(' • ')}
                </p>
              )}
            </div>
          )}

          {/* Remarks card if entered on a sub-topic that didn't originally define remarks */}
          {!hasRemarksFieldInDisplayed && extraRemarkKey && config.id !== 'employeeDetails' && record.subModuleCode !== 'EMP.D' && (
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-card-sm">
              <div className="text-[13px] font-bold uppercase tracking-wider text-[#0A3C2D]">
                Data Entry Remarks
              </div>
              <p className="mt-1 text-xs font-medium text-slate-800">
                {String(record[extraRemarkKey])}
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-5 py-3">
          {config.sections.length > 1 ? (
            <button
              type="button"
              onClick={() => setShowAllSections((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-[#ECFDF5] px-3 py-1.5 text-[14px] font-semibold text-[#0A3C2D] transition hover:bg-emerald-100"
            >
              {showAllSections ? <Eye className="h-3.5 w-3.5" /> : <Layers className="h-3.5 w-3.5" />}
              {showAllSections ? 'Show Relevant Only' : 'Show All Module Sections'}
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="blue-btn h-8 rounded-lg px-4 text-xs font-bold"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
