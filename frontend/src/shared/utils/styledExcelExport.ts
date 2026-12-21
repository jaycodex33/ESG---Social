import ExcelJS from 'exceljs';

export interface StyledExcelReportOptions {
  moduleName: string;
  sheetName?: string;
  headers: string[];
  rows: string[][];
  fileName: string;
  bannerTextColor?: string;
  dataRowHeight?: number;
  minColumnWidth?: number;
  maxColumnWidth?: number;
  rowImages?: Array<{
    rowIndex: number;
    columnIndex: number;
    base64: string;
    extension: 'png' | 'jpeg' | 'gif';
  }>;
}

const SAGE_FILL = 'FFD9EAD3';
const DARK_GREEN = 'FF063626';
const TITLE_COLOR = 'FF1E293B';
const CELL_BORDER = 'FFCBD5E1';

const thinBorder = (color: string): ExcelJS.Border => ({
  style: 'thin',
  color: { argb: color },
});

const centerAlignedHeader = (header: string): boolean =>
  /\bID\b/.test(header) ||
  header === 'Gender' ||
  header.includes('Date') ||
  header === 'Status' ||
  header.includes('Status');

export async function buildStyledExcelWorkbook(
  options: StyledExcelReportOptions
): Promise<ExcelJS.Buffer> {
  const { moduleName, headers, rows } = options;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet((options.sheetName || moduleName).slice(0, 31));
  const columnCount = Math.max(headers.length, 1);
  const columnLetter = (col: number): string => {
    let remaining = col;
    let letters = '';
    while (remaining > 0) {
      const remainder = (remaining - 1) % 26;
      letters = String.fromCharCode(65 + remainder) + letters;
      remaining = Math.floor((remaining - 1) / 26);
    }
    return letters;
  };
  const lastColumnLetter = columnLetter(columnCount);

  sheet.mergeCells(`A1:${lastColumnLetter}3`);
  const bannerCell = sheet.getCell('A1');
  const trimmedModuleName = moduleName.trim();
  const reportTitle = trimmedModuleName.endsWith('Report') ? trimmedModuleName : `${trimmedModuleName} Report`;
  bannerCell.value = `SUSTAIN 360 - ${reportTitle}`;
  bannerCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: options.bannerTextColor || DARK_GREEN } };
  bannerCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

  for (let row = 1; row <= 3; row += 1) {
    sheet.getRow(row).height = 24;
    for (let col = 1; col <= columnCount; col += 1) {
      const cell = sheet.getCell(row, col);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SAGE_FILL } };
      cell.border = {
        top: { style: 'medium', color: { argb: DARK_GREEN } },
        bottom: { style: 'medium', color: { argb: DARK_GREEN } },
        left: { style: 'medium', color: { argb: DARK_GREEN } },
        right: { style: 'medium', color: { argb: DARK_GREEN } },
      };
    }
  }

  const headerRow = sheet.getRow(4);
  headerRow.height = 24;
  headers.forEach((header, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = header;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: DARK_GREEN } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SAGE_FILL } };
    cell.alignment = {
      horizontal: centerAlignedHeader(header) ? 'center' : 'left',
      vertical: 'middle',
      wrapText: true,
    };
    cell.border = {
      top: thinBorder(DARK_GREEN),
      bottom: { style: 'medium', color: { argb: DARK_GREEN } },
      left: thinBorder(CELL_BORDER),
      right: thinBorder(CELL_BORDER),
    };
  });

  rows.forEach((rowValues, rowIndex) => {
    const excelRow = sheet.getRow(rowIndex + 5);
    excelRow.height = options.dataRowHeight ?? 24;
    headers.forEach((header, colIndex) => {
      const cell = excelRow.getCell(colIndex + 1);
      cell.value = rowValues[colIndex] ?? '';
      cell.font = { name: 'Calibri', size: 11, color: { argb: TITLE_COLOR } };
      cell.alignment = {
        horizontal: colIndex === 0 || centerAlignedHeader(header) ? 'center' : 'left',
        vertical: 'middle',
        wrapText: true,
      };
      cell.border = {
        top: thinBorder(CELL_BORDER),
        bottom: thinBorder(CELL_BORDER),
        left: thinBorder(CELL_BORDER),
        right: thinBorder(CELL_BORDER),
      };
    });
  });

  headers.forEach((header, colIndex) => {
    const longest = Math.max(
      header.length,
      ...rows.map((row) => String(row[colIndex] ?? '').length)
    );
    sheet.getColumn(colIndex + 1).width = Math.min(
      options.maxColumnWidth ?? 30,
      Math.max(options.minColumnWidth ?? 18, longest + 2)
    );
  });

  sheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: columnCount },
  };
  sheet.views = [{ state: 'frozen', ySplit: 4 }];

  (options.rowImages || []).forEach((img) => {
    try {
      const imageId = workbook.addImage({ base64: img.base64, extension: img.extension });
      sheet.addImage(imageId, {
        tl: { col: img.columnIndex + 0.07, row: img.rowIndex + 4.07 },
        ext: { width: 94, height: 72 },
      });
    } catch {
      // Skip unreadable attachments instead of failing the whole export.
    }
  });

  return workbook.xlsx.writeBuffer();
}

