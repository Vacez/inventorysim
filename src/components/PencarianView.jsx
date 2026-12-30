import React, { useMemo, useState } from 'react';
import { Search, Users, Store, CreditCard, BellRing, ArrowUpRight } from 'lucide-react';
import { SIM_STATUS_OPTIONS } from '../data/mockData';
import { formatRupiah, formatTanggalPendek } from '../utils/formatters';

export default function PencarianView({
  vendors,
  peroranganList = [],
  participants,
  payments,
  expenses,
  invoices,
  globalVendorId,
  onNavigate,
  onOpenVendorDetail,
}) {
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    const tokens = q.split(/\s+/).filter(Boolean);
    const matches = (hay) => tokens.length === 0 || tokens.every((t) => hay.includes(t));

    const pList = participants
      .filter((p) => globalVendorId === 'ALL' || p.vendorId === globalVendorId)
      .filter((p) => {
        const v = vendors.find((ven) => ven.id === p.vendorId);
        const org = peroranganList.find((o) => o.id === p.peroranganId);
        const hay = `${p.noReg} ${p.noList || ''} ${p.nama} ${p.tanggalLahir || ''} ${p.telepon} ${p.jenisSim} ${
          p.tipeProses
        } ${p.vendorId} ${v?.nama || ''} ${org?.nama || ''}`.toLowerCase();
        return matches(hay);
      });

    const vList = vendors
      .filter((v) => globalVendorId === 'ALL' || v.id === globalVendorId)
      .filter((v) => {
        const hay = `${v.kode} ${v.nama} ${v.pic} ${v.telepon} ${v.kota} ${v.tipeLayanan || ''}`.toLowerCase();
        return matches(hay);
      });

    const payList = payments
      .filter((p) => globalVendorId === 'ALL' || p.vendorId === globalVendorId)
      .filter((p) => {
        const org = peroranganList.find((o) => o.id === p.peroranganId);
        const hay = `${p.noPembayaran} ${p.vendorId} ${org?.nama || ''} ${p.jenis} ${p.metode} ${p.keterangan}`.toLowerCase();
        return matches(hay);
      });

    const invList = invoices
      .filter((i) => globalVendorId === 'ALL' || i.vendorId === globalVendorId)
      .filter((i) => {
        const org = peroranganList.find((o) => o.id === i.peroranganId);
        const hay = `${i.kodeTagihan} ${i.judul} ${i.vendorId} ${org?.nama || ''}`.toLowerCase();
        return matches(hay);
      });

    return { pList, vList, payList, invList };
  }, [q, participants, vendors, peroranganList, payments, invoices, globalVendorId]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
        <label className="block text-sm font-bold text-slate-900 mb-2">
          Pencarian Global (Peserta, Vendor, Pembayaran, Tagihan)
        </label>
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik nama peserta, no. registrasi (SIM-...), no. pembayaran (PAY-...), kode vendor..."
            className="w-full rounded-xl border border-slate-200 pl-12 pr-4 py-3 text-sm focus:border-brand-600 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Peserta Results */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-brand-600" /> Peserta SIM ({results.pList.length})
            </h3>
            <button type="button" onClick={() => onNavigate('peserta')} className="text-xs font-semibold text-brand-600 hover:underline">
              Buka Modul
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
            {results.pList.slice(0, 12).map((p) => {
              const st = SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim)?.label || p.statusSim;
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{p.nama} ({p.jenisSim})</div>
                    <div className="text-slate-400">{p.noReg} · Vendor {p.vendorId} · {st}</div>
                  </div>
                  <div className="font-bold tabular-nums">{formatRupiah(p.tarif)}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pembayaran Results */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" /> Pembayaran Vendor ({results.payList.length})
            </h3>
            <button type="button" onClick={() => onNavigate('riwayat_pembayaran')} className="text-xs font-semibold text-brand-600 hover:underline">
              Buka Modul
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto text-xs">
            {results.payList.slice(0, 12).map((p) => {
              const org = peroranganList.find((o) => o.id === p.peroranganId);
              return (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">
                    {p.noPembayaran} · {p.vendorId}
                    {org ? ` · ${org.nama}` : ''}
                  </div>
                  <div className="text-slate-400">{formatTanggalPendek(p.tanggal)} · {p.jenis} ({p.metode})</div>
                </div>
                <div className="font-bold text-emerald-700 tabular-nums">{formatRupiah(p.nominal)}</div>
              </div>
              );
            })}
          </div>
        </div>

        {/* Vendor Results */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
            <Store className="w-4 h-4 text-amber-600" /> Vendor / Agen ({results.vList.length})
          </h3>
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto text-xs">
            {results.vList.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onOpenVendorDetail(v.id)}
                className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 px-1 rounded"
              >
                <div>
                  <div className="font-bold text-slate-900">{v.kode} — {v.nama}</div>
                  <div className="text-slate-400">PIC: {v.pic} · {v.telepon}</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-brand-600" />
              </button>
            ))}
          </div>
        </div>

        {/* Tagihan Results */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BellRing className="w-4 h-4 text-red-600" /> Tagihan &amp; Jadwal Jatuh Tempo ({results.invList.length})
            </h3>
            <button type="button" onClick={() => onNavigate('laporan_tagihan')} className="text-xs font-semibold text-brand-600 hover:underline">
              Buka Modul
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto text-xs">
            {results.invList.map((inv) => {
              const org = peroranganList.find((o) => o.id === inv.peroranganId);
              return (
              <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">
                    {inv.kodeTagihan} · {inv.vendorId}
                    {org ? ` · ${org.nama}` : ''}
                  </div>
                  <div className="text-slate-500">{inv.judul} (Jatuh tempo {formatTanggalPendek(inv.dueDate)})</div>
                </div>
                <div className="font-bold tabular-nums">{formatRupiah(inv.nominalTagihan)}</div>
              </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
