import React, { useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  KeyRound,
  Download,
  Upload,
  RotateCcw,
  Save,
  BookOpen,
  CheckCircle2,
  X,
} from 'lucide-react';
import { COST_COMPONENTS, ROLE_META, ROLES } from '../data/mockData';
import { formatDateTimeID, formatRupiah, sumCostComponents } from '../utils/formatters';

/* 1. MASTER TARIF & BIAYA (11 Komponen) */
export function MasterTarifView({ simTarifs, onAddTarif, onUpdateTarif, onDeleteTarif }) {
  const [search, setSearch] = useState('');
  const [tipeFilter, setTipeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const emptyCosts = Object.fromEntries(COST_COMPONENTS.map((c) => [c.key, 0]));
  const [form, setForm] = useState({
    tipeProses: 'Kolektif',
    jenisSim: '',
    tarifDasar: 750000,
    status: 'aktif',
    costs: { ...emptyCosts },
  });

  const filtered = simTarifs.filter((t) => {
    if (tipeFilter !== 'ALL' && t.tipeProses !== tipeFilter) return false;
    if (search.trim() && !t.jenisSim.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  const openAdd = () => {
    setEditingId(null);
    setForm({ tipeProses: 'Kolektif', jenisSim: '', tarifDasar: 750000, status: 'aktif', costs: { ...emptyCosts } });
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditingId(t.id);
    setForm({
      tipeProses: t.tipeProses,
      jenisSim: t.jenisSim,
      tarifDasar: t.tarifDasar,
      status: t.status || 'aktif',
      costs: { ...emptyCosts, ...t.costs },
    });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.jenisSim.trim()) return;
    const payload = {
      ...form,
      jenisSim: form.jenisSim.trim(),
      tarifDasar: Number(form.tarifDasar) || 0,
    };
    if (editingId) onUpdateTarif(editingId, payload);
    else onAddTarif(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari golongan SIM..."
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
          />
          <select
            value={tipeFilter}
            onChange={(e) => setTipeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="ALL">Semua Tipe Proses</option>
            <option value="Kolektif">Kolektif</option>
            <option value="Harian">Harian</option>
          </select>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1.5 self-start"
        >
          <Plus className="w-4 h-4" /> Tambah Tarif &amp; Biaya
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
                <th className="py-3 px-3">Tipe</th>
                <th className="py-3 px-3">Golongan SIM</th>
                <th className="py-3 px-3 text-right">Tarif Dasar</th>
                {COST_COMPONENTS.map((c) => (
                  <th key={c.key} className="py-3 px-2 text-right whitespace-nowrap">{c.label}</th>
                ))}
                <th className="py-3 px-3 text-right">Total Biaya</th>
                <th className="py-3 px-3 text-right">Net Profit</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((t) => {
                const totCost = sumCostComponents(t.costs);
                const net = (Number(t.tarifDasar) || 0) - totCost;
                return (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3 font-semibold">{t.tipeProses}</td>
                    <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">{t.jenisSim}</td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums whitespace-nowrap">{formatRupiah(t.tarifDasar)}</td>
                    {COST_COMPONENTS.map((c) => (
                      <td key={c.key} className="py-3 px-2 text-right text-slate-600 tabular-nums whitespace-nowrap">
                        {formatRupiah(t.costs?.[c.key] || 0)}
                      </td>
                    ))}
                    <td className="py-3 px-3 text-right text-red-600 font-bold tabular-nums whitespace-nowrap">{formatRupiah(totCost)}</td>
                    <td className="py-3 px-3 text-right text-emerald-700 font-extrabold tabular-nums whitespace-nowrap">{formatRupiah(net)}</td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openEdit(t)} className="p-1.5 text-slate-500 hover:text-amber-600">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Hapus tarif ${t.jenisSim} (${t.tipeProses})?`)) onDeleteTarif(t.id);
                        }}
                        className="p-1.5 text-slate-500 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-sm font-bold text-slate-900">
                {editingId ? 'Edit Master Tarif & 11 Komponen Biaya' : 'Tambah Master Tarif'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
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
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Golongan SIM</label>
                  <input
                    type="text"
                    value={form.jenisSim}
                    onChange={(e) => setForm({ ...form, jenisSim: e.target.value })}
                    placeholder="Contoh: SIM A"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tarif Dasar (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={form.tarifDasar}
                    onChange={(e) => setForm({ ...form, tarifDasar: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-700 mb-2">11 Komponen Biaya Proses</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {COST_COMPONENTS.map((c) => (
                    <div key={c.key}>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">{c.label}</label>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={form.costs[c.key] ?? 0}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            costs: { ...prev.costs, [c.key]: Number(e.target.value) || 0 },
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
                  Simpan Tarif
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* 2. MASTER KODE / VENDOR */
export function MasterVendorView({ vendors, onAddVendor, onUpdateVendor, onDeleteVendor, onOpenVendorDetail }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ kode: '', nama: '', pic: '', telepon: '', kota: '', tipeLayanan: 'Kolektif', status: 'aktif' });

  const filtered = vendors.filter((v) => {
    if (statusFilter !== 'ALL' && (v.status || 'aktif') !== statusFilter) return false;
    if (search.trim()) {
      const hay = `${v.kode} ${v.nama} ${v.pic} ${v.telepon} ${v.kota}`.toLowerCase();
      if (!hay.includes(search.trim().toLowerCase())) return false;
    }
    return true;
  });

  const openAdd = () => {
    setEditingId(null);
    setForm({ kode: '', nama: '', pic: '', telepon: '', kota: '', tipeLayanan: 'Kolektif', status: 'aktif' });
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditingId(v.id);
    setForm({ kode: v.kode, nama: v.nama, pic: v.pic, telepon: v.telepon, kota: v.kota || '', tipeLayanan: v.tipeLayanan || 'Kolektif', status: v.status || 'aktif' });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const kode = form.kode.trim().toUpperCase();
    if (!kode || !form.nama.trim()) return;
    if (editingId) {
      onUpdateVendor(editingId, { ...form, kode, nama: form.nama.trim() });
    } else {
      onAddVendor({ ...form, id: kode, kode, nama: form.nama.trim() });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode / nama / PIC..."
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
          >
            <option value="ALL">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
        </div>
        <button type="button" onClick={openAdd} className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5 self-start">
          <Plus className="w-4 h-4" /> Tambah Vendor
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <th className="py-3 px-4">Kode</th>
              <th className="py-3 px-4">Nama Vendor</th>
              <th className="py-3 px-4">Program</th>
              <th className="py-3 px-4">PIC</th>
              <th className="py-3 px-4">No. HP</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((v) => (
              <tr key={v.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4">
                  <button type="button" onClick={() => onOpenVendorDetail(v.id)} className="font-bold text-brand-700 hover:underline">
                    {v.kode}
                  </button>
                </td>
                <td className="py-3 px-4 font-semibold">{v.nama}</td>
                <td className="py-3 px-4 text-xs">
                  <span className="font-bold text-brand-700">{v.tipeLayanan || 'Keduanya'}</span>
                </td>
                <td className="py-3 px-4">{v.pic}</td>
                <td className="py-3 px-4">{v.telepon}</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${v.status === 'nonaktif' ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'}`}>
                    {v.status || 'aktif'}
                  </span>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <button type="button" onClick={() => openEdit(v)} className="p-1.5 text-slate-500 hover:text-amber-600"><Edit3 className="w-4 h-4" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Hapus vendor ${v.kode}?`)) onDeleteVendor(v.id);
                    }}
                    className="p-1.5 text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingId ? 'Edit Vendor' : 'Tambah Vendor Baru'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input type="text" maxLength={6} placeholder="Kode (mis: AG)" value={form.kode} disabled={Boolean(editingId)} onChange={(e) => setForm({ ...form, kode: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm uppercase disabled:bg-slate-100" required />
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white">
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
              <input type="text" placeholder="Nama Vendor" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
              <input type="text" placeholder="Nama PIC" value={form.pic} onChange={(e) => setForm({ ...form, pic: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <div>
                <select value={form.tipeLayanan} onChange={(e) => setForm({ ...form, tipeLayanan: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white">
                  <option value="Kolektif">Khusus Kolektif (SIM A &amp; C)</option>
                  <option value="Harian">Khusus Harian</option>
                  <option value="Keduanya">Harian &amp; Kolektif</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="No. HP / WA" value={form.telepon} onChange={(e) => setForm({ ...form, telepon: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
                <input type="text" placeholder="Kota" value={form.kota} onChange={(e) => setForm({ ...form, kota: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* 3. MANAJEMEN USER (3 Role) */
export function ManajemenUserView({ users, vendors, onAddUser, onUpdateUser, onResetPassword, onDeleteUser }) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    nama: '', username: '', password: '123', jabatan: '', role: ROLES.ADMIN_INPUT, vendorId: vendors[0]?.id || 'AG', status: 'aktif',
  });

  const filtered = users.filter((u) =>
    !search.trim() || `${u.nama} ${u.username} ${u.jabatan}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  const openAdd = () => {
    setEditingId(null);
    setForm({ nama: '', username: '', password: '123', jabatan: '', role: ROLES.ADMIN_INPUT, vendorId: vendors[0]?.id || 'AG', status: 'aktif' });
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditingId(u.id);
    setForm({ ...u, vendorId: u.vendorId || vendors[0]?.id || 'AG' });
    setModalOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.nama.trim() || !form.username.trim()) return;
    const payload = {
      ...form,
      nama: form.nama.trim(),
      username: form.username.trim().toLowerCase(),
      vendorId: form.role === ROLES.VENDOR ? form.vendorId : null,
    };
    if (editingId) onUpdateUser(editingId, payload);
    else onAddUser(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama atau username..."
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm max-w-xs"
        />
        <button type="button" onClick={openAdd} className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5 self-start">
          <Plus className="w-4 h-4" /> Tambah User Baru
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <th className="py-3 px-4">Nama &amp; Jabatan</th>
              <th className="py-3 px-4">Username</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u) => {
              const meta = ROLE_META[u.role];
              return (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{u.nama}</div>
                    <div className="text-xs text-slate-500">{u.jabatan}</div>
                  </td>
                  <td className="py-3 px-4 font-semibold">{u.username}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta?.badgeClass}`}>
                      {meta?.shortLabel} {u.vendorId ? `(${u.vendorId})` : ''}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                      {u.status || 'aktif'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button type="button" onClick={() => onResetPassword(u.id)} title="Reset password ke 123" className="p-1.5 text-slate-500 hover:text-brand-600"><KeyRound className="w-4 h-4" /></button>
                    <button type="button" onClick={() => openEdit(u)} className="p-1.5 text-slate-500 hover:text-amber-600"><Edit3 className="w-4 h-4" /></button>
                    {users.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Hapus akun ${u.username}?`)) onDeleteUser(u.id);
                        }}
                        className="p-1.5 text-slate-500 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold">{editingId ? 'Edit User' : 'Tambah User Baru'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3">
              <input type="text" placeholder="Nama Lengkap" value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
              <input type="text" placeholder="Jabatan" value={form.jabatan} onChange={(e) => setForm({ ...form, jabatan: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
                <input type="text" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white">
                  <option value={ROLES.SUPER_ADMIN}>Super Admin</option>
                  <option value={ROLES.ADMIN_INPUT}>Admin (Input User)</option>
                  <option value={ROLES.OPERATOR}>Operator</option>
                  <option value={ROLES.VENDOR}>Vendor</option>
                  <option value={ROLES.PEGAWAI}>Pegawai (Khusus Absen)</option>
                </select>
                {form.role === ROLES.VENDOR && (
                  <select value={form.vendorId} onChange={(e) => setForm({ ...form, vendorId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white">
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>{v.kode} — {v.nama}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Batal</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">Simpan Akun</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* 4. LOG AKTIVITAS */
export function AuditLogView({ logs }) {
  const [search, setSearch] = useState('');
  const filtered = logs.filter(
    (l) => !search.trim() || `${l.pengguna} ${l.aksi} ${l.deskripsi} ${l.ip}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari user, aktivitas, atau IP..."
          className="w-full max-w-sm rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
        />
      </div>
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[11px]">
              <th className="py-3 px-4">Waktu Kejadian</th>
              <th className="py-3 px-4">Pengguna</th>
              <th className="py-3 px-4">Jenis Aksi</th>
              <th className="py-3 px-4">Deskripsi Aktivitas</th>
              <th className="py-3 px-4">Alamat IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((l) => (
              <tr key={l.id}>
                <td className="py-3 px-4 whitespace-nowrap text-slate-500">{formatDateTimeID(l.waktu)}</td>
                <td className="py-3 px-4 font-bold text-slate-900">{l.pengguna}</td>
                <td className="py-3 px-4">
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">{l.aksi}</span>
                </td>
                <td className="py-3 px-4 text-slate-700">{l.deskripsi}</td>
                <td className="py-3 px-4 text-slate-400">{l.ip || '127.0.0.1'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* 5. BACKUP DATABASE (.json & .sql + Restore) */
export function BackupView({ stateBundle, onRestoreJSON }) {
  const handleDownloadJSON = () => {
    const blob = new Blob([JSON.stringify(stateBundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gudang70-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSQL = () => {
    const sqlLines = [
      '-- Gudang 70 Dump SQL',
      `-- Exported: ${new Date().toISOString()}`,
      ...stateBundle.vendors.map((v) => `INSERT INTO vendors (kode, nama, pic, telepon) VALUES ('${v.kode}', '${v.nama}', '${v.pic}', '${v.telepon}');`),
      ...stateBundle.participants.map((p) => `INSERT INTO participants (no_reg, nama, vendor_id, jenis_sim, tarif, status_sim) VALUES ('${p.noReg}', '${p.nama}', '${p.vendorId}', '${p.jenisSim}', ${p.tarif}, '${p.statusSim}');`),
      ...stateBundle.payments.map((pay) => `INSERT INTO payments (no_pembayaran, tanggal, vendor_id, jenis, nominal) VALUES ('${pay.noPembayaran}', '${pay.tanggal}', '${pay.vendorId}', '${pay.jenis}', ${pay.nominal});`),
    ];
    const blob = new Blob([sqlLines.join('\n')], { type: 'text/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gudang70-dump-${new Date().toISOString().slice(0, 10)}.sql`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadRestore = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onRestoreJSON(parsed);
      } catch {
        alert('File backup JSON tidak valid.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Unduh &amp; Pulihkan Cadangan Data</h3>
        <p className="text-xs text-slate-500">
          Simpan salinan seluruh data lokal (JSON atau SQL) agar aman sewaktu-waktu.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleDownloadJSON} className="px-4 py-2.5 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Unduh Backup (.json)
          </button>
          <button type="button" onClick={handleDownloadSQL} className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Unduh Dump (.sql)
          </button>
        </div>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
          <Upload className="w-4 h-4 text-brand-600" />
          <span>Pulihkan dari File Backup (.json)</span>
          <input type="file" accept=".json" onChange={handleUploadRestore} className="hidden" />
        </label>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <h3 className="text-base font-bold text-slate-900">Isi Database Saat Ini</h3>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          {[
            ['Vendor / Agen', stateBundle.vendors.length],
            ['Master Tarif', stateBundle.simTarifs.length],
            ['Peserta SIM', stateBundle.participants.length],
            ['Pembayaran Vendor', stateBundle.payments.length],
            ['Pengeluaran', stateBundle.expenses.length],
            ['Jadwal Tagihan', stateBundle.invoices.length],
            ['User / Akun', stateBundle.users.length],
            ['Log Aktivitas', stateBundle.logs.length],
          ].map(([label, count]) => (
            <div key={label} className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between">
              <span className="text-slate-600">{label}</span>
              <strong className="text-slate-900 tabular-nums">{count}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 6. PENGATURAN SISTEM */
export function PengaturanSistemView({ systemSettings, onSaveSettings, onResetDemoData, onClearOperationalData }) {
  const [form, setForm] = useState(systemSettings);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="grid lg:grid-cols-2 gap-5">
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Identitas Perusahaan (Tampil di Kwitansi &amp; Cetak)</h3>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Nama Perusahaan</label>
            <input type="text" value={form.namaPerusahaan} onChange={(e) => setForm({ ...form, namaPerusahaan: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat Perusahaan</label>
            <input type="text" value={form.alamatPerusahaan} onChange={(e) => setForm({ ...form, alamatPerusahaan: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Telepon / WhatsApp Kantor</label>
            <input type="text" value={form.teleponPerusahaan} onChange={(e) => setForm({ ...form, teleponPerusahaan: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div className="flex items-center justify-between pt-2">
            {saved ? (
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Tersimpan!</span>
            ) : <span />}
            <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold flex items-center gap-1.5">
              <Save className="w-4 h-4" /> Simpan Pengaturan
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Manajemen Data</h3>
        <div className="rounded-xl border border-slate-200 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-900">Buat Data Sample / Reset Demo</div>
            <div className="text-xs text-slate-500">Kembalikan seluruh data contoh yang siap diuji.</div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Kembalikan data contoh demo awal?')) onResetDemoData();
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Demo
          </button>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-red-900">Kosongkan Data Transaksi</div>
            <div className="text-xs text-red-700">Hapus peserta, setoran, pengeluaran &amp; tagihan (pertahankan Master Tarif/Vendor/User).</div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Yakin mengosongkan seluruh transaksi peserta, pembayaran, pengeluaran, dan tagihan?')) {
                onClearOperationalData();
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold shrink-0"
          >
            Kosongkan
          </button>
        </div>
      </div>
    </div>
  );
}

/* 7. PANDUAN PENGGUNAAN */
export function PanduanView({ currentUser, onNavigate }) {
  const matrix = [
    ['Dashboard & Kesimpulan Keuangan Sederhana', '✓', '✓', '✓ (Vendor sendiri)'],
    ['Data Peserta SIM (Anti-Duplikat Nama+SIM)', '✓', '✓', 'Lihat saja'],
    ['Update Status SIM (Proses → Diambil → Diterima)', '✓', '✓', 'Lihat saja'],
    ['Pemasukan & Rincian 11 Komponen Biaya', '✓', '✓', 'Lihat saja'],
    ['Pembayaran Vendor & Cetak Kwitansi', '✓', '✓', 'Lihat & Kwitansi'],
    ['Pengeluaran Operasional', '✓', '✓', '✗'],
    ['Piutang Vendor & Tagihan Otomatis', '✓', '✓', '✓ (Vendor sendiri)'],
    ['Semua Laporan (Harian, Bulanan, Keuangan, dll.)', '✓', '✓', '✓ (Vendor sendiri)'],
    ['Master Tarif, Vendor, User, Backup & Pengaturan', '✓', '✓', '✗'],
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-brand-600" />
          <h2 className="text-base font-bold text-slate-900">
            Panduan Penggunaan Sistem ({ROLE_META[currentUser.role]?.label})
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          Alur kerja harian dibuat sesederhana mungkin: <strong>1) Atur Tarif</strong> →{' '}
          <strong>2) Input Peserta SIM</strong> (otomatis cegah duplikat &amp; catat pemasukan) →{' '}
          <strong>3) Pantau Status SIM</strong> → <strong>4) Terima Setoran Vendor &amp; Cetak Kwitansi</strong> →{' '}
          <strong>5) Cek Notifikasi Tagihan Otomatis</strong>.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
          {[
            ['Dashboard', 'dashboard'],
            ['Data Peserta', 'peserta'],
            ['Pembayaran', 'riwayat_pembayaran'],
            ['Piutang & Tagihan', 'pembayaran'],
            ['Laporan Keuangan', 'laporan_keuangan'],
          ].map(([label, target]) => (
            <button
              key={target}
              type="button"
              onClick={() => onNavigate(target)}
              className="p-3 rounded-xl border border-slate-200 hover:border-brand-500 text-xs font-bold text-slate-800 text-left"
            >
              Buka {label} →
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-3">Matriks Hak Akses 3 Role</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-3">Fitur / Modul</th>
                <th className="py-2.5 px-3 text-center">Super Admin</th>
                <th className="py-2.5 px-3 text-center">Admin (Input User)</th>
                <th className="py-2.5 px-3 text-center">Vendor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.map(([feat, sa, adm, ven]) => (
                <tr key={feat}>
                  <td className="py-2.5 px-3 font-medium text-slate-800">{feat}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-emerald-700">{sa}</td>
                  <td className="py-2.5 px-3 text-center font-semibold text-slate-700">{adm}</td>
                  <td className="py-2.5 px-3 text-center font-semibold text-amber-700">{ven}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
