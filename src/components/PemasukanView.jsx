import React, { useMemo, useState } from 'react';
import { Search, RotateCcw, Edit3, Info, LayoutGrid, Table2, X, PlusCircle } from 'lucide-react';
import { COST_COMPONENTS, ROLES } from '../data/mockData';
import { formatRupiah, formatTanggalPendek, getTodayISO, sumCostComponents } from '../utils/formatters';

export default function PemasukanView({
  currentUser,
  vendors,
  peroranganList = [],
  participants,
  globalVendorId,
  onNavigate,
  onUpdateParticipantPayment,
}) {
  const [search, setSearch] = useState('');
  const [tipeFilter, setTipeFilter] = useState('ALL');
  const [bayarFilter, setBayarFilter] = useState('ALL');
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState('');
  const [show11Cols, setShow11Cols] = useState(false); // Ramah gaptek default: ringkas, bisa buka 11 komponen kapan saja!
  const [editingItem, setEditingItem] = useState(null);
  const [bayarMode, setBayarMode] = useState('cicil'); // 'cicil' | 'koreksi'
  const [bayarForm, setBayarForm] = useState({
    cicilanBaru: '',
    statusBayar: 'Lunas',
    jumlahBayar: 0,
    catatan: '',
  });

  const canModify = currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;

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

  const getExistingHistory = (p) => {
    if (Array.isArray(p.riwayatCicilan) && p.riwayatCicilan.length > 0) {
      return p.riwayatCicilan;
    }
    const existing = Number(p.jumlahBayar) || 0;
    if (existing > 0) {
      return [
        {
          id: `cicil-init-${p.id}`,
          tanggal: p.tanggalDaftar || getTodayISO(),
          nominal: existing,
          catatan: p.statusBayar === 'Lunas' ? 'Pelunasan awal' : 'Pembayaran / cicilan awal',
        },
      ];
    }
    return [];
  };

  const openEditBayar = (p) => {
    setEditingItem(p);
    const tarif = Number(p.tarif) || 0;
    const paid = Number(p.jumlahBayar) || 0;
    setBayarMode(paid >= tarif ? 'koreksi' : 'cicil');
    setBayarForm({
      cicilanBaru: '',
      statusBayar: p.statusBayar || 'Belum Bayar',
      jumlahBayar: paid,
      catatan: p.catatan || '',
    });
  };

  const handleSaveBayar = (e) => {
    e.preventDefault();
    if (!editingItem) return;
    const tarif = Number(editingItem.tarif) || 0;
    const existingPaid = Number(editingItem.jumlahBayar) || 0;

    if (bayarMode === 'cicil') {
      const tambah = Math.max(0, Number(bayarForm.cicilanBaru) || 0);
      if (tambah <= 0) return;
      const nextTotal = existingPaid + tambah;
      const nextStatus = nextTotal >= tarif && tarif > 0 ? 'Lunas' : nextTotal > 0 ? 'DP' : 'Belum Bayar';
      const prevHistory = getExistingHistory(editingItem);
      const nextHistory = [
        ...prevHistory,
        {
          id: `cicil-${Date.now()}`,
          tanggal: getTodayISO(),
          nominal: tambah,
          catatan: bayarForm.catatan.trim() || `Cicilan ke-${prevHistory.length + 1}`,
        },
      ];
      onUpdateParticipantPayment(editingItem.id, {
        statusBayar: nextStatus,
        jumlahBayar: nextTotal,
        riwayatCicilan: nextHistory,
        catatan: bayarForm.catatan,
      });
    } else {
      const manualTotal = Math.max(0, Number(bayarForm.jumlahBayar) || 0);
      const resolvedStatus =
        bayarForm.statusBayar === 'Lunas'
          ? 'Lunas'
          : bayarForm.statusBayar === 'Belum Bayar'
          ? 'Belum Bayar'
          : manualTotal >= tarif && tarif > 0
          ? 'Lunas'
          : 'DP';
      onUpdateParticipantPayment(editingItem.id, {
        statusBayar: resolvedStatus,
        jumlahBayar: manualTotal,
        catatan: bayarForm.catatan,
      });
    }
    setEditingItem(null);
  };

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
                          onClick={() => openEditBayar(p)}
                          title="Tambah cicilan / update status bayar"
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-brand-400 hover:bg-brand-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                        >
                          <PlusCircle className="w-3.5 h-3.5 text-brand-600" />
                          <span>{(Number(p.jumlahBayar) || 0) < (Number(p.tarif) || 0) ? 'Cicil' : 'Edit'}</span>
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
                  onClick={() => openEditBayar(p)}
                  className="w-full py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  {(Number(p.jumlahBayar) || 0) < (Number(p.tarif) || 0)
                    ? '+ Tambah Cicilan / Update Bayar'
                    : 'Ubah Status Pembayaran'}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Modal Cicilan / Update Pembayaran Peserta */}
      {editingItem && (() => {
        const tarif = Number(editingItem.tarif) || 0;
        const existingPaid = Number(editingItem.jumlahBayar) || 0;
        const sisaAwal = Math.max(0, tarif - existingPaid);
        const history = getExistingHistory(editingItem);
        const tambahNominal = Math.max(0, Number(bayarForm.cicilanBaru) || 0);
        const totalBaru = existingPaid + tambahNominal;
        const sisaBaru = Math.max(0, tarif - totalBaru);

        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Cicilan &amp; Pembayaran ({editingItem.nama})</h3>
                <p className="text-[11px] text-slate-500">{editingItem.jenisSim} · {editingItem.noReg}</p>
              </div>
              <button type="button" onClick={() => setEditingItem(null)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBayar} className="p-5 space-y-4">
              {/* Ringkasan Tagihan & Riwayat Cicilan */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <div className="text-slate-500">Total Tarif</div>
                    <div className="font-bold text-slate-900">{formatRupiah(tarif)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Sudah Masuk</div>
                    <div className="font-bold text-emerald-700">{formatRupiah(existingPaid)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Kurang Bayar</div>
                    <div className="font-bold text-red-600">{formatRupiah(sisaAwal)}</div>
                  </div>
                </div>

                {history.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 space-y-1">
                    <div className="text-[11px] font-bold text-slate-600">
                      Riwayat Cicilan ({history.length}x):
                    </div>
                    {history.map((h, idx) => (
                      <div key={h.id || idx} className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                        <span>
                          Cicilan #{idx + 1} · {formatTanggalPendek(h.tanggal)}
                        </span>
                        <span className="font-bold text-slate-800">{formatRupiah(h.nominal)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setBayarMode('cicil')}
                  className={`py-2 rounded-lg transition-colors ${
                    bayarMode === 'cicil' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  + Tambah Cicilan Baru
                </button>
                <button
                  type="button"
                  onClick={() => setBayarMode('koreksi')}
                  className={`py-2 rounded-lg transition-colors ${
                    bayarMode === 'koreksi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Koreksi Total Manual
                </button>
              </div>

              {bayarMode === 'cicil' ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-600">
                        Nominal Cicilan Sekarang (Rp)
                      </label>
                      {sisaAwal > 0 && (
                        <button
                          type="button"
                          onClick={() => setBayarForm((prev) => ({ ...prev, cicilanBaru: String(sisaAwal) }))}
                          className="text-[11px] font-bold text-brand-700 hover:underline"
                        >
                          Isi Sisa Lunas ({formatRupiah(sisaAwal)})
                        </button>
                      )}
                    </div>
                    <input
                      type="number"
                      min="1000"
                      step="1000"
                      value={bayarForm.cicilanBaru}
                      onChange={(e) => setBayarForm({ ...bayarForm, cicilanBaru: e.target.value })}
                      placeholder="Masukkan nominal yang dicicil sekarang, misal: 500000"
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums"
                      required
                    />
                  </div>

                  <div className="rounded-xl bg-brand-50/70 border border-brand-200 p-3 text-xs space-y-1 tabular-nums">
                    <div className="flex justify-between text-slate-600">
                      <span>Cicilan Awal / Sebelumnya:</span>
                      <span className="font-semibold">{formatRupiah(existingPaid)}</span>
                    </div>
                    <div className="flex justify-between text-brand-700">
                      <span>+ Cicilan Sekarang:</span>
                      <span className="font-bold">{formatRupiah(tambahNominal)}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-brand-200 font-bold text-slate-900">
                      <span>= Total Sudah Dibayar:</span>
                      <span className="text-emerald-700">{formatRupiah(totalBaru)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Sisa Kurang Bayar:</span>
                      <span className={sisaBaru > 0 ? 'text-red-600' : 'text-emerald-700'}>
                        {sisaBaru > 0 ? formatRupiah(sisaBaru) : 'Rp 0 (Otomatis Lunas)'}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Status Bayar</label>
                    <select
                      value={bayarForm.statusBayar}
                      onChange={(e) => {
                        const st = e.target.value;
                        setBayarForm((prev) => ({
                          ...prev,
                          statusBayar: st,
                          jumlahBayar: st === 'Lunas' ? tarif : st === 'Belum Bayar' ? 0 : prev.jumlahBayar,
                        }));
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
                    >
                      <option value="Belum Bayar">Belum Bayar</option>
                      <option value="DP">DP / Cicil</option>
                      <option value="Lunas">Lunas</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Total Jumlah Bayar (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={bayarForm.jumlahBayar}
                      onChange={(e) => setBayarForm({ ...bayarForm, jumlahBayar: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan (Opsional)</label>
                <input
                  type="text"
                  value={bayarForm.catatan}
                  onChange={(e) => setBayarForm({ ...bayarForm, catatan: e.target.value })}
                  placeholder="Misal: Cicilan ke-2 transfer"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                >
                  {bayarMode === 'cicil' ? '+ Simpan Cicilan' : 'Simpan Koreksi'}
                </button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}
    </div>
  );
}
