import React, { useEffect, useMemo, useState } from 'react';
import {
  Store,
  UserCheck,
  Users,
  Plus,
  Search,
  Edit3,
  Trash2,
  Phone,
  MapPin,
  ChevronDown,
  ChevronUp,
  UserPlus,
  X,
  Info,
} from 'lucide-react';
import { ROLES, SIM_STATUS_OPTIONS } from '../data/mockData';
import { computePeroranganSummary, formatTanggalPendek } from '../utils/formatters';

function getServiceMeta(tipeLayanan) {
  if (tipeLayanan === 'Kolektif') {
    return {
      key: 'Kolektif',
      badge: 'Hanya Kolektif',
      short: 'Kolektif',
      desc: 'Vendor ini hanya menyediakan layanan Kolektif (Weekend — khusus SIM A & SIM C).',
      badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
      bannerClass: 'bg-violet-50/70 border-violet-200 text-violet-800',
    };
  }
  if (tipeLayanan === 'Harian') {
    return {
      key: 'Harian',
      badge: 'Hanya Harian',
      short: 'Harian',
      desc: 'Vendor ini hanya menyediakan layanan Harian (Weekday).',
      badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
      bannerClass: 'bg-sky-50/70 border-sky-200 text-sky-800',
    };
  }
  return {
    key: 'Keduanya',
    badge: 'Kolektif & Harian',
    short: 'Keduanya',
    desc: 'Vendor ini menyediakan layanan Kolektif & Harian (keduanya tersedia).',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bannerClass: 'bg-emerald-50/70 border-emerald-200 text-emerald-800',
  };
}

