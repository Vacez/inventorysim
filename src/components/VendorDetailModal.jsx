import React from 'react';
import { X, Users, CreditCard, BellRing, UserCheck } from 'lucide-react';
import { SIM_STATUS_OPTIONS } from '../data/mockData';
import {
  computePeroranganSummary,
  computeVendorSummary,
  formatRupiah,
  formatTanggalPendek,
  getDueBadgeMeta,
} from '../utils/formatters';

export default function VendorDetailModal({
  vendorId,
  vendors,
  peroranganList = [],
  participants,
  payments,
  invoices,
  onClose,
  onOpenQuickPay,
}) {
  if (!vendorId) return null;
  const vendor = vendors.find((v) => v.id === vendorId);
  if (!vendor) return null;

  const summary = computeVendorSummary(vendorId, participants, payments);
  const vOperators = peroranganList.filter((o) => o.vendorId === vendorId);
  const vParticipants = participants.filter((p) => p.vendorId === vendorId);
  const vPayments = payments.filter((p) => p.vendorId === vendorId);
  const vInvoices = invoices.filter((i) => i.vendorId === vendorId && i.status !== 'lunas');

  const getOperatorName = (orgId) => {
    if (!orgId) return 'Umum / Langsung Vendor';
    return peroranganList.find((o) => o.id === orgId)?.nama || 'Subvendor';
  };

  const operatorSummaries = vOperators.map((op) => ({
    op,
    ...computePeroranganSummary(op.id, vParticipants, vPayments),
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Detail Vendor: {vendor.kode} — {vendor.nama}
            </h3>
            <p className="text-xs text-slate-500">
              PIC: {vendor.pic} · WA: {vendor.telepon} · {vendor.kota} · {vOperators.length} Subvendor
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Total Peserta</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">{summary.totalPeserta}</div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Total Tagihan</div>
              <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                {formatRupiah(summary.totalTagihan)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">Sudah Setor</div>
              <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                {formatRupiah(summary.totalSetoran)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="text-[11px] text-slate-500">
                {summary.lebihBayar > 0 ? 'Titipan Lebih Bayar' : 'Kurang Bayar'}
              </div>
              <div
                className={`text-lg font-extrabold tabular-nums ${
                  summary.kurangBayar > 0 ? 'text-red-600' : summary.lebihBayar > 0 ? 'text-sky-700' : 'text-emerald-700'
                }`}
              >
                {formatRupiah(summary.lebihBayar > 0 ? summary.lebihBayar : summary.kurangBayar)}
              </div>
            </div>
          </div>

          {/* Rincian Piutang per Subvendor */}
          {operatorSummaries.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-brand-600" /> Rincian Piutang per Subvendor ({operatorSummaries.length})
              </h4>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                      <th className="py-2.5 px-3">Nama Subvendor</th>
                      <th className="py-2.5 px-3 text-right">Peserta</th>
                      <th className="py-2.5 px-3 text-right">Tagihan</th>
                      <th className="py-2.5 px-3 text-right">Sudah Setor</th>
                      <th className="py-2.5 px-3 text-right">Sisa / Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {operatorSummaries.map((row) => (
                      <tr key={row.op.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{row.op.nama}</div>
                          <div className="text-[11px] text-slate-400">{row.op.telepon || '-'}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{row.totalPeserta}</td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{formatRupiah(row.totalTagihan)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700 tabular-nums">
                          {formatRupiah(row.totalSetoran)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                          {row.kurangBayar > 0 ? (
                            <span className="text-red-600">{formatRupiah(row.kurangBayar)}</span>
                          ) : row.lebihBayar > 0 ? (
                            <span className="text-sky-700">Titipan {formatRupiah(row.lebihBayar)}</span>
                          ) : (
                            <span className="text-emerald-700">Lunas</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {vInvoices.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2">
              <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                <BellRing className="w-4 h-4" /> Jadwal Tagihan Belum Lunas ({vInvoices.length})
              </div>
              {vInvoices.map((inv) => {
                const meta = getDueBadgeMeta(inv.dueDate, inv.status);
                return (
                  <div key={inv.id} className="flex items-center justify-between text-xs bg-white rounded-lg p-2.5 border border-amber-200/70">
                    <div>
                      <span className="font-bold text-slate-900">{inv.judul}</span>
                      {inv.peroranganId && (
                        <span className="ml-2 text-brand-700 font-semibold">· {getOperatorName(inv.peroranganId)}</span>
                      )}
                      <span className="ml-2 text-amber-700 font-semibold">({meta.shortLabel})</span>
                    </div>
                    <span className="font-bold text-slate-900 tabular-nums">{formatRupiah(inv.nominalTagihan)}</span>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> Daftar Peserta ({vParticipants.length})
            </h4>
            <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
              {vParticipants.map((p) => {
                const st = SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim)?.label || p.statusSim;
                return (
                  <div key={p.id} className="p-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900">{p.nama}</span> ({p.jenisSim})
                      <div className="text-slate-400">
                        {p.noReg} · Subvendor: <strong className="text-slate-600">{getOperatorName(p.peroranganId)}</strong> · {st}
                      </div>
                    </div>
                    <span className="font-bold tabular-nums">{formatRupiah(p.tarif)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5" /> Riwayat Setoran ({vPayments.length})
            </h4>
            <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
              {vPayments.map((pay) => (
                <div key={pay.id} className="p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{pay.noPembayaran}</span> · {pay.jenis}
                    <div className="text-slate-400">
                      Subvendor: <strong className="text-slate-600">{getOperatorName(pay.peroranganId)}</strong> ·{' '}
                      {formatTanggalPendek(pay.tanggal)} · {pay.metode}
                    </div>
                  </div>
                  <span className="font-bold text-emerald-700 tabular-nums">{formatRupiah(pay.nominal)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
            Tutup
          </button>
          {summary.kurangBayar > 0 && onOpenQuickPay && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenQuickPay({ vendorId: vendor.id, nominal: '', jenis: 'Cicilan' });
              }}
              className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
            >
              + Tambah Cicilan / Setoran
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
