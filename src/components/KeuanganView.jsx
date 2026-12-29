import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  AlertCircle,
  CheckCircle2,
  Plus,
  Users,
  ArrowRight,
  X,
  Clock,
  PackageCheck,
  BadgeCheck,
  Trash2,
} from 'lucide-react';
import { ROLES } from '../data/mockData';
import { computeVendorSummary, formatRupiah, formatTanggalPendek, getTodayISO } from '../utils/formatters';

export default function KeuanganView({
  currentUser,
  vendors,
  participants,
  payments,
  expenses,
  alerts,
  globalVendorId,
  onNavigate,
  onOpenQuickPay,
  onAddExpense,
  onDeleteExpense,
}) {
  const [cashFilterType, setCashFilterType] = useState('ALL'); // ALL | MASUK | KELUAR
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    tanggal: getTodayISO(),
    vendorId: globalVendorId !== 'ALL' ? globalVendorId : 'UMUM',
    kategori: 'Biaya Penerbitan SIM',
    deskripsi: '',
    nominal: '',
  });

  const isVendor = currentUser.role === ROLES.VENDOR;
  const isSuperAdmin =
    currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;

  const scopedVendors = useMemo(() => {
    if (globalVendorId === 'ALL') return vendors;
    return vendors.filter((v) => v.id === globalVendorId);
  }, [vendors, globalVendorId]);

  const scopedParticipants = useMemo(() => {
    if (globalVendorId === 'ALL') return participants;
    return participants.filter((p) => p.vendorId === globalVendorId);
  }, [participants, globalVendorId]);

  const scopedPayments = useMemo(() => {
    if (globalVendorId === 'ALL') return payments;
    return payments.filter((p) => p.vendorId === globalVendorId);
  }, [payments, globalVendorId]);

  const scopedExpenses = useMemo(() => {
    if (isVendor) return [];
    if (globalVendorId === 'ALL') return expenses;
    return expenses.filter((e) => e.vendorId === globalVendorId);
  }, [expenses, globalVendorId, isVendor]);

  const totalUangMasuk = useMemo(
    () => scopedPayments.reduce((sum, p) => sum + (Number(p.nominal) || 0), 0),
    [scopedPayments]
  );

  const totalUangKeluar = useMemo(
    () => scopedExpenses.reduce((sum, e) => sum + (Number(e.nominal) || 0), 0),
    [scopedExpenses]
  );

  const sisaKasBersih = totalUangMasuk - totalUangKeluar;

  const vendorSummaries = useMemo(() => {
    return scopedVendors.map((v) => ({
      vendor: v,
      ...computeVendorSummary(v.id, participants, payments),
    }));
  }, [scopedVendors, participants, payments]);

  const totalTagihanPeserta = useMemo(
    () => vendorSummaries.reduce((sum, item) => sum + item.totalTagihan, 0),
    [vendorSummaries]
  );

  const totalKurangBayar = useMemo(
    () => vendorSummaries.reduce((sum, item) => sum + item.kurangBayar, 0),
    [vendorSummaries]
  );

  const totalLebihBayar = useMemo(
    () => vendorSummaries.reduce((sum, item) => sum + item.lebihBayar, 0),
    [vendorSummaries]
  );

  const statusCounts = useMemo(() => {
    return {
      total: scopedParticipants.length,
      dalam_proses: scopedParticipants.filter((p) => p.statusSim === 'dalam_proses').length,
      sudah_diambil: scopedParticipants.filter((p) => p.statusSim === 'sudah_diambil').length,
      sudah_diterima: scopedParticipants.filter((p) => p.statusSim === 'sudah_diterima').length,
    };
  }, [scopedParticipants]);

  const hMinus1Count = alerts.filter((a) => a.meta.code === 'h_minus_1').length;
  const hMinus1Total = alerts
    .filter((a) => a.meta.code === 'h_minus_1')
    .reduce((sum, a) => sum + (Number(a.nominalTagihan) || 0), 0);

  // Combined simplified cashflow list
  const cashMutations = useMemo(() => {
    const masukList = scopedPayments.map((p) => {
      const v = vendors.find((ven) => ven.id === p.vendorId);
      return {
        id: p.id,
        tipe: 'MASUK',
        tanggal: p.tanggal,
        judul: `Setoran ${v ? `${v.kode} (${v.nama})` : p.vendorId}`,
        subjudul: `${p.jenis} · ${p.metode}${p.keterangan && p.keterangan !== '-' ? ` · ${p.keterangan}` : ''}`,
        nominal: p.nominal,
        raw: p,
      };
    });

    const keluarList = scopedExpenses.map((e) => {
      const v = vendors.find((ven) => ven.id === e.vendorId);
      return {
        id: e.id,
        tipe: 'KELUAR',
        tanggal: e.tanggal,
        judul: e.kategori,
        subjudul: `${v ? `${v.kode} · ` : e.vendorId === 'UMUM' ? 'Operasional Umum · ' : ''}${e.deskripsi}`,
        nominal: e.nominal,
        raw: e,
      };
    });

    return [...masukList, ...keluarList]
      .filter((item) => cashFilterType === 'ALL' || item.tipe === cashFilterType)
      .sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : 0));
  }, [scopedPayments, scopedExpenses, vendors, cashFilterType]);

  const maxFlow = Math.max(totalUangMasuk, totalUangKeluar, 1);
  const masukPct = Math.round((totalUangMasuk / maxFlow) * 100);
  const keluarPct = Math.round((totalUangKeluar / maxFlow) * 100);

  const handleSaveExpense = (e) => {
    e.preventDefault();
    const numeric = Number(String(expForm.nominal).replace(/\D/g, ''));
    if (!numeric || !expForm.deskripsi.trim()) return;
    onAddExpense({
      tanggal: expForm.tanggal,
      vendorId: expForm.vendorId,
      kategori: expForm.kategori,
      deskripsi: expForm.deskripsi.trim(),
      nominal: numeric,
    });
    setExpForm({
      tanggal: getTodayISO(),
      vendorId: globalVendorId !== 'ALL' ? globalVendorId : 'UMUM',
      kategori: 'Biaya Penerbitan SIM',
      deskripsi: '',
      nominal: '',
    });
    setExpenseModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Plain-Language Executive Summary (For Non-Tech / Gaptek Business Owners) */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {isVendor ? 'Ringkasan Tagihan & Status SIM Anda' : 'Kesimpulan Keuangan Hari Ini (Bahasa Sederhana)'}
            </h2>
            {isVendor ? (
              <p className="text-sm text-slate-600 leading-relaxed">
                Dari total <strong>{statusCounts.total} peserta SIM</strong> milik Anda (nilai tagihan{' '}
                <strong className="text-slate-900 tabular-nums">{formatRupiah(totalTagihanPeserta)}</strong>), Anda sudah
                menyetor <strong className="text-emerald-700 tabular-nums">{formatRupiah(totalUangMasuk)}</strong>.{' '}
                {totalKurangBayar > 0 ? (
                  <>
                    Sisa yang perlu dilunasi adalah{' '}
                    <strong className="text-red-600 tabular-nums">{formatRupiah(totalKurangBayar)}</strong>.
                  </>
                ) : totalLebihBayar > 0 ? (
                  <>
                    Anda memiliki saldo titipan / lebih bayar sebesar{' '}
                    <strong className="text-sky-700 tabular-nums">{formatRupiah(totalLebihBayar)}</strong>.
                  </>
                ) : (
                  <strong className="text-emerald-700">Semua tagihan sudah lunas.</strong>
                )}
              </p>
            ) : (
              <p className="text-sm text-slate-600 leading-relaxed">
                Total uang masuk dari setoran vendor adalah{' '}
                <strong className="text-emerald-700 tabular-nums">{formatRupiah(totalUangMasuk)}</strong> dan uang keluar
                untuk biaya proses/operasional sebesar{' '}
                <strong className="text-red-600 tabular-nums">{formatRupiah(totalUangKeluar)}</strong>, sehingga{' '}
                <strong>sisa kas bersih saat ini</strong> adalah{' '}
                <strong className="text-brand-700 tabular-nums">{formatRupiah(sisaKasBersih)}</strong>.{' '}
                {totalKurangBayar > 0 && (
                  <>
                    Masih ada{' '}
                    <strong className="text-amber-700 tabular-nums">{formatRupiah(totalKurangBayar)}</strong> yang belum
                    disetor oleh vendor
                    {hMinus1Count > 0 ? (
                      <>
                        {' '}
                        (termasuk <strong>{hMinus1Count} tagihan jatuh tempo besok H-1</strong> senilai{' '}
                        <strong className="tabular-nums">{formatRupiah(hMinus1Total)}</strong>).
                      </>
                    ) : (
                      '.'
                    )}
                  </>
                )}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isVendor && (
              <button
                type="button"
                onClick={() => onOpenQuickPay(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Catat Uang Masuk</span>
              </button>
            )}
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setExpenseModalOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold flex items-center gap-1.5"
              >
                <ArrowUpRight className="w-4 h-4 text-red-600" />
                <span>Catat Uang Keluar</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 4 Easy-to-Understand Financial Cards */}
      <section className={`grid grid-cols-1 sm:grid-cols-2 ${isVendor ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4`}>
        {/* Card 1: Uang Masuk */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {isVendor ? 'Total Sudah Disetor' : 'Total Uang Masuk'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums">{formatRupiah(totalUangMasuk)}</div>
          <p className="text-xs text-slate-500 mt-1.5">
            Dari {scopedPayments.length} kali setoran (DP, cicilan, &amp; pelunasan).
          </p>
        </div>

        {/* Card 2: Uang Keluar (hidden from vendor role) */}
        {!isVendor && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Uang Keluar</span>
              <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-red-600 tabular-nums">{formatRupiah(totalUangKeluar)}</div>
            <p className="text-xs text-slate-500 mt-1.5">
              Biaya penerbitan SIM &amp; operasional ({scopedExpenses.length} catatan).
            </p>
          </div>
        )}

        {/* Card 3: Sisa Kas Bersih / Total Tagihan Peserta */}
        {!isVendor ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Sisa Kas Bersih</span>
              <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div
              className={`text-2xl font-extrabold tabular-nums ${
                sisaKasBersih >= 0 ? 'text-brand-700' : 'text-red-600'
              }`}
            >
              {formatRupiah(sisaKasBersih)}
            </div>
            <p className="text-xs text-slate-500 mt-1.5">Uang masuk dikurangi uang keluar. Saldo bersih tersedia.</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Total Biaya Peserta</span>
              <div className="w-8 h-8 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatRupiah(totalTagihanPeserta)}
            </div>
            <p className="text-xs text-slate-500 mt-1.5">Total tarif dari {statusCounts.total} peserta SIM terdaftar.</p>
          </div>
        )}

        {/* Card 4: Belum Dibayar Vendor */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              {isVendor ? 'Sisa Tagihan Anda' : 'Belum Dibayar Vendor'}
            </span>
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                totalKurangBayar > 0 ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
              }`}
            >
              {totalKurangBayar > 0 ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            </div>
          </div>
          <div
            className={`text-2xl font-extrabold tabular-nums ${
              totalKurangBayar > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatRupiah(totalKurangBayar)}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            {totalLebihBayar > 0
              ? `Ada saldo titipan / lebih bayar ${formatRupiah(totalLebihBayar)}`
              : 'Uang tagihan peserta yang masih perlu dilunasi.'}
          </p>
        </div>
      </section>

      {/* Visual Progress: Status SIM + Perbandingan Kas */}
      <section className="grid lg:grid-cols-12 gap-4">
        {/* Status SIM 3 Tahap */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Progres Status SIM Peserta</h3>
              <button
                type="button"
                onClick={() => onNavigate('peserta')}
                className="text-xs font-semibold text-brand-600 hover:underline flex items-center gap-1"
              >
                <span>Buka Peserta</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('peserta', { statusSim: 'dalam_proses' })}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 hover:bg-amber-50 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">1. Dalam Proses</span>
                    <span className="block text-[11px] text-slate-500">Sedang diproses penerbitan</span>
                  </span>
                </span>
                <span className="text-lg font-extrabold text-amber-700 tabular-nums">
                  {statusCounts.dalam_proses}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('peserta', { statusSim: 'sudah_diambil' })}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-sky-50/70 border border-sky-200/80 hover:bg-sky-50 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5">
                  <PackageCheck className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">2. Sudah Diambil</span>
                    <span className="block text-[11px] text-slate-500">SIM tercetak, siap diserahkan</span>
                  </span>
                </span>
                <span className="text-lg font-extrabold text-sky-700 tabular-nums">
                  {statusCounts.sudah_diambil}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('peserta', { statusSim: 'sudah_diterima' })}
                className="w-full flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 hover:bg-emerald-50 transition-colors text-left"
              >
                <span className="flex items-center gap-2.5">
                  <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    <span className="block text-xs font-bold text-slate-900">3. Sudah Diterima</span>
                    <span className="block text-[11px] text-slate-500">Diterima peserta / vendor</span>
                  </span>
                </span>
                <span className="text-lg font-extrabold text-emerald-700 tabular-nums">
                  {statusCounts.sudah_diterima}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Posisi Keuangan Per Vendor (Easy-to-Read Bars) */}
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isVendor ? 'Rincian Tagihan Vendor Anda' : 'Kondisi Pembayaran Setiap Vendor'}
              </h3>
              <p className="text-xs text-slate-500">
                Hijau = sudah lunas/titipan, Kuning/Merah = masih ada kurang bayar.
              </p>
            </div>
            {!isVendor && (
              <div className="flex items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Masuk ({masukPct}%)
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  Keluar ({keluarPct}%)
                </span>
              </div>
            )}
          </div>

          {!isVendor && (
            <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span>Perbandingan Uang Masuk vs Uang Keluar</span>
                <span className="tabular-nums text-slate-900">
                  Selisih Bersih: {formatRupiah(sisaKasBersih)}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${masukPct}%` }} />
                </div>
                <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div className="h-full bg-red-500 rounded-full" style={{ width: `${keluarPct}%` }} />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {vendorSummaries.map(({ vendor, totalPeserta, totalTagihan, totalSetoran, kurangBayar, lebihBayar, progressPct }) => (
              <div key={vendor.id} className="rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50/70 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div>
                    <span className="text-sm font-bold text-slate-900">
                      {vendor.kode} — {vendor.nama}
                    </span>
                    <span className="ml-2 text-xs text-slate-500">({totalPeserta} peserta)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {kurangBayar > 0 ? (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 tabular-nums">
                        Kurang Bayar: {formatRupiah(kurangBayar)}
                      </span>
                    ) : lebihBayar > 0 ? (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200 tabular-nums">
                        Titipan / Lebih Bayar: {formatRupiah(lebihBayar)}
                      </span>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Lunas
                      </span>
                    )}
                    {!isVendor && kurangBayar > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenQuickPay({
                            vendorId: vendor.id,
                            nominal: kurangBayar,
                            jenis: 'Pelunasan',
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold"
                      >
                        Bayar
                      </button>
                    )}
                  </div>
                </div>

                <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-1.5">
                  <div
                    className={`h-full rounded-full transition-all ${
                      kurangBayar === 0 ? 'bg-emerald-500' : progressPct >= 60 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>Sudah setor: {formatRupiah(totalSetoran)}</span>
                  <span>Total tagihan peserta: {formatRupiah(totalTagihan)} ({progressPct}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Simple Cash Flow History */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isVendor ? 'Riwayat Setoran Anda' : 'Catatan Uang Masuk & Keluar (Terbaru)'}
            </h3>
            <p className="text-xs text-slate-500">
              Ditampilkan sederhana agar langsung terlihat sumber uang masuk dan tujuan uang keluar.
            </p>
          </div>
          {!isVendor && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
              {[
                { id: 'ALL', label: 'Semua' },
                { id: 'MASUK', label: '+ Uang Masuk' },
                { id: 'KELUAR', label: '- Uang Keluar' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCashFilterType(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    cashFilterType === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {cashMutations.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Belum ada transaksi pada filter ini.
            </div>
          ) : (
            cashMutations.slice(0, 10).map((item) => (
              <div key={`${item.tipe}-${item.id}`} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      item.tipe === 'MASUK' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                    }`}
                  >
                    {item.tipe === 'MASUK' ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">{item.judul}</div>
                    <div className="text-xs text-slate-500 truncate">{item.subjudul}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{formatTanggalPendek(item.tanggal)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      item.tipe === 'MASUK' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {item.tipe === 'MASUK' ? '+' : '-'} {formatRupiah(item.nominal)}
                  </span>
                  {item.tipe === 'KELUAR' && isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(item.id)}
                      title="Hapus catatan pengeluaran"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Modal: Catat Uang Keluar (Super Admin & Admin) */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Catat Uang Keluar (Pengeluaran)</h3>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveExpense} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={expForm.tanggal}
                    onChange={(e) => setExpForm({ ...expForm, tanggal: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Terkait Vendor</label>
                  <select
                    value={expForm.vendorId}
                    onChange={(e) => setExpForm({ ...expForm, vendorId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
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
                <label className="block text-xs font-semibold text-slate-600 mb-1">Kategori</label>
                <select
                  value={expForm.kategori}
                  onChange={(e) => setExpForm({ ...expForm, kategori: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="Biaya Penerbitan SIM">Biaya Penerbitan SIM</option>
                  <option value="Operasional Kantor">Operasional Kantor</option>
                  <option value="Kurir & Pengiriman Kartu">Kurir &amp; Pengiriman Kartu</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  placeholder="Contoh: 500000"
                  value={expForm.nominal}
                  onChange={(e) => setExpForm({ ...expForm, nominal: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Untuk Keperluan Apa?</label>
                <input
                  type="text"
                  placeholder="Contoh: Cetak kartu & berkas gelombang Desember"
                  value={expForm.deskripsi}
                  onChange={(e) => setExpForm({ ...expForm, deskripsi: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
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