export default function VendorView({
  currentUser,
  vendors,
  peroranganList,
  participants,
  globalVendorId,
  onAddVendor,
  onUpdateVendor,
  onDeleteVendor,
  onAddPerorangan,
  onUpdatePerorangan,
  onDeletePerorangan,
  onQuickAddPeserta,
}) {
  const canManage =
    currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;

  const [vendorSearch, setVendorSearch] = useState('');
  const [layananFilter, setLayananFilter] = useState('ALL');
  const [peroranganSearch, setPeroranganSearch] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState(() =>
    globalVendorId !== 'ALL' ? globalVendorId : vendors[0]?.id || ''
  );
  const [expandedPeroranganId, setExpandedPeroranganId] = useState(null);

  // Vendor Modal State
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [vendorForm, setVendorForm] = useState({
    kode: '',
    nama: '',
    pic: '',
    telepon: '',
    kota: '',
    tipeLayanan: 'Kolektif',
    status: 'aktif',
  });
  const [vendorError, setVendorError] = useState('');

  // Operator Modal State
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [orgForm, setOrgForm] = useState({
    vendorId: '',
    nama: '',
    telepon: '',
    wilayah: '',
    catatan: '',
  });

  // Sync selectedVendorId when globalVendorId or vendor list changes
  useEffect(() => {
    if (globalVendorId !== 'ALL') {
      setSelectedVendorId(globalVendorId);
    } else if (!vendors.some((v) => v.id === selectedVendorId)) {
      setSelectedVendorId(vendors[0]?.id || '');
    }
  }, [globalVendorId, vendors, selectedVendorId]);

  const scopedVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    return vendors
      .filter((v) => globalVendorId === 'ALL' || v.id === globalVendorId)
      .filter((v) => {
        if (layananFilter === 'ALL') return true;
        return getServiceMeta(v.tipeLayanan).key === layananFilter;
      })
      .filter((v) => {
        if (!q) return true;
        const meta = getServiceMeta(v.tipeLayanan);
        return `${v.kode} ${v.nama} ${v.pic} ${v.kota} ${v.telepon} ${meta.badge} ${meta.short}`
          .toLowerCase()
          .includes(q);
      });
  }, [vendors, globalVendorId, vendorSearch, layananFilter]);

  const activeVendor = useMemo(
    () =>
      scopedVendors.find((v) => v.id === selectedVendorId) ||
      vendors.find((v) => v.id === selectedVendorId && layananFilter === 'ALL') ||
      scopedVendors[0] ||
      null,
    [vendors, selectedVendorId, scopedVendors, layananFilter]
  );

  // Top summary metrics (no billing / tagihan)
  const topStats = useMemo(() => {
    const targetVendors =
      globalVendorId === 'ALL' ? vendors : vendors.filter((v) => v.id === globalVendorId);
    const targetVendorIds = new Set(targetVendors.map((v) => v.id));
    const targetOrgs = peroranganList.filter((o) => targetVendorIds.has(o.vendorId));
    const targetParticipants = participants.filter((p) => targetVendorIds.has(p.vendorId));

    const kolektifCount = targetVendors.filter((v) => getServiceMeta(v.tipeLayanan).key === 'Kolektif').length;
    const harianCount = targetVendors.filter((v) => getServiceMeta(v.tipeLayanan).key === 'Harian').length;
    const keduanyaCount = targetVendors.filter((v) => getServiceMeta(v.tipeLayanan).key === 'Keduanya').length;

    return {
      totalVendors: targetVendors.length,
      kolektifCount,
      harianCount,
      keduanyaCount,
      totalPerorangan: targetOrgs.length,
      totalPeserta: targetParticipants.length,
    };
  }, [vendors, peroranganList, participants, globalVendorId]);

  const activeVendorServiceMeta = activeVendor ? getServiceMeta(activeVendor.tipeLayanan) : null;

  const activeVendorParticipantCount = useMemo(() => {
    if (!activeVendor) return 0;
    return participants.filter((p) => p.vendorId === activeVendor.id).length;
  }, [activeVendor, participants]);

  const activeVendorPerorangan = useMemo(() => {
    if (!activeVendor) return [];
    const q = peroranganSearch.trim().toLowerCase();
    return peroranganList
      .filter((o) => o.vendorId === activeVendor.id)
      .map((o) => ({
        ...o,
        summary: computePeroranganSummary(o.id, participants),
      }))
      .filter((o) => {
        if (!q) return true;
        return `${o.nama} ${o.telepon} ${o.wilayah} ${o.catatan || ''}`.toLowerCase().includes(q);
      });
  }, [activeVendor, peroranganList, participants, peroranganSearch]);

  // Participants directly under activeVendor with no operator assigned
  const directParticipants = useMemo(() => {
    if (!activeVendor) return [];
    const validIds = new Set(
      peroranganList.filter((o) => o.vendorId === activeVendor.id).map((o) => o.id)
    );
    return participants.filter(
      (p) => p.vendorId === activeVendor.id && (!p.peroranganId || !validIds.has(p.peroranganId))
    );
  }, [activeVendor, peroranganList, participants]);

  // Vendor Modal Handlers
  const openAddVendorModal = () => {
    setEditingVendor(null);
    setVendorError('');
    setVendorForm({
      kode: '',
      nama: '',
      pic: '',
      telepon: '',
      kota: '',
      tipeLayanan: 'Kolektif',
      status: 'aktif',
    });
    setVendorModalOpen(true);
  };

  const openEditVendorModal = (vendor) => {
    setEditingVendor(vendor);
    setVendorError('');
    setVendorForm({
      kode: vendor.kode,
      nama: vendor.nama,
      pic: vendor.pic || '',
      telepon: vendor.telepon || '',
      kota: vendor.kota || '',
      tipeLayanan: getServiceMeta(vendor.tipeLayanan).key,
      status: vendor.status || 'aktif',
    });
    setVendorModalOpen(true);
  };

  const handleSaveVendor = (e) => {
    e.preventDefault();
    const kode = vendorForm.kode.trim().toUpperCase();
    const nama = vendorForm.nama.trim();
    if (!kode || !nama) return;

    const duplicate = vendors.find(
      (v) => v.kode.toUpperCase() === kode && v.id !== editingVendor?.id
    );
    if (duplicate) {
      setVendorError(`Kode vendor "${kode}" sudah dipakai oleh ${duplicate.nama}.`);
      return;
    }

    const payload = {
      kode,
      nama,
      pic: vendorForm.pic.trim() || '-',
      telepon: vendorForm.telepon.trim() || '-',
      kota: vendorForm.kota.trim() || '-',
      tipeLayanan: vendorForm.tipeLayanan,
      status: vendorForm.status || 'aktif',
    };

    if (editingVendor) {
      onUpdateVendor(editingVendor.id, payload);
    } else {
      const newVendor = { id: kode, ...payload };
      onAddVendor(newVendor);
      setSelectedVendorId(newVendor.id);
    }
    setVendorModalOpen(false);
  };

  // Operator Modal Handlers
  const openAddOrgModal = (vendorId) => {
    setEditingOrg(null);
    setOrgForm({
      vendorId: vendorId || activeVendor?.id || vendors[0]?.id || '',
      nama: '',
      telepon: '',
      wilayah: '',
      catatan: '',
    });
    setOrgModalOpen(true);
  };

  const openEditOrgModal = (org) => {
    setEditingOrg(org);
    setOrgForm({
      vendorId: org.vendorId,
      nama: org.nama,
      telepon: org.telepon || '',
      wilayah: org.wilayah || '',
      catatan: org.catatan || '',
    });
    setOrgModalOpen(true);
  };

  const handleSaveOrg = (e) => {
    e.preventDefault();
    if (!orgForm.nama.trim() || !orgForm.vendorId) return;
    const payload = {
      vendorId: orgForm.vendorId,
      nama: orgForm.nama.trim(),
      telepon: orgForm.telepon.trim() || '-',
      wilayah: orgForm.wilayah.trim() || '-',
      catatan: orgForm.catatan.trim(),
    };
    if (editingOrg) {
      onUpdatePerorangan(editingOrg.id, payload);
    } else {
      onAddPerorangan(payload);
    }
    setOrgModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Top 3 Overview Cards (Tanpa Tagihan) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              Total Vendor
            </span>
            <Store className="w-4 h-4 text-brand-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {topStats.totalVendors}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {topStats.kolektifCount} Kolektif · {topStats.harianCount} Harian · {topStats.keduanyaCount} Keduanya
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              Total Operator
            </span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {topStats.totalPerorangan}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Operator terdaftar di seluruh vendor
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              Orang Buat SIM
            </span>
            <Users className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
            {topStats.totalPeserta}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Total peserta SIM terhubung ke vendor</p>
        </div>
      </section>

      {/* Master-Detail Vendor & Operator */}
      <section className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Left: Vendor List */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Daftar Kode &amp; Vendor</h2>
              <p className="text-xs text-slate-500">
                Pilih vendor untuk melihat daftar operator dan jenis layanan
              </p>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={openAddVendorModal}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Vendor</span>
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={vendorSearch}
              onChange={(e) => setVendorSearch(e.target.value)}
              placeholder="Cari kode, nama vendor, PIC, kota..."
              className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs sm:text-sm focus:border-brand-600 focus:outline-none"
            />
          </div>

          {/* Filter Jenis Layanan */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'Kolektif', label: 'Kolektif' },
              { id: 'Harian', label: 'Harian' },
              { id: 'Keduanya', label: 'Keduanya' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLayananFilter(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  layananFilter === opt.id
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-0.5">
            {scopedVendors.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Tidak ada vendor yang cocok dengan filter atau pencarian.
              </div>
            ) : (
              scopedVendors.map((v) => {
                const orgCount = peroranganList.filter((o) => o.vendorId === v.id).length;
                const pesertaCount = participants.filter((p) => p.vendorId === v.id).length;
                const serviceMeta = getServiceMeta(v.tipeLayanan);
                const isSelected = activeVendor?.id === v.id;

                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVendorId(v.id);
                      setExpandedPeroranganId(null);
                    }}
                    className={`w-full text-left rounded-xl border p-3.5 transition-all space-y-2 ${
                      isSelected
                        ? 'border-brand-600 bg-brand-50/40 ring-1 ring-brand-600'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-brand-100 text-brand-800 text-[11px] font-extrabold">
                            {v.kode}
                          </span>
                          <span className="text-sm font-bold text-slate-900 truncate">{v.nama}</span>
                          {v.status === 'nonaktif' && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                              Nonaktif
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 truncate">
                          PIC: {v.pic || '-'} · {v.kota || '-'}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${serviceMeta.badgeClass}`}
                      >
                        {serviceMeta.badge}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                          {orgCount} Operator
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 font-semibold">
                          {pesertaCount} Orang
                        </span>
                      </div>
                      <span className="text-slate-500 font-medium">{v.telepon || '-'}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Vendor Profile + Operator List */}
        <div className="lg:col-span-7 space-y-4">
          {!activeVendor ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
              Pilih atau tambahkan vendor terlebih dahulu untuk melihat daftar operator.
            </div>
          ) : (
            <>
              {/* Selected Vendor Profile Card (Tanpa Tagihan) */}
              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-1 rounded-lg bg-brand-600 text-white text-xs font-extrabold">
                        {activeVendor.kode}
                      </span>
                      <h2 className="text-lg font-bold text-slate-900">{activeVendor.nama}</h2>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          activeVendor.status === 'nonaktif'
                            ? 'bg-slate-100 text-slate-500'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {activeVendor.status === 'nonaktif' ? 'Nonaktif' : 'Aktif'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        PIC: <strong className="text-slate-700">{activeVendor.pic || '-'}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {activeVendor.telepon || '-'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {activeVendor.kota || '-'}
                      </span>
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditVendorModal(activeVendor)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit Vendor</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeVendorParticipantCount > 0) {
                            window.alert(
                              `Vendor ${activeVendor.nama} masih memiliki ${activeVendorParticipantCount} peserta SIM terdaftar. Hapus atau pindahkan peserta terlebih dahulu.`
                            );
                            return;
                          }
                          if (window.confirm(`Hapus vendor ${activeVendor.kode} — ${activeVendor.nama}?`)) {
                            onDeleteVendor(activeVendor.id);
                          }
                        }}
                        className="p-2 rounded-xl border border-slate-200 hover:border-red-200 hover:bg-red-50 text-slate-500 hover:text-red-600"
                        title="Hapus Vendor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Keterangan Jenis Layanan Vendor */}
                {activeVendorServiceMeta && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs ${activeVendorServiceMeta.bannerClass}`}
                  >
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Layanan Tersedia: {activeVendorServiceMeta.badge}</span>
                      <p className="mt-0.5 opacity-90">{activeVendorServiceMeta.desc}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Daftar Operator di Dalam Vendor Ini */}
              <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Daftar Operator di Vendor {activeVendor.kode}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Menampilkan seluruh operator yang terdaftar beserta jumlah peserta SIM yang dibawa.
                    </p>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openAddOrgModal(activeVendor.id)}
                      className="min-h-[38px] px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Tambah Operator</span>
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={peroranganSearch}
                    onChange={(e) => setPeroranganSearch(e.target.value)}
                    placeholder="Cari nama operator atau wilayah..."
                    className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-xs sm:text-sm focus:border-brand-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-3">
                  {activeVendorPerorangan.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs sm:text-sm text-slate-500">
                      Belum ada data operator di vendor ini.
                      {canManage && ' Klik "Tambah Operator" untuk menambahkan operator baru.'}
                    </div>
                  ) : (
                    activeVendorPerorangan.map((org) => {
                      const isExpanded = expandedPeroranganId === org.id;
                      const { summary } = org;
                      return (
                        <div
                          key={org.id}
                          className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                        >
                          <div className="p-4 space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-bold text-slate-900">{org.nama}</span>
                                  <span className="px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-bold tabular-nums">
                                    {summary.totalPeserta} orang membuat SIM
                                  </span>
                                </div>
                                <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                  <span>HP: {org.telepon || '-'}</span>
                                  <span>Wilayah: {org.wilayah || '-'}</span>
                                  {org.catatan && <span>· {org.catatan}</span>}
                                </div>
                              </div>
                            </div>

                            {/* SIM Type & Status Breakdown */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                {summary.simBreakdown.length > 0 ? (
                                  summary.simBreakdown.map((item) => (
                                    <span
                                      key={item.jenisSim}
                                      className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold"
                                    >
                                      {item.jenisSim}: {item.jumlah} org
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-slate-400">Belum ada peserta SIM yang dibawa</span>
                                )}
                                {summary.totalPeserta > 0 && (
                                  <span className="text-slate-500 ml-1">
                                    (Proses {summary.dalamProses} · Diambil {summary.sudahDiambil} · Diterima{' '}
                                    {summary.sudahDiterima})
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setExpandedPeroranganId(isExpanded ? null : org.id)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1"
                                >
                                  <span>
                                    {isExpanded ? 'Tutup Daftar' : `Lihat ${summary.totalPeserta} Orang`}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                {canManage && onQuickAddPeserta && (
                                  <button
                                    type="button"
                                    onClick={() => onQuickAddPeserta(activeVendor.id, org.id)}
                                    title={`Tambah peserta SIM dibawa ${org.nama}`}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1"
                                  >
                                    <UserPlus className="w-3.5 h-3.5" />
                                    <span>+ Orang</span>
                                  </button>
                                )}

                                {canManage && (
                                  <button
                                    type="button"
                                    onClick={() => openEditOrgModal(org)}
                                    title="Edit operator"
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {canManage && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (
                                        window.confirm(
                                          `Hapus operator "${org.nama}"? Peserta yang terhubung akan menjadi "Langsung via Vendor".`
                                        )
                                      ) {
                                        onDeletePerorangan(org.id);
                                      }
                                    }}
                                    title="Hapus operator"
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Expanded Participant List (Tanpa Tarif/Tagihan) */}
                          {isExpanded && (
                            <div className="bg-slate-50 border-t border-slate-200 px-4 py-3">
                              {summary.participants.length === 0 ? (
                                <p className="text-xs text-slate-500 py-2">
                                  Belum ada peserta SIM yang tercatat dibawa oleh {org.nama}.
                                </p>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs">
                                    <thead>
                                      <tr className="text-[11px] font-bold text-slate-500 uppercase border-b border-slate-200">
                                        <th className="py-2 pr-3">No. Reg</th>
                                        <th className="py-2 pr-3">Nama Pembuat SIM</th>
                                        <th className="py-2 pr-3">Jenis SIM</th>
                                        <th className="py-2 pr-3">Tanggal</th>
                                        <th className="py-2">Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/70">
                                      {summary.participants.map((p) => {
                                        const st =
                                          SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim) ||
                                          SIM_STATUS_OPTIONS[0];
                                        return (
                                          <tr key={p.id}>
                                            <td className="py-2 pr-3 font-semibold text-slate-700">
                                              {p.noReg}
                                            </td>
                                            <td className="py-2 pr-3">
                                              <div className="font-bold text-slate-900">{p.nama}</div>
                                              <div className="text-[11px] text-slate-500">
                                                {p.telepon || '-'}
                                              </div>
                                            </td>
                                            <td className="py-2 pr-3 font-semibold text-slate-800">
                                              {p.jenisSim}
                                            </td>
                                            <td className="py-2 pr-3 text-slate-500">
                                              {formatTanggalPendek(p.tanggalDaftar)}
                                            </td>
                                            <td className="py-2">
                                              <span
                                                className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.badgeClass}`}
                                              >
                                                {st.shortLabel}
                                              </span>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  {/* Direct / Unassigned Participants under Vendor */}
                  {directParticipants.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-800">
                          Peserta Langsung Vendor (Tanpa Operator)
                        </span>
                        <p className="text-[11px] text-slate-500">
                          {directParticipants.length} orang mendaftar langsung lewat vendor tanpa operator.
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 tabular-nums">
                        {directParticipants.length} Orang
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Modal Tambah / Edit Vendor */}
      {vendorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingVendor ? `Edit Vendor (${editingVendor.kode})` : 'Tambah Vendor Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setVendorModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveVendor} className="p-5 space-y-3.5">
              {vendorError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                  {vendorError}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kode <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={vendorForm.kode}
                    onChange={(e) => setVendorForm({ ...vendorForm, kode: e.target.value })}
                    placeholder="AG"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold uppercase"
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nama Vendor <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={vendorForm.nama}
                    onChange={(e) => setVendorForm({ ...vendorForm, nama: e.target.value })}
                    placeholder="Contoh: Agen Garuda"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nama PIC</label>
                  <input
                    type="text"
                    value={vendorForm.pic}
                    onChange={(e) => setVendorForm({ ...vendorForm, pic: e.target.value })}
                    placeholder="Penanggung jawab"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
                  <select
                    value={vendorForm.status}
                    onChange={(e) => setVendorForm({ ...vendorForm, status: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Layanan yang Disediakan <span className="text-red-500">*</span>
                </label>
                <select
                  value={vendorForm.tipeLayanan}
                  onChange={(e) => setVendorForm({ ...vendorForm, tipeLayanan: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="Kolektif">Hanya Kolektif (Weekend — SIM A &amp; C)</option>
                  <option value="Harian">Hanya Harian (Weekday)</option>
                  <option value="Keduanya">Kolektif &amp; Harian (Keduanya ada)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={vendorForm.telepon}
                    onChange={(e) => setVendorForm({ ...vendorForm, telepon: e.target.value })}
                    placeholder="0812..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Kota / Wilayah
                  </label>
                  <input
                    type="text"
                    value={vendorForm.kota}
                    onChange={(e) => setVendorForm({ ...vendorForm, kota: e.target.value })}
                    placeholder="Bekasi"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVendorModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                >
                  {editingVendor ? 'Simpan Vendor' : 'Tambah Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Operator */}
      {orgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingOrg ? `Edit Operator (${editingOrg.nama})` : 'Tambah Operator di Vendor'}
              </h3>
              <button
                type="button"
                onClick={() => setOrgModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveOrg} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Vendor Induk</label>
                <select
                  value={orgForm.vendorId}
                  onChange={(e) => setOrgForm({ ...orgForm, vendorId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                  required
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.kode} — {v.nama} ({getServiceMeta(v.tipeLayanan).badge})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Operator (Pembawa Orang) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={orgForm.nama}
                  onChange={(e) => setOrgForm({ ...orgForm, nama: e.target.value })}
                  placeholder="Contoh: Andi Wijaya"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={orgForm.telepon}
                    onChange={(e) => setOrgForm({ ...orgForm, telepon: e.target.value })}
                    placeholder="0812..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Wilayah / Area
                  </label>
                  <input
                    type="text"
                    value={orgForm.wilayah}
                    onChange={(e) => setOrgForm({ ...orgForm, wilayah: e.target.value })}
                    placeholder="Contoh: Bekasi Barat"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={orgForm.catatan}
                  onChange={(e) => setOrgForm({ ...orgForm, catatan: e.target.value })}
                  placeholder="Contoh: Koordinator lapangan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOrgModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                >
                  {editingOrg ? 'Simpan Perubahan' : 'Simpan Operator'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
