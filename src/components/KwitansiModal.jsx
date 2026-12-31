import React from 'react';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { computePeroranganSummary, formatRupiah, formatTanggal } from '../utils/formatters';

export default function KwitansiModal({
  payment,
  vendor,
  peroranganList = [],
  participants = [],
  payments = [],
  vendorSummary,
  systemSettings,
  onClose,
}) {
  if (!payment) return null;

  const operator = payment.peroranganId
    ? peroranganList.find((o) => o.id === payment.peroranganId)
    : null;
  const operatorSummary = operator
    ? computePeroranganSummary(operator.id, participants, payments)
    : null;

  const statusTagihanText =
    vendorSummary.kurangBayar > 0
      ? `Sisa Kurang Bayar: ${formatRupiah(vendorSummary.kurangBayar)}`
      : vendorSummary.lebihBayar > 0
      ? `Saldo Titipan / Lebih Bayar: ${formatRupiah(vendorSummary.lebihBayar)}`
      : 'Lunas (Tidak Ada Tunggakan)';

  const statusOperatorText = operatorSummary
    ? operatorSummary.kurangBayar > 0
      ? `Sisa Kurang Bayar: ${formatRupiah(operatorSummary.kurangBayar)}`
      : operatorSummary.lebihBayar > 0
      ? `Saldo Titipan: ${formatRupiah(operatorSummary.lebihBayar)}`
      : 'Lunas'
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50 no-print">
          <h3 className="text-sm font-bold text-slate-900">Pratinjau Kwitansi Setoran</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div id="printable-kwitansi" className="p-6 space-y-5 bg-white">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div>
              <div className="text-lg font-extrabold text-slate-900">
                {systemSettings?.namaPerusahaan || 'GUDANG 70'}
              </div>
              <div className="text-xs text-slate-500">{systemSettings?.alamatPerusahaan}</div>
              <div className="text-xs text-slate-500">Telp/WA: {systemSettings?.teleponPerusahaan}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-xs font-bold text-brand-700">{payment.noPembayaran}</div>
              <div className="text-xs text-slate-500">{formatTanggal(payment.tanggal)}</div>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Diterima Dari (Vendor)</span>
              <span className="font-bold text-slate-900 text-right">
                {vendor ? `${vendor.kode} — ${vendor.nama}` : payment.vendorId}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Subvendor</span>
              <span className="font-bold text-brand-700 text-right">
                {operator ? `${operator.nama}${operator.telepon && operator.telepon !== '-' ? ` (${operator.telepon})` : ''}` : 'Umum / Langsung Vendor'}
              </span>
            </div>
            {vendor?.pic && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Penanggung Jawab (PIC Vendor)</span>
                <span className="font-medium text-slate-800 text-right">{vendor.pic}</span>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Jenis Pembayaran</span>
              <span className="font-semibold text-slate-800 text-right">{payment.jenis}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Metode Setoran</span>
              <span className="font-semibold text-slate-800 text-right">{payment.metode}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Keterangan</span>
              <span className="font-medium text-slate-800 text-right">{payment.keterangan || '-'}</span>
            </div>
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-emerald-700">Jumlah Uang Diterima</div>
              <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {formatRupiah(payment.nominal)}
              </div>
            </div>
            <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-600 space-y-1.5">
            {operator && statusOperatorText && (
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
                <span>Posisi Tagihan Subvendor ({operator.nama}):</span>
                <strong className="text-slate-900 tabular-nums">{statusOperatorText}</strong>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span>Posisi Rekening Vendor ({vendor?.kode || payment.vendorId}):</span>
              <strong className="text-slate-900 tabular-nums">{statusTagihanText}</strong>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Dicatat oleh: {payment.dicatatOleh || 'Admin'}</span>
            <span>Sah secara sistem</span>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5 no-print">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700">
            Tutup
          </button>
          <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5">
            <Printer className="w-4 h-4" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
