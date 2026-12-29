import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Banknote,
  Layers,
  ArrowUpRight,
  AlertCircle,
  TrendingUp,
  Users,
  Calendar,
  Store,
  Clock,
  PackageCheck,
  BadgeCheck,
  Printer,
  ArrowRight,
  HelpCircle,
} from 'lucide-react';
import { ROLES } from '../data/mockData';
import {
  computePeroranganSummary,
  computeVendorSummary,
  formatRupiah,
  formatTanggalPendek,
  getTodayISO,
  sumCostComponents,
} from '../utils/formatters';
import FinancialCharts from './FinancialCharts';

export default function DashboardView({
  currentUser,
  vendors,
  peroranganList = [],
  participants,
  payments,
  expenses,
  alerts,
  globalVendorId,
  onNavigate,
  onOpenQuickPay,
  onOpenVendorDetail,
}) {
  const [tipeFilter, setTipeFilter] = useState('ALL'); // ALL | Harian | Kolektif
  const [showExplainProfit, setShowExplainProfit] = useState(true);

  const isVendor = currentUser.role === ROLES.VENDOR;
  const today = getTodayISO();
  const thisMonth = today.slice(0, 7);

  const scopedVendors = useMemo(
    () => (globalVendorId === 'ALL' ? vendors : vendors.filter((v) => v.id === globalVendorId)),
    [vendors, globalVendorId]
  );

  const scopedParticipants = useMemo(() => {
    return participants.filter((p) => {
      if (globalVendorId !== 'ALL' && p.vendorId !== globalVendorId) return false;
      if (tipeFilter !== 'ALL' && p.tipeProses !== tipeFilter) return false;
      return true;
    });
  }, [participants, globalVendorId, tipeFilter]);

  const scopedPayments = useMemo(() => {
    return payments.filter((p) => globalVendorId === 'ALL' || p.vendorId === globalVendorId);
  }, [payments, globalVendorId]);

  const scopedExpenses = useMemo(() => {
    if (isVendor) return [];
    return expenses.filter((e) => {
      if (globalVendorId !== 'ALL' && e.vendorId !== globalVendorId) return false;
      if (tipeFilter !== 'ALL' && e.tipeProses !== tipeFilter) return false;
      return true;
    });
  }, [expenses, globalVendorId, tipeFilter, isVendor]);

  // 6 Main KPIs (matching gudang-70.my.id/ + simplified explanations)
  const totalOmset = useMemo(
    () => scopedParticipants.reduce((s, p) => s + (Number(p.tarif) || 0), 0),
    [scopedParticipants]
  );
  const kasFisik = useMemo(
    () => scopedPayments.reduce((s, p) => s + (Number(p.nominal) || 0), 0),
    [scopedPayments]
  );
  const totalBiayaProses = useMemo(
    () => scopedParticipants.reduce((s, p) => s + sumCostComponents(p.costs), 0),
    [scopedParticipants]
  );
  const totalPengeluaran = useMemo(
    () => scopedExpenses.reduce((s, e) => s + (Number(e.nominal) || 0), 0),
    [scopedExpenses]
  );
  const totalPiutang = Math.max(0, totalOmset - kasFisik);
  const totalTitipan = kasFisik > totalOmset ? kasFisik - totalOmset : 0;
  const labaBersihRiil = kasFisik - totalBiayaProses - totalPengeluaran;
  const labaAkrual = totalOmset - totalBiayaProses - totalPengeluaran;

  // Secondary Metrics
  const pesertaHariIni = scopedParticipants.filter((p) => p.tanggalDaftar === today).length;
  const pesertaBulanIni = scopedParticipants.filter((p) => p.tanggalDaftar?.startsWith(thisMonth)).length;
  const notaBulanIni = scopedPayments.filter((p) => p.tanggal?.startsWith(thisMonth)).length;
  const activeVendorsCount = scopedVendors.filter((v) => v.status !== 'nonaktif').length;

  // Status SIM & Status Kartu & Status Bayar
  const simStatus = {
    dalam_proses: scopedParticipants.filter((p) => p.statusSim === 'dalam_proses').length,
    sudah_diambil: scopedParticipants.filter((p) => p.statusSim === 'sudah_diambil').length,
    sudah_diterima: scopedParticipants.filter((p) => p.statusSim === 'sudah_diterima').length,
    belumDicetak: scopedParticipants.filter((p) => p.statusKartu === 'Belum Dicetak').length,
    belumBayar: scopedParticipants.filter((p) => p.statusBayar === 'Belum Bayar').length,
    dp: scopedParticipants.filter((p) => p.statusBayar === 'DP').length,
    lunas: scopedParticipants.filter((p) => p.statusBayar === 'Lunas').length,
  };

  const hMinus1Alerts = alerts.filter((a) => a.meta.code === 'h_minus_1');
  const hMinus1Total = hMinus1Alerts.reduce((s, a) => s + (Number(a.nominalTagihan) || 0), 0);

  const chartOverview = useMemo(
    () => ({
      totalOmset,
      totalUangMasuk: kasFisik,
      kasFisik,
      totalBiayaProses,
      totalPengeluaran,
      totalPiutang,
      totalTitipan,
      labaBersihRiil,
    }),
    [totalOmset, kasFisik, totalBiayaProses, totalPengeluaran, totalPiutang, totalTitipan, labaBersihRiil]
  );

  // Vendor Receivable Summaries
  const vendorDebtRows = useMemo(() => {
    return scopedVendors
      .map((v) => ({
        vendor: v,
        ...computeVendorSummary(v.id, scopedParticipants, scopedPayments),
      }))
      .slice(0, 8);
  }, [scopedVendors, scopedParticipants, scopedPayments]);

  return (
    <div className="space-y-5">
      {/* Header Strip with Process Type Filter & Human-Language Summary */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Selamat datang, {currentUser.nama}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              {isVendor
                ? 'Ringkasan peserta, status SIM, dan posisi pembayaran vendor Anda.'
                : 'Ringkasan Sistem Database Kolektif SIM — dibuat agar langsung dipahami pemilik usaha.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Tipe Proses"
              value={tipeFilter}
              onChange={(e) => setTipeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800"
            >
              <option value="ALL">Semua Tipe Proses</option>
              <option value="Kolektif">Kolektif</option>
              <option value="Harian">Harian</option>
            </select>
          </div>
        </div>

        {/* Plain Language Owner Summary (Anti-Gaptek) */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 sm:p-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <strong className="text-slate-900">Bahasa Sederhana Hari Ini: </strong>
          {isVendor ? (
            <>
              Anda memiliki <strong>{scopedParticipants.length} peserta SIM</strong> dengan total biaya{' '}
              <strong className="tabular-nums">{formatRupiah(totalOmset)}</strong>. Uang yang sudah disetor{' '}
              <strong className="text-emerald-700 tabular-nums">{formatRupiah(kasFisik)}</strong>.{' '}
              {totalPiutang > 0 ? (
                <>
                  Sisa kurang bayar Anda <strong className="text-red-600 tabular-nums">{formatRupiah(totalPiutang)}</strong>.
                </>
              ) : totalTitipan > 0 ? (
                <>
                  Anda memiliki saldo titipan / lebih bayar{' '}
                  <strong className="text-sky-700 tabular-nums">{formatRupiah(totalTitipan)}</strong>.
                </>
              ) : (
                <strong className="text-emerald-700">Semua tagihan sudah lunas.</strong>
              )}
            </>
          ) : (
            <>
              Uang setoran vendor yang sudah masuk ke kas adalah{' '}
              <strong className="text-emerald-700 tabular-nums">{formatRupiah(kasFisik)}</strong>. Setelah dikurangi
              biaya proses SIM (<strong className="tabular-nums">{formatRupiah(totalBiayaProses)}</strong>) dan biaya
              operasional (<strong className="text-red-600 tabular-nums">{formatRupiah(totalPengeluaran)}</strong>),{' '}
              <strong>keuntungan riil di tangan</strong> adalah{' '}
              <strong className={labaBersihRiil >= 0 ? 'text-brand-700 tabular-nums' : 'text-red-600 tabular-nums'}>
                {formatRupiah(labaBersihRiil)}
              </strong>
              . Masih ada tagihan vendor yang belum ditagih sebesar{' '}
              <strong className="text-amber-700 tabular-nums">{formatRupiah(totalPiutang)}</strong>
              {hMinus1Alerts.length > 0
                ? ` (${hMinus1Alerts.length} tagihan jatuh tempo besok senilai ${formatRupiah(hMinus1Total)}).`
                : '.'}
            </>
          )}
        </div>
      </section>

      {/* 6 Main KPI Cards (All preserved from gudang-70 + clear plain captions) */}
      <section className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5`}>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total Omset</span>
            <Wallet className="w-4 h-4 text-brand-600" />
          </div>
          <div className="text-xl font-extrabold text-slate-900 tabular-nums">{formatRupiah(totalOmset)}</div>
          <p className="text-[11px] text-slate-500 mt-1">Nilai tagihan dari {scopedParticipants.length} peserta</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Kas Fisik (Uang Masuk)</span>
            <Banknote className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-emerald-700 tabular-nums">{formatRupiah(kasFisik)}</div>
          <p className="text-[11px] text-slate-500 mt-1">Uang cash/transfer vendor diterima</p>
        </div>

        {!isVendor && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total Biaya Proses</span>
              <Layers className="w-4 h-4 text-slate-500" />
            </div>
            <div className="text-xl font-extrabold text-slate-800 tabular-nums">{formatRupiah(totalBiayaProses)}</div>
            <p className="text-[11px] text-slate-500 mt-1">Dibayar ke pihak ke-3 (11 komponen)</p>
          </div>
        )}

        {!isVendor && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Total Pengeluaran</span>
              <ArrowUpRight className="w-4 h-4 text-red-600" />
            </div>
            <div className="text-xl font-extrabold text-red-600 tabular-nums">{formatRupiah(totalPengeluaran)}</div>
            <p className="text-[11px] text-slate-500 mt-1">Beban operasional kantor &amp; staf</p>
          </div>
        )}

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
              {totalTitipan > 0 ? 'Titipan Lebih Bayar' : 'Total Piutang'}
            </span>
            <AlertCircle className={`w-4 h-4 ${totalTitipan > 0 ? 'text-sky-600' : 'text-amber-600'}`} />
          </div>
          <div
            className={`text-xl font-extrabold tabular-nums ${
              totalTitipan > 0 ? 'text-sky-700' : totalPiutang > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatRupiah(totalTitipan > 0 ? totalTitipan : totalPiutang)}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {totalTitipan > 0 ? 'Saldo titipan vendor untuk peserta berikut' : 'Omset dikurangi uang yang sudah masuk'}
          </p>
        </div>

        {!isVendor && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Laba Bersih (Riil)</span>
              <TrendingUp className="w-4 h-4 text-brand-600" />
            </div>
            <div
              className={`text-xl font-extrabold tabular-nums ${
                labaBersihRiil >= 0 ? 'text-brand-700' : 'text-red-600'
              }`}
            >
              {formatRupiah(labaBersihRiil)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Kas Masuk − Biaya Proses − Pengeluaran</p>
          </div>
        )}
      </section>

      {/* Cara Membaca Laba (Owner-friendly explainer from gudang-70) */}
      {!isVendor && (
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 mb-2">
            <button
              type="button"
              onClick={() => setShowExplainProfit((v) => !v)}
              className="flex items-center gap-2 text-sm font-bold text-slate-900"
            >
              <HelpCircle className="w-4 h-4 text-brand-600" />
              <span>Cara Membaca Laba (Agar Tidak Bingung)</span>
            </button>
            <span className="text-xs text-slate-400">{showExplainProfit ? 'Sembunyikan' : 'Tampilkan'}</span>
          </div>
          {showExplainProfit && (
            <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-600 pt-1">
              <div className="rounded-xl bg-brand-50/60 border border-brand-200/70 p-3.5">
                <div className="font-bold text-brand-900 mb-1">
                  1. Laba Bersih Riil (Basis Kas):{' '}
                  <span className="tabular-nums">{formatRupiah(labaBersihRiil)}</span>
                </div>
                <p>
                  Ini adalah <strong>uang nyata yang benar-benar ada</strong> setelah seluruh uang cash yang sudah
                  diterima dikurangi biaya proses dan pengeluaran kantor.
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                <div className="font-bold text-slate-900 mb-1">
                  2. Laba Akrual (Target Omset):{' '}
                  <span className="tabular-nums">{formatRupiah(labaAkrual)}</span>
                </div>
                <p>
                  Ini adalah <strong>potensi keuntungan jika seluruh vendor sudah melunasi tagihan</strong>. Selisihnya
                  sebesar <strong className="tabular-nums">{formatRupiah(Math.max(0, labaAkrual - labaBersihRiil))}</strong>{' '}
                  adalah piutang yang masih belum masuk.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 4 Secondary Metric Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Peserta Hari Ini</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{pesertaHariIni}</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Peserta Bulan Ini</span>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {pesertaBulanIni} <span className="text-xs font-medium text-slate-400">({notaBulanIni} nota)</span>
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{isVendor ? 'Setoran Bulan Ini' : 'Laba Bulan Ini (Akrual)'}</span>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatRupiah(isVendor ? kasFisik : labaAkrual)}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Vendor Aktif</span>
            <Store className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{activeVendorsCount}</div>
        </div>
      </section>

      {/* Diagram Keuangan (Exact Nominals, Tidak Digenapkan) */}
      <FinancialCharts
        isVendor={isVendor}
        overview={chartOverview}
        vendorSummaries={vendorDebtRows}
        participants={scopedParticipants}
        payments={scopedPayments}
        expenses={scopedExpenses}
        vendors={scopedVendors}
      />

      {/* Status Proses & Status SIM */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Status SIM &amp; Pembayaran Peserta</h3>
            <button
              type="button"
              onClick={() => onNavigate('peserta')}
              className="text-xs font-semibold text-brand-600 hover:underline flex items-center gap-1"
            >
              <span>Kelola</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onNavigate('peserta', { statusSim: 'dalam_proses' })}
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-left hover:bg-amber-50"
            >
              <Clock className="w-4 h-4 text-amber-600 mb-1" />
              <div className="text-lg font-extrabold text-amber-800 tabular-nums">{simStatus.dalam_proses}</div>
              <div className="text-[11px] font-semibold text-amber-900">Dalam Proses</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('peserta', { statusSim: 'sudah_diambil' })}
              className="rounded-xl border border-sky-200 bg-sky-50/70 p-2.5 text-left hover:bg-sky-50"
            >
              <PackageCheck className="w-4 h-4 text-sky-600 mb-1" />
              <div className="text-lg font-extrabold text-sky-800 tabular-nums">{simStatus.sudah_diambil}</div>
              <div className="text-[11px] font-semibold text-sky-900">Sudah Diambil</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('peserta', { statusSim: 'sudah_diterima' })}
              className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-left hover:bg-emerald-50"
            >
              <BadgeCheck className="w-4 h-4 text-emerald-600 mb-1" />
              <div className="text-lg font-extrabold text-emerald-800 tabular-nums">{simStatus.sudah_diterima}</div>
              <div className="text-[11px] font-semibold text-emerald-900">Sudah Diterima</div>
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-semibold text-slate-700">
              <Printer className="w-4 h-4 text-slate-500" />
              <span>Kartu Belum Dicetak</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('peserta', { statusKartu: 'Belum Dicetak' })}
              className="font-extrabold text-brand-700 hover:underline tabular-nums"
            >
              {simStatus.belumDicetak} peserta →
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('pemasukan')}
              className="rounded-xl border border-red-200 bg-red-50/60 p-2.5 text-center"
            >
              <div className="text-base font-extrabold text-red-700 tabular-nums">{simStatus.belumBayar}</div>
              <div className="text-[11px] font-semibold text-red-800">Belum Bayar</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pemasukan')}
              className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 text-center"
            >
              <div className="text-base font-extrabold text-amber-700 tabular-nums">{simStatus.dp}</div>
              <div className="text-[11px] font-semibold text-amber-800">DP</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('pemasukan')}
              className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 text-center"
            >
              <div className="text-base font-extrabold text-emerald-700 tabular-nums">{simStatus.lunas}</div>
              <div className="text-[11px] font-semibold text-emerald-800">Lunas</div>
            </button>
          </div>
      </section>

      {/* Ringkasan Alur Proses & Aksi Cepat (from gudang-70) */}
      {!isVendor && (
        <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">Ringkasan Alur Proses &amp; Aksi Cepat</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('peserta', { openAdd: true })}
                className="px-3 py-1.5 rounded-xl bg-brand-600 text-white text-xs font-bold"
              >
                + Tambah Registrasi
              </button>
              <button
                type="button"
                onClick={() => onNavigate('pengeluaran')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                Catat Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => onNavigate('laporan_keuangan')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                Laporan Keuangan
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {[
              { title: '1. Master Tarif', desc: 'Atur harga & 11 komponen biaya', page: currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT ? 'tarif' : 'peserta' },
              { title: '2. Data Peserta', desc: 'Input SIM anti-duplikat & cetak', page: 'peserta' },
              { title: '3. Pemasukan', desc: 'Otomatis tercatat per peserta', page: 'pemasukan' },
              { title: '4. Setoran Vendor', desc: 'Terima DP, cicilan & pelunasan', page: 'pembayaran' },
            ].map((step) => (
              <button
                key={step.title}
                type="button"
                onClick={() => onNavigate(step.page)}
                className="rounded-xl border border-slate-200 hover:border-brand-500 p-3 text-left transition-colors"
              >
                <div className="font-bold text-slate-900">{step.title}</div>
                <div className="text-slate-500 mt-0.5">{step.desc}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 3 Summary Tables (from gudang-70) */}
      <section className="grid lg:grid-cols-3 gap-4">
        {/* Table 1: Rangkuman Hutang per Vendor */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900">Rangkuman Hutang per Vendor</h3>
              <button
                type="button"
                onClick={() => onNavigate('piutang')}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                Lihat semua
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 text-left">
                    <th className="py-2">Vendor</th>
                    <th className="py-2 text-right">Tagihan</th>
                    <th className="py-2 text-right">Dibayar</th>
                    <th className="py-2 text-right">Sisa / Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendorDebtRows.map((row) => {
                    const ops = peroranganList
                      .filter((o) => o.vendorId === row.vendor.id)
                      .map((o) => ({ op: o, ...computePeroranganSummary(o.id, participants, payments) }));
                    return (
                    <tr key={row.vendor.id} className="hover:bg-slate-50">
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => onOpenVendorDetail(row.vendor.id)}
                          className="font-bold text-brand-700 hover:underline"
                        >
                          {row.vendor.kode}
                        </button>
                        {ops.length > 0 && (
                          <div className="text-[10px] text-slate-400">
                            {ops.map((x) => x.op.nama).join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2 text-right tabular-nums">{formatRupiah(row.totalTagihan)}</td>
                      <td className="py-2 text-right text-emerald-700 font-semibold tabular-nums">
                        {formatRupiah(row.totalSetoran)}
                      </td>
                      <td className="py-2 text-right tabular-nums font-bold">
                        {row.kurangBayar > 0 ? (
                          <span className="text-red-600">{formatRupiah(row.kurangBayar)}</span>
                        ) : row.lebihBayar > 0 ? (
                          <span className="text-sky-700">Titipan {formatRupiah(row.lebihBayar)}</span>
                        ) : (
                          <span className="text-emerald-700">Lunas</span>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Table 2: Pembayaran Vendor Terbaru */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">Pembayaran Vendor Terbaru</h3>
            <button
              type="button"
              onClick={() => onNavigate('pembayaran')}
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              Semua
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {scopedPayments.slice(0, 6).map((p) => {
              const v = vendors.find((ven) => ven.id === p.vendorId);
              const op = p.peroranganId ? peroranganList.find((o) => o.id === p.peroranganId) : null;
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">
                      {v?.kode || p.vendorId}
                      {op ? ` · ${op.nama}` : ''} · {p.jenis}
                    </div>
                    <div className="text-slate-400">{formatTanggalPendek(p.tanggal)}</div>
                  </div>
                  <div className="font-extrabold text-emerald-600 tabular-nums">{formatRupiah(p.nominal)}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Table 3: Pemasukan Terbaru */}
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-900">Pemasukan Terbaru (Peserta)</h3>
            <button
              type="button"
              onClick={() => onNavigate('pemasukan')}
              className="text-xs font-semibold text-brand-600 hover:underline"
            >
              Semua
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {scopedParticipants.slice(0, 6).map((p) => {
              const net = (Number(p.tarif) || 0) - sumCostComponents(p.costs);
              return (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{p.nama}</div>
                    <div className="text-slate-400">
                      {p.jenisSim} · {p.tipeProses} · {formatTanggalPendek(p.tanggalDaftar)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-slate-900 tabular-nums">{formatRupiah(p.tarif)}</div>
                    <div className="text-[11px] text-emerald-700 font-semibold tabular-nums">
                      Net: {formatRupiah(net)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
