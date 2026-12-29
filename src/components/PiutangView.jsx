import React, { useMemo, useState } from 'react';
import { Eye, FileText } from 'lucide-react';
import { ROLES } from '../data/mockData';
import { computeVendorSummary, formatRupiah } from '../utils/formatters';

export default function PiutangView({
  currentUser,
  vendors,
  participants,
  payments,
  globalVendorId,
  onOpenVendorDetail,
  onOpenQuickPay,
  onGoToTagihan,
}) {
  const [tipeFilter, setTipeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const canModify = currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;

  const filteredParticipants = useMemo(() => {
    if (tipeFilter === 'ALL') return participants;
    return participants.filter((p) => p.tipeProses === tipeFilter);
  }, [participants, tipeFilter]);

  const rows = useMemo(() => {
    return vendors
      .filter((v) => globalVendorId === 'ALL' || v.id === globalVendorId)
      .map((v) => ({
        vendor: v,
        ...computeVendorSummary(v.id, filteredParticipants, payments),
      }))
      .filter((row) => statusFilter === 'ALL' || row.statusPiutang === statusFilter);
  }, [vendors, globalVendorId, filteredParticipants, payments, statusFilter]);

  const totals = useMemo(() => {
    return {
      tagihan: rows.reduce((s, r) => s + r.totalTagihan, 0),
      dibayar: rows.reduce((s, r) => s + r.totalSetoran, 0),
      kurang: rows.reduce((s, r) => s + r.kurangBayar, 0),
      lebih: rows.reduce((s, r) => s + r.lebihBayar, 0),
    };
  }, [rows]);

  const badgeStatus = (st) => {
    if (st === 'Lunas') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (st === 'Titipan') return 'bg-sky-50 text-sky-700 border-sky-200';
    if (st === 'Sebagian') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-red-50 text-red-700 border-red-200';
  };

  return (
    <div className="space-y-4">
      {/* 3 KPI Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">Total Tagihan</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {formatRupiah(totals.tagihan)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Total biaya seluruh peserta sesuai filter</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">Sudah Dibayar</div>
          <div className="text-2xl font-extrabold text-emerald-600 tabular-nums mt-1">
            {formatRupiah(totals.dibayar)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Total setoran DP, cicilan &amp; pelunasan</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">Sisa Piutang (Belum Lunas)</div>
          <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-1">
            {formatRupiah(totals.kurang)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {totals.lebih > 0
              ? `Catatan: Ada saldo titipan vendor ${formatRupiah(totals.lebih)}`
              : 'Jumlah yang masih harus ditagih ke vendor'}
          </div>
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={tipeFilter}
            onChange={(e) => setTipeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="ALL">Semua Tipe Proses</option>
            <option value="Kolektif">Kolektif</option>
            <option value="Harian">Harian</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="ALL">Semua Status</option>
            <option value="Belum Bayar">Belum Bayar</option>
            <option value="Sebagian">Sebagian</option>
            <option value="Lunas">Lunas</option>
            <option value="Titipan">Titipan / Lebih Bayar</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGoToTagihan}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Laporan Tagihan &amp; H-1</span>
          </button>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <th className="py-3.5 px-4">Kode / Vendor</th>
              <th className="py-3.5 px-4 text-right">Total Tagihan</th>
              <th className="py-3.5 px-4 text-right">Sudah Dibayar</th>
              <th className="py-3.5 px-4 text-right">Sisa / Titipan</th>
              <th className="py-3.5 px-4 w-44">Progres</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.vendor.id} className="hover:bg-slate-50/70">
                <td className="py-3.5 px-4">
                  <div className="font-bold text-slate-900">
                    {r.vendor.kode} — {r.vendor.nama}
                  </div>
                  <div className="text-xs text-slate-500">
                    {r.totalPeserta} peserta · PIC: {r.vendor.pic}
                  </div>
                </td>
                <td className="py-3.5 px-4 text-right font-semibold tabular-nums">
                  {formatRupiah(r.totalTagihan)}
                </td>
                <td className="py-3.5 px-4 text-right font-bold text-emerald-700 tabular-nums">
                  {formatRupiah(r.totalSetoran)}
                </td>
                <td className="py-3.5 px-4 text-right font-bold tabular-nums">
                  {r.kurangBayar > 0 ? (
                    <span className="text-red-600">{formatRupiah(r.kurangBayar)}</span>
                  ) : r.lebihBayar > 0 ? (
                    <span className="text-sky-700">Titipan {formatRupiah(r.lebihBayar)}</span>
                  ) : (
                    <span className="text-emerald-700">Rp 0</span>
                  )}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          r.kurangBayar === 0 ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${r.progressPct}%` }}
                      />
                    </div>
                    <span className="text-xs font-bold text-slate-600 tabular-nums w-9 text-right">
                      {r.progressPct}%
                    </span>
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${badgeStatus(r.statusPiutang)}`}>
                    {r.statusPiutang === 'Titipan' ? 'Titipan / Lebih' : r.statusPiutang}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenVendorDetail(r.vendor.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> Detail
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 border-t border-slate-200 font-bold text-sm">
              <td className="py-3.5 px-4">Total</td>
              <td className="py-3.5 px-4 text-right tabular-nums">{formatRupiah(totals.tagihan)}</td>
              <td className="py-3.5 px-4 text-right text-emerald-700 tabular-nums">{formatRupiah(totals.dibayar)}</td>
              <td className="py-3.5 px-4 text-right text-red-600 tabular-nums">{formatRupiah(totals.kurang)}</td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {rows.map((r) => (
          <div key={r.vendor.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {r.vendor.kode} — {r.vendor.nama}
                </div>
                <div className="text-xs text-slate-500">{r.totalPeserta} peserta</div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badgeStatus(r.statusPiutang)}`}>
                {r.statusPiutang}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div>
                <div className="text-slate-400">Tagihan</div>
                <div className="font-bold">{formatRupiah(r.totalTagihan)}</div>
              </div>
              <div>
                <div className="text-slate-400">Dibayar</div>
                <div className="font-bold text-emerald-700">{formatRupiah(r.totalSetoran)}</div>
              </div>
              <div>
                <div className="text-slate-400">{r.lebihBayar > 0 ? 'Titipan' : 'Sisa'}</div>
                <div className={`font-bold ${r.kurangBayar > 0 ? 'text-red-600' : 'text-sky-700'}`}>
                  {formatRupiah(r.lebihBayar > 0 ? r.lebihBayar : r.kurangBayar)}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onOpenVendorDetail(r.vendor.id)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Detail Vendor
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
