import React, { useState } from 'react';
import { Plus, RotateCcw, Save, ShieldCheck, Store, CheckCircle2 } from 'lucide-react';
import { DUMMY_USERS, ROLE_META } from '../data/mockData';
import { formatRupiah } from '../utils/formatters';

export default function PengaturanView({
  vendors,
  simTarifs,
  onUpdateTarif,
  onAddVendor,
  onResetDemoData,
}) {
  const [tarifDrafts, setTarifDrafts] = useState(() =>
    Object.fromEntries(simTarifs.map((t) => [t.jenisSim, t.tarif]))
  );
  const [savedTarifMsg, setSavedTarifMsg] = useState('');
  const [vendorForm, setVendorForm] = useState({
    kode: '',
    nama: '',
    pic: '',
    telepon: '',
    kota: '',
  });
  const [vendorMsg, setVendorMsg] = useState('');

  const handleSaveTarifs = (e) => {
    e.preventDefault();
    onUpdateTarif(tarifDrafts);
    setSavedTarifMsg('Tarif SIM berhasil diperbarui.');
    setTimeout(() => setSavedTarifMsg(''), 2500);
  };

  const handleAddVendorSubmit = (e) => {
    e.preventDefault();
    const kode = vendorForm.kode.trim().toUpperCase();
    if (!kode || !vendorForm.nama.trim()) return;
    if (vendors.some((v) => v.kode.toUpperCase() === kode)) {
      setVendorMsg(`Kode vendor ${kode} sudah ada.`);
      return;
    }
    onAddVendor({
      id: kode,
      kode,
      nama: vendorForm.nama.trim(),
      pic: vendorForm.pic.trim() || '-',
      telepon: vendorForm.telepon.trim() || '-',
      kota: vendorForm.kota.trim() || '-',
    });
    setVendorForm({ kode: '', nama: '', pic: '', telepon: '', kota: '' });
    setVendorMsg(`Vendor ${kode} berhasil ditambahkan.`);
    setTimeout(() => setVendorMsg(''), 2500);
  };

  return (
    <div className="space-y-5">
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Master Tarif SIM */}
        <section className="rounded-2xl bg-white border border-slate-200 p-5">
          <h2 className="text-base font-bold text-slate-900">Master Tarif Jenis SIM</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Tarif ini otomatis terisi saat Admin menginput peserta SIM baru.
          </p>

          <form onSubmit={handleSaveTarifs} className="space-y-3">
            {simTarifs.map((t) => (
              <div key={t.jenisSim} className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-800">{t.jenisSim}</div>
                  <div className="text-[11px] text-slate-500">{t.keterangan}</div>
                </div>
                <input
                  type="number"
                  min="0"
                  step="10000"
                  value={tarifDrafts[t.jenisSim] ?? t.tarif}
                  onChange={(e) =>
                    setTarifDrafts((prev) => ({ ...prev, [t.jenisSim]: Number(e.target.value) || 0 }))
                  }
                  className="w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm text-right font-semibold tabular-nums"
                />
              </div>
            ))}

            <div className="pt-2 flex items-center justify-between gap-3">
              {savedTarifMsg ? (
                <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  {savedTarifMsg}
                </span>
              ) : (
                <span className="text-xs text-slate-400">Super Admin &amp; Admin</span>
              )}
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Simpan Tarif</span>
              </button>
            </div>
          </form>
        </section>

        {/* Master Vendor */}
        <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Master Kode &amp; Vendor</h2>
            <p className="text-xs text-slate-500 mt-0.5">Tambahkan vendor baru agar muncul di semua filter.</p>
          </div>

          <form onSubmit={handleAddVendorSubmit} className="grid grid-cols-2 gap-2.5 bg-slate-50 border border-slate-200 p-3.5 rounded-xl">
            <input
              type="text"
              maxLength={6}
              value={vendorForm.kode}
              onChange={(e) => setVendorForm({ ...vendorForm, kode: e.target.value })}
              placeholder="Kode (mis: BJM)"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold uppercase"
              required
            />
            <input
              type="text"
              value={vendorForm.nama}
              onChange={(e) => setVendorForm({ ...vendorForm, nama: e.target.value })}
              placeholder="Nama Vendor"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              required
            />
            <input
              type="text"
              value={vendorForm.pic}
              onChange={(e) => setVendorForm({ ...vendorForm, pic: e.target.value })}
              placeholder="Nama PIC"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={vendorForm.telepon}
              onChange={(e) => setVendorForm({ ...vendorForm, telepon: e.target.value })}
              placeholder="No. WhatsApp"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="col-span-2 min-h-[38px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Vendor</span>
            </button>
            {vendorMsg && <div className="col-span-2 text-xs font-semibold text-brand-700">{vendorMsg}</div>}
          </form>

          <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
            {vendors.map((v) => (
              <div key={v.id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-brand-600 shrink-0" />
                  <div>
                    <span className="font-bold text-slate-900">{v.kode}</span> — {v.nama}
                    <div className="text-[11px] text-slate-500">
                      PIC: {v.pic} · {v.telepon}
                    </div>
                  </div>
                </div>
                <span className="text-[11px] text-slate-400">{v.kota}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Akun & Hak Akses 3 Role */}
      <section className="rounded-2xl bg-white border border-slate-200 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-brand-600" />
              <span>Daftar Akun Demo &amp; Hak Akses (3 Role)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Password semua akun demo adalah <strong>123</strong>.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('Kembalikan seluruh data peserta, pembayaran, dan tagihan ke kondisi awal demo?')) {
                onResetDemoData();
              }
            }}
            className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Data Demo</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DUMMY_USERS.map((u) => {
            const meta = ROLE_META[u.role];
            return (
              <div key={u.id} className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}>
                  {meta.shortLabel}
                </span>
                <div className="text-sm font-bold text-slate-900">{u.nama}</div>
                <div className="text-xs text-slate-500">{u.jabatan}</div>
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                  Username: <strong>{u.username}</strong> · Pass: <strong>{u.password}</strong>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
