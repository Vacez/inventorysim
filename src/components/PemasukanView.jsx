import React, { useMemo, useState } from 'react';
import { Search, RotateCcw, Info, LayoutGrid, Table2, ArrowRight } from 'lucide-react';
import { COST_COMPONENTS, ROLES } from '../data/mockData';
import { formatRupiah, formatTanggalPendek, sumCostComponents } from '../utils/formatters';

export default function PemasukanView({
  currentUser,
  vendors,
  peroranganList = [],
  participants,
  globalVendorId,
  onNavigate,
}) {
  const [search, setSearch] = useState('');
  const [tipeFilter, setTipeFilter] = useState('ALL');
  const [bayarFilter, setBayarFilter] = useState('ALL');
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState('');
  const [show11Cols, setShow11Cols] = useState(false); // Ramah gaptek default: ringkas, bisa buka 11 komponen kapan saja!

  const canModify =
    currentUser.role === ROLES.SUPER_ADMIN ||
    currentUser.role === ROLES.ADMIN_INPUT ||
    currentUser.role === ROLES.OPERATOR;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants
      .filter((p) => {
        if (globalVendorId !== 'ALL' && p.vendorId !== globalVendorId) return false;
        if (tipeFilter !== 'ALL' && p.tipeProses !== tipeFilter) return false;
        if (bayarFilter !== 'ALL' && p.statusBayar !== bayarFilter) return false;
        if (tglDari && p.tanggalDaftar < tglDari) return false;
        if (tglSampai && p.tanggalDaftar > tglSampai) return false;
        if (q) {
          const v = vendors.find((ven) => ven.id === p.vendorId);
          const org = peroranganList.find((o) => o.id === p.peroranganId);
          const hay = `${p.noReg} ${p.nama} ${p.jenisSim} ${v?.kode || ''} ${v?.nama || ''} ${org?.nama || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.tanggalDaftar < b.tanggalDaftar ? 1 : a.tanggalDaftar > b.tanggalDaftar ? -1 : 0));
  }, [participants, globalVendorId, tipeFilter, bayarFilter, tglDari, tglSampai, search, vendors, peroranganList]);

  const kpis = useMemo(() => {
    const totalTarif = filtered.reduce((s, p) => s + (Number(p.tarif) || 0), 0);
    const sudahMasuk = filtered.reduce((s, p) => s + (Number(p.jumlahBayar) || 0), 0);
    const totalBiaya = filtered.reduce((s, p) => s + sumCostComponents(p.costs), 0);
    const totalBersih = totalTarif - totalBiaya;
    return { totalTarif, sudahMasuk, totalBiaya, totalBersih };
  }, [filtered]);

  const badgeBayar = (status) => {
    if (status === 'Lunas') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'DP') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-red-50 text-red-700 border-red-200';
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="rounded-2xl bg-brand-50/70 border border-brand-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-brand-900">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-brand-600 shrink-0" />
          <span>
            <strong>Terbuku Otomatis:</strong> Setiap peserta SIM yang didaftarkan otomatis masuk ke catatan pemasukan
            dan rincian pemotongan 11 komponen biaya proses.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('peserta')}
          className="font-bold text-brand-700 hover:underline shrink-0 text-left"
        >
          Tambah lewat Data Peserta →
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total Tarif</div>
          <div className="text-xl font-extrabold text-slate-900 tabular-nums mt-1">{formatRupiah(kpis.totalTarif)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Seluruh hasil filter ({filtered.length} peserta)</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Sudah Masuk (Lunas + DP)</div>
          <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatRupiah(kpis.sudahMasuk)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Pembayaran tercatat per peserta</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total Biaya Proses</div>
          <div className="text-xl font-extrabold text-red-600 tabular-nums mt-1">{formatRupiah(kpis.totalBiaya)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Dibayar ke pihak ke-3 (11 komponen)</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total Bersih (Net)</div>
          <div className="text-xl font-extrabold text-brand-700 tabular-nums mt-1">{formatRupiah(kpis.totalBersih)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Total Tarif dikurangi Biaya Proses</div>
        </div>
      </div>

      {/* Filters & Mode Toggle */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama peserta, jenis SIM, atau kode vendor..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShow11Cols((v) => !v)}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                show11Cols
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {show11Cols ? <LayoutGrid className="w-3.5 h-3.5" /> : <Table2 className="w-3.5 h-3.5" />}
              <span>{show11Cols ? 'Tampilan Ringkas (Pemilik)' : 'Lihat Rincian 11 Komponen Biaya'}</span>
            </button>

            {(search || tipeFilter !== 'ALL' || bayarFilter !== 'ALL' || tglDari || tglSampai) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTipeFilter('ALL');
                  setBayarFilter('ALL');
                  setTglDari('');
                  setTglSampai('');
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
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
            value={bayarFilter}
            onChange={(e) => setBayarFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="ALL">Semua Status Bayar</option>
            <option value="Belum Bayar">Belum Bayar</option>
            <option value="DP">DP</option>
            <option value="Lunas">Lunas</option>
          </select>

          <input
            type="date"
            value={tglDari}
            onChange={(e) => setTglDari(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
          />
          <input
            type="date"
            value={tglSampai}
            onChange={(e) => setTglSampai(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <th className="py-3 px-3">Tanggal &amp; Tipe</th>
                <th className="py-3 px-3">Nama Peserta</th>
                <th className="py-3 px-3">SIM</th>
                <th className="py-3 px-3 text-right">Harga SIM</th>
                <th className="py-3 px-3 text-right">Jml Bayar</th>
                <th className="py-3 px-3">Status</th>
                {show11Cols &&
                  COST_COMPONENTS.map((c) => (
                    <th key={c.key} className="py-3 px-2.5 text-right whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                <th className="py-3 px-3 text-right">Biaya Proses</th>
                <th className="py-3 px-3 text-right">Bersih (Net)</th>
                {canModify && <th className="py-3 px-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => {
                const v = vendors.find((ven) => ven.id === p.vendorId);
                const org = peroranganList.find((o) => o.id === p.peroranganId);
                const totalBiaya = sumCostComponents(p.costs);
                const net = (Number(p.tarif) || 0) - totalBiaya;
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-700">{formatTanggalPendek(p.tanggalDaftar)}</div>
                      <div className="text-[11px] text-slate-400">{p.tipeProses}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{p.nama}</div>
                      <div className="text-[11px] text-slate-500">
                        Kode: {v?.kode || p.vendorId}
                        {org ? ` · Op: ${org.nama}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-700 whitespace-nowrap">{p.jenisSim}</td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums whitespace-nowrap">
                      {formatRupiah(p.tarif)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      <div>{formatRupiah(p.jumlahBayar)}</div>
                      {Number(p.tarif) - (Number(p.jumlahBayar) || 0) > 0 && (
                        <div className="text-[10px] font-semibold text-red-600">
                          Sisa: {formatRupiah(Number(p.tarif) - (Number(p.jumlahBayar) || 0))}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${badgeBayar(p.statusBayar)}`}>
                        {p.statusBayar === 'DP' ? 'Cicil / DP' : p.statusBayar}
                      </span>
                    </td>
                    {show11Cols &&
                      COST_COMPONENTS.map((c) => (
                        <td key={c.key} className="py-3 px-2.5 text-right text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {formatRupiah(p.costs?.[c.key] || 0)}
                        </td>
                      ))}
                    <td className="py-3 px-3 text-right text-red-600 font-semibold tabular-nums whitespace-nowrap">
                      {formatRupiah(totalBiaya)}
                    </td>
                    <td className="py-3 px-3 text-right text-brand-700 font-extrabold tabular-nums whitespace-nowrap">
                      {formatRupiah(net)}
                    </td>
                    {canModify && (
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onNavigate('piutang')}
                          title="Catat pembayaran di menu Piutang & Tagihan"
                          className="px-2.5 py-1 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-xs font-semibold text-brand-700 inline-flex items-center gap-1"
                        >
                          <span>{(Number(p.jumlahBayar) || 0) < (Number(p.tarif) || 0) ? 'Bayar' : 'Cek'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filtered.map((p) => {
          const v = vendors.find((ven) => ven.id === p.vendorId);
          const totalBiaya = sumCostComponents(p.costs);
          const net = (Number(p.tarif) || 0) - totalBiaya;
          return (
            <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] text-slate-400">
                    {formatTanggalPendek(p.tanggalDaftar)} · {p.tipeProses} · {v?.kode || p.vendorId}
                  </div>
                  <div className="text-sm font-bold text-slate-900">{p.nama}</div>
                  <div className="text-xs text-slate-500">{p.jenisSim}</div>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badgeBayar(p.statusBayar)}`}>
                  {p.statusBayar}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs tabular-nums">
                <div>
                  <div className="text-slate-400">Harga SIM</div>
                  <div className="font-bold text-slate-900">{formatRupiah(p.tarif)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Biaya Proses</div>
                  <div className="font-bold text-red-600">{formatRupiah(totalBiaya)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Bersih (Net)</div>
                  <div className="font-bold text-brand-700">{formatRupiah(net)}</div>
                </div>
              </div>
              {canModify && (
                <button
                  type="button"
                  onClick={() => onNavigate('piutang')}
                  className="w-full py-2 rounded-xl border border-brand-200 bg-brand-50 text-xs font-bold text-brand-700 flex items-center justify-center gap-1.5"
                >
                  <span>Kelola Bayar di Piutang &amp; Tagihan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