export async function downloadStyledExcelReport(
  options: StyledExcelReportOptions
): Promise<void> {
  const buffer = await buildStyledExcelWorkbook(options);
  const blob = new Blob([buffer as unknown as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = options.fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type Sustain360ExcelCell = string | number | null | undefined;
export type Sustain360ExcelColumn = string | { header: string };

const toReportDateStamp = (): string => {
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const toFileNamePrefix = (value: string): string =>
  value.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');

export interface Sustain360ExcelOptions {
  bannerTextColor?: string;
  dataRowHeight?: number;
  minColumnWidth?: number;
  maxColumnWidth?: number;
  attachmentColumnIndex?: number;
  attachments?: Array<string | null | undefined>;
}

/**
 * Shared SUSTAIN 360 Excel export used by every module banner.
 * File name: `SUSTAIN_360_${fileNamePrefix}_Report_${YYYY-MM-DD}.xlsx`.
 */
export async function exportToSustain360Excel(
  moduleTitle: string,
  fileNamePrefix: string,
  columns: Sustain360ExcelColumn[],
  rows: Array<Array<Sustain360ExcelCell>>,
  options: Sustain360ExcelOptions = {}
): Promise<void> {
  const headers = columns.map((col) => (typeof col === 'string' ? col : col.header));
  const data = rows.map((row) =>
    row.map((value) => (value === null || value === undefined ? '—' : String(value)))
  );
  const rowImages = (options.attachments || [])
    .map((item, rowIndex) => {
      if (!item || options.attachmentColumnIndex === undefined) return null;
      const match = String(item).match(/^data:image\/(png|jpeg|jpg|gif);base64,(.*)$/i);
      if (!match) return null;
      const extName = match[1].toLowerCase();
      return {
        rowIndex,
        columnIndex: options.attachmentColumnIndex,
        base64: match[2],
        extension: (extName === 'jpg' ? 'jpeg' : extName) as 'png' | 'jpeg' | 'gif',
      };
    })
    .filter((img): img is NonNullable<typeof img> => Boolean(img));
  const trimmedTitle = moduleTitle.trim();
  const reportTitle = trimmedTitle.endsWith('Report') ? trimmedTitle : `${trimmedTitle} Report`;
  await downloadStyledExcelReport({
    moduleName: moduleTitle,
    sheetName: reportTitle,
    headers,
    rows: data,
    fileName: `SUSTAIN_360_${toFileNamePrefix(fileNamePrefix)}_Report_${toReportDateStamp()}.xlsx`,
    bannerTextColor: options.bannerTextColor,
    dataRowHeight: options.dataRowHeight,
    minColumnWidth: options.minColumnWidth,
    maxColumnWidth: options.maxColumnWidth,
    rowImages,
  });
}
