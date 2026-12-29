import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';

const DEFAULT_PAGE_SIZE = 40;

function formatPrintTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/**
 * Reusable print-preview modal matching the clean GUDANG70 report sheet format.
 *
 * Props:
 * - open: boolean
 * - onClose: () => void
 * - brandName: string (e.g. "GUDANG 70")
 * - title: string (e.g. "LAPORAN HARIAN")
 * - subtitleLine: string (e.g. "Periode: 30 Desember 2026 • Semua Tipe Proses")
 * - summaryItems: Array<{ label: string, value: string | number, valueClass?: string }>
 * - columns: Array<{
 *     key: string,
 *     label: string,
 *     align?: 'left' | 'center' | 'right',
 *     accent?: boolean, // blue accent label + bold blue text like NO LIST / KODE VENDOR
 *     bold?: boolean,
 *     className?: string,
 *     render?: (row, globalIndex) => React.ReactNode
 *   }>
 * - rows: Array<object>
 * - footerRow?: React.ReactNode (optional <tr> inside <tfoot>)
 * - emptyText?: string
 * - totalLabel?: string (e.g. "data", "peserta", "hari", "bulan")
 * - pageSize?: number
 */
export default function ReportPreviewModal({
  open,
  onClose,
  brandName = 'GUDANG 70',
  title = 'LAPORAN',
  subtitleLine = '',
  summaryItems = [],
  columns = [],
  rows = [],
  footerRow = null,
  emptyText = 'Tidak ada data pada filter ini.',
  totalLabel = 'data',
  pageSize = DEFAULT_PAGE_SIZE,
  extraSections = null,
}) {
  const printTimestamp = useMemo(() => formatPrintTimestamp(), [open]);

  const pages = useMemo(() => {
    if (!rows || rows.length === 0) return [[]];
    const chunks = [];
    for (let i = 0; i < rows.length; i += pageSize) {
      chunks.push(rows.slice(i, i + pageSize));
    }
    return chunks;
  }, [rows, pageSize]);

  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add('report-preview-open');
    return () => document.body.classList.remove('report-preview-open');
  }, [open]);

  if (!open) return null;

  const compactBrand = String(brandName || 'GUDANG 70').replace(/\s+/g, '').toUpperCase();
  const displayBrand = String(brandName || 'GUDANG 70').toUpperCase();
  const pageCount = pages.length;

  const alignClass = (align) => {
    if (align === 'right') return 'text-right';
    if (align === 'center') return 'text-center';
    return 'text-left';
  };

  return createPortal(
    <div
      id="report-preview-portal"
      className="fixed inset-0 z-50 bg-[#eef2f6] overflow-y-auto py-6 px-3 sm:px-6 print-modal-backdrop"
    >
      {/* Top Action Buttons */}
      <div className="max-w-4xl mx-auto flex items-center justify-center gap-3 mb-5 no-print">
        <button
          type="button"
          onClick={() => window.print()}
          className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm transition-colors"
        >
          Cetak / Simpan PDF
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-6 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-bold shadow-sm transition-colors"
        >
          Kembali
        </button>
      </div>

      {/* Printable Sheet Container */}
      <div id="printable-report-sheet" className="max-w-4xl mx-auto space-y-6">
        {pages.map((pageRows, pageIdx) => {
          const isLastPage = pageIdx === pageCount - 1;
          const summaryWithPages = [
            ...summaryItems,
            { label: 'Jumlah Halaman', value: pageCount },
          ];

          return (
            <div
              key={pageIdx}
              className="bg-white border border-slate-200/80 shadow-lg px-6 py-7 sm:px-10 sm:py-9 print-sheet-page"
              style={!isLastPage ? { pageBreakAfter: 'always' } : undefined}
            >
              {/* Header */}
              <header className="text-center space-y-1">
                <div className="text-2xl sm:text-3xl font-extrabold tracking-wide text-brand-700">
                  {compactBrand}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-slate-900">
                  {title}
                </h2>
                <div className="text-xs font-medium text-slate-500 pt-0.5">{displayBrand}</div>
                {subtitleLine && (
                  <div className="text-xs text-slate-500">{subtitleLine}</div>
                )}
                <div className="text-xs text-slate-400">Dicetak {printTimestamp}</div>
              </header>

              {/* Thick Divider */}
              <div className="border-b-2 border-slate-900 mt-4 mb-5" />

              {/* Summary Box */}
              <div className="rounded-xl border border-slate-200 px-5 py-3.5 mb-5 flex flex-wrap gap-x-10 gap-y-3">
                {summaryWithPages.map((item) => (
                  <div key={item.label}>
                    <div className="text-[11px] sm:text-xs font-medium text-slate-500">
                      {item.label}
                    </div>
                    <div
                      className={`text-base sm:text-lg font-extrabold tabular-nums mt-0.5 ${
                        item.valueClass || 'text-slate-900'
                      }`}
                    >
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional extra structured sections on first page (e.g. Neraca / P&L for Laporan Keuangan) */}
              {pageIdx === 0 && extraSections}

              {/* Data Table */}
              <div className="overflow-x-auto border border-slate-200">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {columns.map((col) => (
                        <th
                          key={col.key}
                          className={`py-2 px-3 text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap border-r last:border-r-0 border-slate-200 ${alignClass(
                            col.align
                          )} ${col.accent ? 'text-brand-700' : 'text-slate-800'}`}
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pageRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={columns.length}
                          className="py-12 px-4 text-center text-xs sm:text-sm text-slate-400"
                        >
                          {emptyText}
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((row, rowIdx) => {
                        const globalIdx = pageIdx * pageSize + rowIdx;
                        return (
                          <tr key={row.id || globalIdx} className="hover:bg-slate-50/50">
                            {columns.map((col) => (
                              <td
                                key={col.key}
                                className={`py-2 px-3 border-r last:border-r-0 border-slate-100 ${alignClass(
                                  col.align
                                )} ${col.accent ? 'font-bold text-brand-700' : 'text-slate-800'} ${
                                  col.bold ? 'font-bold' : ''
                                } ${col.className || ''}`}
                              >
                                {col.render ? col.render(row, globalIdx) : row[col.key] ?? '-'}
                              </td>
                            ))}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {isLastPage && pageRows.length > 0 && footerRow && (
                    <tfoot>{footerRow}</tfoot>
                  )}
                </table>
              </div>

              {/* Footer */}
              <footer className="text-center text-xs text-slate-400 border-t border-slate-200 pt-3 mt-5">
                Halaman {pageIdx + 1} dari {pageCount} · Total {rows.length} {totalLabel}
              </footer>
            </div>
          );
        })}
      </div>
    </div>,
    document.body
  );
}
