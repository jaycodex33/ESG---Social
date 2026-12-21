import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import { downloadEmployeeTemplate, parseEmployeeFile } from './employeeBulkImport';

interface BulkEmployeeUploadProps {
  existingRecords: EsgRecord[];
  onImport: (records: EsgRecord[]) => void;
}

export const BulkEmployeeUpload: React.FC<BulkEmployeeUploadProps> = ({ existingRecords, onImport }) => {
  const [parsedRecords, setParsedRecords] = useState<EsgRecord[]>([]);
  const [skippedCount, setSkippedCount] = useState(0);
  const [fileName, setFileName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const resetPreview = () => {
    setParsedRecords([]);
    setSkippedCount(0);
    setFileName('');
    setErrorMsg(null);
  };

  const handleFile = async (file: File | undefined | null) => {
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (!/\.(xlsx|xls|csv)$/.test(lowerName)) {
      setErrorMsg('Please select an Excel (.xlsx, .xls) or CSV file.');
      return;
    }
    try {
      setIsParsing(true);
      setErrorMsg(null);
      const result = await parseEmployeeFile(file, existingRecords);
      setParsedRecords(result.records);
      setSkippedCount(result.skipped);
      setFileName(file.name);
      if (result.records.length === 0) {
        setErrorMsg('No valid employee records found. Check the Employee Name column and try again.');
      }
    } catch (err) {
      resetPreview();
      setErrorMsg(err instanceof Error ? err.message : 'Could not read this file. Please use the sample template format.');
    } finally {
      setIsParsing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleImport = () => {
    if (parsedRecords.length === 0) return;
    const records = parsedRecords;
    resetPreview();
    onImport(records);
  };

  return (
    <section
      aria-label="Upload Employee Details (Excel / CSV)"
      style={{ background: '#F4F7FA', borderRadius: 12, padding: '16px 20px' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[15px] font-bold text-[#063626]">Upload Employee Details (Excel / CSV)</h3>
        <button
          type="button"
          onClick={() => void downloadEmployeeTemplate().catch(() => undefined)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#063626]/20 bg-white px-3.5 text-[12.5px] font-semibold text-[#063626] transition hover:bg-emerald-50"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Download Sample Excel (.xlsx / .csv)
        </button>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label="Drag and drop an Excel or CSV file, or click to browse"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          setIsDragActive(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragActive(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragActive(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragActive(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        style={{
          border: '1.5px dashed #0D9488',
          background: isDragActive ? '#F0FDF9' : '#FFFFFF',
          borderRadius: 10,
        }}
        className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-1.5 px-4 py-6 text-center transition hover:bg-emerald-50/60"
      >
        <UploadCloud className="h-7 w-7 text-[#0D9488]" />
        <p className="text-[13.5px] font-semibold text-slate-800">
          {isParsing ? 'Reading file…' : 'Drag & drop your Excel / CSV file here'}
        </p>
        <p className="text-[12px] text-slate-500">
          or <span className="font-bold text-[#0D9488] underline underline-offset-2">Browse file</span> — .xlsx, .xls, .csv
        </p>
        {fileName && (
          <p className="mt-1 max-w-full truncate text-[12px] font-medium text-slate-600" title={fileName}>
            {fileName}
          </p>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          aria-label="Choose Excel or CSV employee file"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>

      {errorMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-lg bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {parsedRecords.length > 0 && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[12.5px] font-bold text-[#065F46]">
              <CheckCircle2 className="h-4 w-4" />
              {parsedRecords.length} valid employee record{parsedRecords.length === 1 ? '' : 's'} ready to import
            </span>
            <button
              type="button"
              onClick={handleImport}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#063626] px-5 text-[13px] font-bold text-white shadow-sm transition hover:bg-[#09452C]"
            >
              Import All Employees
            </button>
          </div>

          {skippedCount > 0 && (
            <p className="mt-2 text-[12px] text-amber-700">
              {skippedCount} row{skippedCount === 1 ? '' : 's'} skipped (missing Employee Name).
            </p>
          )}

          <ul className="mt-3 space-y-1.5" aria-label="Import preview">
            {parsedRecords.slice(0, 5).map((record) => (
              <li
                key={record.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg bg-white px-3.5 py-2 text-[12.5px] text-slate-700"
              >
                <span className="font-bold text-[#063626]">{String(record.employeeId)}</span>
                <span className="font-semibold text-slate-900">{String(record.fullName)}</span>
                {record.department ? <span>{String(record.department)}</span> : null}
                {record.employmentStatus ? <span>{String(record.employmentStatus)}</span> : null}
              </li>
            ))}
            {parsedRecords.length > 5 && (
              <li className="px-1 text-[12px] font-medium text-slate-500">
                +{parsedRecords.length - 5} more employee{parsedRecords.length - 5 === 1 ? '' : 's'} ready to import
              </li>
            )}
          </ul>

          <button
            type="button"
            onClick={resetPreview}
            className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-slate-500 transition hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
            Clear selection
          </button>
        </div>
      )}
    </section>
  );
};

export default BulkEmployeeUpload;
