import React, { useMemo, useState } from 'react';
import { Plus, Search, RotateCcw, Edit3, Trash2, ArrowRight, X, UserCheck } from 'lucide-react';
import { EXPENSE_CATEGORIES, ROLES } from '../data/mockData';
import { formatRupiah, formatTanggalPendek, getTodayISO } from '../utils/formatters';

export default function PengeluaranView({
  currentUser,
  vendors,
  expenses,
  attendanceList = [],
  globalVendorId,
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onGoToRekap,
  onGoToAbsensi,
}) {
  const [search, setSearch] = useState('');
  const [kategoriFilter, setKategoriFilter] = useState('ALL');
  const [tipeFilter, setTipeFilter] = useState('ALL');
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(getTodayISO());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const canModify =
    currentUser.role === ROLES.SUPER_ADMIN ||
    currentUser.role === ROLES.ADMIN_INPUT ||
    currentUser.role === ROLES.OPERATOR;
  const canDelete = currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;

  const [form, setForm] = useState({
    tanggal: getTodayISO(),
    vendorId: globalVendorId !== 'ALL' ? globalVendorId : 'UMUM',
    tipeProses: 'Kolektif',
    kategori: EXPENSE_CATEGORIES[0],
    deskripsi: '',
    nominal: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses
      .filter((e) => {
        if (globalVendorId !== 'ALL' && e.vendorId !== globalVendorId) return false;
        if (kategoriFilter !== 'ALL' && e.kategori !== kategoriFilter) return false;
        if (tipeFilter !== 'ALL' && e.tipeProses !== tipeFilter) return false;
        if (tglDari && e.tanggal < tglDari) return false;
        if (tglSampai && e.tanggal > tglSampai) return false;
        if (q && !`${e.kategori} ${e.deskripsi}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : 0));
  }, [expenses, globalVendorId, kategoriFilter, tipeFilter, tglDari, tglSampai, search]);

  const presentEmployees = useMemo(() => {
    return attendanceList
      .filter((a) => !attendanceDate || a.tanggal === attendanceDate)
      .sort((a, b) => a.jamMasuk.localeCompare(b.jamMasuk));
  }, [attendanceList, attendanceDate]);

  const totalPengeluaran = useMemo(
    () => filtered.reduce((s, e) => s + (Number(e.nominal) || 0), 0),
    [filtered]
  );

  const openAdd = () => {
    setEditingId(null);
    setForm({
      tanggal: getTodayISO(),
      vendorId: globalVendorId !== 'ALL' ? globalVendorId : 'UMUM',
      tipeProses: 'Kolektif',
      kategori: EXPENSE_CATEGORIES[0],
      deskripsi: '',
      nominal: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      tanggal: item.tanggal,
      vendorId: item.vendorId || 'UMUM',
      tipeProses: item.tipeProses || 'Kolektif',
      kategori: item.kategori,
      deskripsi: item.deskripsi,
      nominal: String(item.nominal),
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numeric = Number(form.nominal);
    if (!numeric || !form.deskripsi.trim()) return;
    const payload = { ...form, nominal: numeric, deskripsi: form.deskripsi.trim() };
    if (editingId) {
      onUpdateExpense(editingId, payload);
    } else {
      onAddExpense(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* 3 KPI Cards */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Total Pengeluaran (Filter Aktif)
          </div>
          <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-1">
            {formatRupiah(totalPengeluaran)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Beban operasional di luar biaya proses</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">Jumlah Catatan</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{filtered.length}</div>
          <div className="text-xs text-slate-500 mt-1">Transaksi pengeluaran tercatat</div>
        </div>
        <button
          type="button"
          onClick={onGoToRekap}
          className="rounded-2xl bg-white border border-slate-200 hover:border-brand-500 p-5 text-left flex flex-col justify-center"
        >
          <span className="text-sm font-bold text-brand-700 flex items-center gap-1.5">
            <span>Lihat rekap per kategori</span>
            <ArrowRight className="w-4 h-4" />
          </span>
          <span className="text-xs text-slate-500 mt-1">Buka Laporan Rincian Pengeluaran</span>
        </button>
      </div>

      {/* Filters & Add Button */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari keterangan pengeluaran..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            {(search || kategoriFilter !== 'ALL' || tipeFilter !== 'ALL' || tglDari || tglSampai) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setKategoriFilter('ALL');
                  setTipeFilter('ALL');
                  setTglDari('');
                  setTglSampai('');
                }}
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}
            {canModify && (
              <button
                type="button"
                onClick={openAdd}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Pengeluaran</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          <select
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="ALL">Semua Kategori</option>
            {EXPENSE_CATEGORIES.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <select
            value={tipeFilter}
            onChange={(e) => setTipeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="ALL">Semua Tipe Proses</option>
            <option value="Kolektif">Kolektif</option>
            <option value="Harian">Harian</option>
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

      {/* Table / Mobile Cards */}
      <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              <th className="py-3.5 px-4">Tanggal</th>
              <th className="py-3.5 px-4">Kategori</th>
              <th className="py-3.5 px-4">Tipe &amp; Vendor</th>
              <th className="py-3.5 px-4">Keterangan</th>
              <th className="py-3.5 px-4 text-right">Nominal</th>
              {(canModify || canDelete) && <th className="py-3.5 px-4 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-slate-500">
                  Belum ada catatan pengeluaran.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const v = vendors.find((ven) => ven.id === item.vendorId);
                return (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 whitespace-nowrap">{formatTanggalPendek(item.tanggal)}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 text-xs font-bold">
                        {item.kategori}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {item.tipeProses} · {v ? `${v.kode} (${v.nama})` : 'Operasional Umum'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{item.deskripsi}</td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-red-600 tabular-nums whitespace-nowrap">
                      {formatRupiah(item.nominal)}
                    </td>
                    {(canModify || canDelete) && (
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canModify && (
                            <button
                              type="button"
                              onClick={() => openEdit(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Hapus pengeluaran "${item.deskripsi}"?`)) {
                                  onDeleteExpense(item.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filtered.map((item) => (
          <div key={item.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-400">
                  {formatTanggalPendek(item.tanggal)} · {item.tipeProses}
                </div>
                <div className="text-sm font-bold text-slate-900">{item.kategori}</div>
              </div>
              <div className="text-base font-extrabold text-red-600 tabular-nums">{formatRupiah(item.nominal)}</div>
            </div>
            <p className="text-xs text-slate-600">{item.deskripsi}</p>
          </div>
        ))}
      </div>

      {/* Tabel Karyawan yang Hadir (Terhubung dengan Absensi untuk Makan & Gaji Karyawan) */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>Tabel Pegawai yang Hadir ({presentEmployees.length} orang)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Acuan penghitungan pengeluaran <strong>Makan &amp; Gaji Karyawan</strong> berdasarkan absensi masuk.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
            />
            {onGoToAbsensi && (
              <button
                type="button"
                onClick={onGoToAbsensi}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-brand-700"
              >
                Buka Modul Absensi →
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-2.5 px-3">Nama Pegawai</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Jam Masuk</th>
                <th className="py-2.5 px-3">Jam Pulang</th>
                <th className="py-2.5 px-3">Status Hadir</th>
                <th className="py-2.5 px-3 text-right">Potongan Poin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {presentEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Belum ada pegawai yang absen pada tanggal {formatTanggalPendek(attendanceDate)}.
                  </td>
                </tr>
              ) : (
                presentEmployees.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{a.nama}</td>
                      <td className="py-2.5 px-3 text-xs text-slate-600">Pegawai</td>
                      <td className="py-2.5 px-3 tabular-nums font-semibold">{a.jamMasuk} WIB</td>
                      <td className="py-2.5 px-3 tabular-nums">
                        {a.jamPulang ? (
                          <span className="font-semibold text-slate-800">{a.jamPulang} WIB</span>
                        ) : (
                          <span className="text-slate-400">Belum Pulang</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                            a.status === 'terlambat'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {a.status === 'terlambat' ? 'Terlambat' : 'Tepat Waktu'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums text-red-600">
                        {a.potonganPoin > 0 ? `-${a.potonganPoin}` : '0'}
                      </td>
                    </tr>
              ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Add / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId ? 'Edit Pengeluaran' : 'Tambah Pengeluaran'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tipe Proses</label>
                  <select
                    value={form.tipeProses}
                    onChange={(e) => setForm({ ...form, tipeProses: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="Kolektif">Kolektif</option>
                    <option value="Harian">Harian</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori</label>
                  <select
                    value={form.kategori}
                    onChange={(e) => setForm({ ...form, kategori: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    {EXPENSE_CATEGORIES.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Terkait Vendor</label>
                  <select
                    value={form.vendorId}
                    onChange={(e) => setForm({ ...form, vendorId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="UMUM">Operasional Umum</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.kode} — {v.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  value={form.nominal}
                  onChange={(e) => setForm({ ...form, nominal: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan</label>
                <input
                  type="text"
                  value={form.deskripsi}
                  onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
                  placeholder="Contoh: Beli kertas kwitansi & map berkas"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
                >
                  Simpan Pengeluaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
