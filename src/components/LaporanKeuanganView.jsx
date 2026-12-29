import React, { useMemo, useState } from 'react';
import {
  Printer,
  FileSpreadsheet,
  Calendar,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Users,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  Coins,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import { PAYMENT_METHODS, PAYMENT_TYPES, ROLES, SIM_STATUS_OPTIONS } from '../data/mockData';
import {
  addDaysISO,
  computeFinancialOverview,
  computeVendorSummary,
  formatRupiah,
  formatTanggal,
  formatTanggalPendek,
  getTodayISO,
} from '../utils/formatters';
import { exportWorkbookXlsx } from '../utils/exportExcel';

export default function LaporanKeuanganView({
  currentUser,
  vendors,
  peroranganList,
  participants,
  payments,
  expenses,
  globalVendorId,
}) {
  const isVendor = currentUser.role === ROLES.VENDOR;

  const [periodPreset, setPeriodPreset] = useState('ALL'); // ALL | TODAY | WEEK | MONTH | CUSTOM
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState('');
  const [activeTab, setActiveTab] = useState('ringkasan'); // ringkasan | vendor | bukukas

  const applyPreset = (preset) => {
    setPeriodPreset(preset);
    const today = getTodayISO();
    if (preset === 'ALL') {
      setTglDari('');
      setTglSampai('');
    } else if (preset === 'TODAY') {
      setTglDari(today);
      setTglSampai(today);
    } else if (preset === 'WEEK') {
      setTglDari(addDaysISO(-6));
      setTglSampai(today);
    } else if (preset === 'MONTH') {
      setTglDari(`${today.slice(0, 7)}-01`);
      setTglSampai(today);
    }
  };

  const handleDateChange = (field, val) => {
    setPeriodPreset('CUSTOM');
    if (field === 'dari') setTglDari(val);
    else setTglSampai(val);
  };

  const inRange = (dateStr) => {
    if (tglDari && dateStr < tglDari) return false;
    if (tglSampai && dateStr > tglSampai) return false;
    return true;
  };

  const scopedVendors = useMemo(() => {
    if (globalVendorId === 'ALL') return vendors;
    return vendors.filter((v) => v.id === globalVendorId);
  }, [vendors, globalVendorId]);

  const activeVendorObj = useMemo(
    () => (globalVendorId === 'ALL' ? null : vendors.find((v) => v.id === globalVendorId)),
    [vendors, globalVendorId]
  );

  const filteredParticipants = useMemo(() => {
    return participants.filter((p) => {
      if (globalVendorId !== 'ALL' && p.vendorId !== globalVendorId) return false;
      if (!inRange(p.tanggalDaftar)) return false;
      return true;
    });
  }, [participants, globalVendorId, tglDari, tglSampai]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (globalVendorId !== 'ALL' && p.vendorId !== globalVendorId) return false;
      if (!inRange(p.tanggal)) return false;
      return true;
    });
  }, [payments, globalVendorId, tglDari, tglSampai]);

  const filteredExpenses = useMemo(() => {
    if (isVendor) return [];
    return expenses.filter((e) => {
      if (globalVendorId !== 'ALL' && e.vendorId !== globalVendorId) return false;
      if (!inRange(e.tanggal)) return false;
      return true;
    });
  }, [expenses, globalVendorId, tglDari, tglSampai, isVendor]);

  // Core KPIs for selected period & vendor filter
  const kpis = useMemo(() => {
    const vendorSummaries = scopedVendors.map((v) =>
      computeVendorSummary(v.id, filteredParticipants, filteredPayments)
    );
    const overview = computeFinancialOverview(
      filteredParticipants,
      filteredPayments,
      filteredExpenses,
      vendorSummaries
    );
    return {
      totalPeserta: filteredParticipants.length,
      nilaiTagihanPeserta: overview.totalOmset,
      totalOmset: overview.totalOmset,
      kasFisik: overview.kasFisik,
      totalUangMasuk: overview.totalUangMasuk,
      totalBiayaProses: overview.totalBiayaProses,
      totalPengeluaranOperasional: overview.totalPengeluaranOperasional,
      totalUangKeluar: overview.totalPengeluaran,
      totalPengeluaran: overview.totalPengeluaran,
      kasBersih: overview.kasFisik,
      kurangBayar: overview.totalPiutang,
      totalPiutang: overview.totalPiutang,
      lebihBayar: overview.totalTitipan,
      labaBersihRiil: overview.labaBersihRiil,
    };
  }, [scopedVendors, filteredParticipants, filteredPayments, filteredExpenses]);

  // Breakdown by payment method & payment type
  const paymentBreakdown = useMemo(() => {
    const byMethod = PAYMENT_METHODS.map((m) => {
      const list = filteredPayments.filter((p) => p.metode === m);
      return {
        label: m,
        count: list.length,
        total: list.reduce((s, p) => s + (Number(p.nominal) || 0), 0),
      };
    });
    const byType = PAYMENT_TYPES.map((t) => {
      const list = filteredPayments.filter((p) => p.jenis === t);
      return {
        label: t,
        count: list.length,
        total: list.reduce((s, p) => s + (Number(p.nominal) || 0), 0),
      };
    });
    return { byMethod, byType };
  }, [filteredPayments]);

  // Breakdown by SIM type
  const simBreakdown = useMemo(() => {
    const map = {};
    for (const p of filteredParticipants) {
      if (!map[p.jenisSim]) {
        map[p.jenisSim] = {
          jenisSim: p.jenisSim,
          jumlah: 0,
          totalTarif: 0,
          proses: 0,
          diambil: 0,
          diterima: 0,
        };
      }
      map[p.jenisSim].jumlah += 1;
      map[p.jenisSim].totalTarif += Number(p.tarif) || 0;
      if (p.statusSim === 'dalam_proses') map[p.jenisSim].proses += 1;
      if (p.statusSim === 'sudah_diambil') map[p.jenisSim].diambil += 1;
      if (p.statusSim === 'sudah_diterima') map[p.jenisSim].diterima += 1;
    }
    return Object.values(map).sort((a, b) => b.jumlah - a.jumlah);
  }, [filteredParticipants]);

  // Hierarchical Vendor + Perorangan report rows (respecting period & globalVendorId)
  const vendorReportRows = useMemo(() => {
    return scopedVendors.map((v) => {
      const vParticipants = filteredParticipants.filter((p) => p.vendorId === v.id);
      const vPayments = filteredPayments.filter((p) => p.vendorId === v.id);
      const vOrgs = peroranganList.filter((o) => o.vendorId === v.id);

      const totalTagihan = vParticipants.reduce((s, p) => s + (Number(p.tarif) || 0), 0);
      const totalSetor = vPayments.reduce((s, p) => s + (Number(p.nominal) || 0), 0);
      const diff = totalTagihan - totalSetor;

      const orgRows = vOrgs.map((org) => {
        const orgParticipants = vParticipants.filter((p) => p.peroranganId === org.id);
        const simMap = {};
        for (const p of orgParticipants) {
          simMap[p.jenisSim] = (simMap[p.jenisSim] || 0) + 1;
        }
        const simLabel = Object.entries(simMap)
          .map(([k, n]) => `${k}: ${n}`)
          .join(', ');

        return {
          ...org,
          jumlahOrang: orgParticipants.length,
          totalTagihan: orgParticipants.reduce((s, p) => s + (Number(p.tarif) || 0), 0),
          proses: orgParticipants.filter((p) => p.statusSim === 'dalam_proses').length,
          diambil: orgParticipants.filter((p) => p.statusSim === 'sudah_diambil').length,
          diterima: orgParticipants.filter((p) => p.statusSim === 'sudah_diterima').length,
          simLabel: simLabel || '-',
        };
      });

      const validOrgIds = new Set(vOrgs.map((o) => o.id));
      const directList = vParticipants.filter((p) => !p.peroranganId || !validOrgIds.has(p.peroranganId));

      return {
        vendor: v,
        totalPerorangan: vOrgs.length,
        totalPeserta: vParticipants.length,
        totalTagihan,
        totalSetor,
        kurangBayar: diff > 0 ? diff : 0,
        lebihBayar: diff < 0 ? Math.abs(diff) : 0,
        orgRows,
        directCount: directList.length,
        directTagihan: directList.reduce((s, p) => s + (Number(p.tarif) || 0), 0),
      };
    });
  }, [scopedVendors, filteredParticipants, filteredPayments, peroranganList]);

  // Chronological Cashbook Ledger with running balance
  const ledgerRows = useMemo(() => {
    const entries = [
      ...filteredPayments.map((p) => {
        const v = vendors.find((ven) => ven.id === p.vendorId);
        const org = peroranganList.find((o) => o.id === p.peroranganId);
        return {
          id: `in-${p.id}`,
          tanggal: p.tanggal,
          kode: p.noPembayaran,
          vendorLabel: v ? `${v.kode} — ${v.nama}` : p.vendorId,
          kategori: `${p.jenis} (${p.metode})`,
          keterangan: `${org ? `Via ${org.nama} · ` : ''}${p.keterangan && p.keterangan !== '-' ? p.keterangan : 'Setoran vendor'}`,
          masuk: Number(p.nominal) || 0,
          keluar: 0,
        };
      }),
      ...filteredExpenses.map((e) => {
        const v = vendors.find((ven) => ven.id === e.vendorId);
        return {
          id: `out-${e.id}`,
          tanggal: e.tanggal,
          kode: 'KELUAR',
          vendorLabel: v ? `${v.kode} — ${v.nama}` : e.vendorId === 'UMUM' ? 'Operasional Umum' : e.vendorId,
          kategori: e.kategori,
          keterangan: e.deskripsi,
          masuk: 0,
          keluar: Number(e.nominal) || 0,
        };
      }),
    ].sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.kode.localeCompare(b.kode));

    let running = 0;
    return entries.map((row) => {
      running += row.masuk - row.keluar;
      return { ...row, saldo: running };
    });
  }, [filteredPayments, filteredExpenses, vendors, peroranganList]);

  const periodLabel = useMemo(() => {
    if (!tglDari && !tglSampai) return 'Semua Periode';
    if (tglDari && tglSampai) return `${formatTanggal(tglDari)} s/d ${formatTanggal(tglSampai)}`;
    if (tglDari) return `Mulai ${formatTanggal(tglDari)}`;
    return `Sampai ${formatTanggal(tglSampai)}`;
  }, [tglDari, tglSampai]);

  const vendorScopeLabel = activeVendorObj
    ? `${activeVendorObj.kode} — ${activeVendorObj.nama}`
    : 'Semua Vendor (Keseluruhan)';

  const handlePrintPdf = () => {
    document.body.classList.add('print-report');
    const cleanup = () => {
      document.body.classList.remove('print-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1000);
    }, 60);
  };

  const handleExportExcel = () => {
    const cTitle = (v) => ({ v, s: 1 });
    const cSub = (v) => ({ v, s: 2 });
    const cHead = (v) => ({ v, s: 3 });
    const cTxt = (v) => ({ v, s: 4 });
    const cRp = (v) => ({ v: Number(v) || 0, s: 5, t: 'n' });
    const cInt = (v) => ({ v: Number(v) || 0, s: 6, t: 'n' });
    const cTotL = (v) => ({ v, s: 7 });
    const cTotRp = (v) => ({ v: Number(v) || 0, s: 8, t: 'n' });
    const cTotInt = (v) => ({ v: Number(v) || 0, s: 8, t: 'n' });
    const cSec = (v) => ({ v, s: 9 });
    const cGrpL = (v) => ({ v, s: 10 });
    const cGrpRp = (v) => ({ v: Number(v) || 0, s: 11, t: 'n' });

    // Sheet 1: Ringkasan Keuangan
    const sheet1Rows = [
      [cTitle('LAPORAN KEUANGAN GUDANG 70 (KOLEKTIF SIM)')],
      [cSub(`Periode: ${periodLabel} | Filter Vendor: ${vendorScopeLabel} | Dicetak: ${formatTanggal(getTodayISO())}`)],
      [],
      [cSec('RINGKASAN KEUANGAN'), cSec('NILAI')],
      [cTxt('Total Peserta SIM'), cInt(kpis.totalPeserta)],
      [cTxt('Total Omset (Nilai Tagihan Peserta SIM) (Rp)'), cRp(kpis.totalOmset)],
      [cTxt('Total Uang Masuk / Setoran Vendor (Rp)'), cRp(kpis.totalUangMasuk)],
      ...(isVendor
        ? []
        : [
            [cTxt('Kas Fisik (Uang Masuk - Total Pengeluaran) (Rp)'), cRp(kpis.kasFisik)],
            [cTxt('Total Biaya Proses SIM (Rp)'), cRp(kpis.totalBiayaProses)],
            [cTxt('Pengeluaran Operasional Lainnya (Rp)'), cRp(kpis.totalPengeluaranOperasional)],
            [cTxt('Total Pengeluaran (Biaya Proses + Operasional) (Rp)'), cRp(kpis.totalPengeluaran)],
          ]),
      [cTxt('Total Piutang / Kurang Bayar Vendor (Rp)'), cRp(kpis.totalPiutang)],
      [cTxt('Saldo Titipan / Lebih Bayar (Rp)'), cRp(kpis.lebihBayar)],
      ...(isVendor ? [] : [[cTotL('Laba Bersih (RIIL) = Omset - Total Pengeluaran (Rp)'), cTotRp(kpis.labaBersihRiil)]]),
      [],
      [cHead('Metode Pembayaran'), cHead('Jumlah Transaksi'), cHead('Total Nominal (Rp)')],
      ...paymentBreakdown.byMethod.map((m) => [cTxt(m.label), cInt(m.count), cRp(m.total)]),
      [],
      [cHead('Jenis SIM'), cHead('Jumlah Peserta'), cHead('Dalam Proses'), cHead('Sudah Diambil'), cHead('Sudah Diterima'), cHead('Total Nilai Tarif (Rp)')],
      ...simBreakdown.map((s) => [
        cTxt(s.jenisSim),
        cInt(s.jumlah),
        cInt(s.proses),
        cInt(s.diambil),
        cInt(s.diterima),
        cRp(s.totalTarif),
      ]),
    ];

    // Sheet 2: Rekap Vendor & Perorangan
    const sheet2Rows = [
      [cTitle('REKAP VENDOR & PERORANGAN (PEMBAWA PESERTA SIM)')],
      [cSub(`Periode: ${periodLabel} | Filter Vendor: ${vendorScopeLabel}`)],
      [],
      [
        cHead('Vendor'),
        cHead('Perorangan / Pembawa'),
        cHead('No. HP / Wilayah'),
        cHead('Jumlah Orang Buat SIM'),
        cHead('Rincian Jenis SIM'),
        cHead('Proses / Diambil / Diterima'),
        cHead('Total Tagihan SIM (Rp)'),
        cHead('Sudah Setor Vendor (Rp)'),
        cHead('Kurang Bayar Vendor (Rp)'),
      ],
    ];

    for (const vr of vendorReportRows) {
      sheet2Rows.push([
        cGrpL(`${vr.vendor.kode} — ${vr.vendor.nama}`),
        cGrpL(`TOTAL VENDOR (${vr.totalPerorangan} Perorangan)`),
        cGrpL(`PIC: ${vr.vendor.pic || '-'}`),
        cGrpRp(vr.totalPeserta),
        cGrpL('-'),
        cGrpL('-'),
        cGrpRp(vr.totalTagihan),
        cGrpRp(vr.totalSetor),
        cGrpRp(vr.kurangBayar),
      ]);

      for (const org of vr.orgRows) {
        sheet2Rows.push([
          cTxt(vr.vendor.kode),
          cTxt(`  ↳ ${org.nama}`),
          cTxt(`${org.telepon || '-'} / ${org.wilayah || '-'}`),
          cInt(org.jumlahOrang),
          cTxt(org.simLabel),
          cTxt(`${org.proses} / ${org.diambil} / ${org.diterima}`),
          cRp(org.totalTagihan),
          cTxt('-'),
          cTxt('-'),
        ]);
      }

      if (vr.directCount > 0) {
        sheet2Rows.push([
          cTxt(vr.vendor.kode),
          cTxt('  ↳ Langsung via Vendor (Tanpa Perorangan)'),
          cTxt('-'),
          cInt(vr.directCount),
          cTxt('-'),
          cTxt('-'),
          cRp(vr.directTagihan),
          cTxt('-'),
          cTxt('-'),
        ]);
      }
    }

    sheet2Rows.push([
      cTotL('GRAND TOTAL'),
      cTotL(''),
      cTotL(''),
      cTotInt(kpis.totalPeserta),
      cTotL(''),
      cTotL(''),
      cTotRp(kpis.nilaiTagihanPeserta),
      cTotRp(kpis.totalUangMasuk),
      cTotRp(vendorReportRows.reduce((s, r) => s + r.kurangBayar, 0)),
    ]);

    // Sheet 3: Buku Kas (Uang Masuk & Keluar)
    const sheet3Rows = [
      [cTitle('BUKU KAS — ARUS UANG MASUK & KELUAR')],
      [cSub(`Periode: ${periodLabel} | Filter Vendor: ${vendorScopeLabel}`)],
      [],
      [
        cHead('No'),
        cHead('Tanggal'),
        cHead('Kode / Ref'),
        cHead('Vendor / Sumber'),
        cHead('Kategori'),
        cHead('Keterangan'),
        cHead('Uang Masuk (Rp)'),
        cHead('Uang Keluar (Rp)'),
        cHead('Saldo Berjalan (Rp)'),
      ],
      ...ledgerRows.map((row, idx) => [
        cInt(idx + 1),
        cTxt(row.tanggal),
        cTxt(row.kode),
        cTxt(row.vendorLabel),
        cTxt(row.kategori),
        cTxt(row.keterangan),
        cRp(row.masuk),
        cRp(row.keluar),
        cRp(row.saldo),
      ]),
      [
        cTotL('TOTAL'),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(`${ledgerRows.length} transaksi`),
        cTotRp(kpis.totalUangMasuk),
        cTotRp(kpis.totalUangKeluar),
        cTotRp(kpis.kasBersih),
      ],
    ];

    // Sheet 4: Data Peserta SIM
    const sheet4Rows = [
      [cTitle('RINCIAN PESERTA PEMBUAT SIM')],
      [cSub(`Periode: ${periodLabel} | Filter Vendor: ${vendorScopeLabel}`)],
      [],
      [
        cHead('No. Reg'),
        cHead('Tanggal Daftar'),
        cHead('Nama Peserta'),
        cHead('No. HP'),
        cHead('Vendor'),
        cHead('Perorangan / Pembawa'),
        cHead('Jenis SIM'),
        cHead('Status SIM'),
        cHead('Tarif (Rp)'),
      ],
      ...filteredParticipants.map((p) => {
        const v = vendors.find((ven) => ven.id === p.vendorId);
        const org = peroranganList.find((o) => o.id === p.peroranganId);
        const st = SIM_STATUS_OPTIONS.find((s) => s.value === p.statusSim);
        return [
          cTxt(p.noReg),
          cTxt(p.tanggalDaftar),
          cTxt(p.nama),
          cTxt(p.telepon || '-'),
          cTxt(v ? `${v.kode} — ${v.nama}` : p.vendorId),
          cTxt(org ? org.nama : 'Langsung via Vendor'),
          cTxt(p.jenisSim),
          cTxt(st ? st.label : p.statusSim),
          cRp(p.tarif),
        ];
      }),
      [
        cTotL('TOTAL'),
        cTotL(''),
        cTotL(`${filteredParticipants.length} Peserta`),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotRp(kpis.nilaiTagihanPeserta),
      ],
    ];

    const scopeSuffix = globalVendorId === 'ALL' ? 'semua-vendor' : globalVendorId.toLowerCase();
    exportWorkbookXlsx(`laporan-keuangan-gudang70-${scopeSuffix}-${getTodayISO()}.xlsx`, [
      { name: 'Ringkasan Keuangan', rows: sheet1Rows, colWidths: [40, 22, 22, 16, 16, 22] },
      { name: 'Vendor & Perorangan', rows: sheet2Rows, colWidths: [24, 28, 26, 20, 24, 22, 20, 20, 20] },
      { name: 'Buku Kas', rows: sheet3Rows, colWidths: [6, 13, 22, 24, 24, 34, 18, 18, 20] },
      { name: 'Data Peserta SIM', rows: sheet4Rows, colWidths: [13, 14, 24, 16, 22, 24, 14, 16, 18] },
    ]);
  };

  return (
    <div className="space-y-5">
      {/* Header & Export Toolbar */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Laporan Keuangan, Vendor &amp; Perorangan
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Pantau arus kas masuk/keluar, rekap per vendor &amp; perorangan pembawa peserta SIM, lalu cetak PDF atau export Excel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={handlePrintPdf}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / Simpan PDF</span>
            </button>
          </div>
        </div>

        {/* Period Filter Row */}
        <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 mr-1 inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              Periode:
            </span>
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'TODAY', label: 'Hari Ini' },
              { id: 'WEEK', label: '7 Hari' },
              { id: 'MONTH', label: 'Bulan Ini' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  periodPreset === p.id
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Dari Tanggal"
              value={tglDari}
              onChange={(e) => handleDateChange('dari', e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
            />
            <span className="text-xs text-slate-400">s/d</span>
            <input
              type="date"
              aria-label="Sampai Tanggal"
              value={tglSampai}
              onChange={(e) => handleDateChange('sampai', e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
            />
            {(tglDari || tglSampai) && (
              <button
                type="button"
                onClick={() => applyPreset('ALL')}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600"
                title="Reset tanggal"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Screen Preview Section (Hidden during Print because Print has dedicated full multi-section layout) */}
      <div className="space-y-5 no-print">
        {/* KPI Strip */}
        {isVendor ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Peserta SIM</span>
                <Users className="w-4 h-4 text-brand-600" />
              </div>
              <div className="text-xl font-extrabold text-slate-900 tabular-nums">{kpis.totalPeserta} Orang</div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                Total Tagihan: {formatRupiah(kpis.totalOmset)}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Sudah Disetor</span>
                <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xl font-extrabold text-emerald-700 tabular-nums">
                {formatRupiah(kpis.totalUangMasuk)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{filteredPayments.length} kali setoran</div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Sisa Piutang / Tagihan</span>
                {kpis.totalPiutang > 0 ? (
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                )}
              </div>
              <div
                className={`text-xl font-extrabold tabular-nums ${
                  kpis.totalPiutang > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {formatRupiah(kpis.totalPiutang)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {kpis.lebihBayar > 0 ? `Titipan: ${formatRupiah(kpis.lebihBayar)}` : 'Status pelunasan'}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Total Tagihan SIM</span>
                <Wallet className="w-4 h-4 text-brand-600" />
              </div>
              <div className="text-xl font-extrabold text-slate-900 tabular-nums">
                {formatRupiah(kpis.totalOmset)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Periode terpilih</div>
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Total Omset</span>
                <Coins className="w-4 h-4 text-brand-600" />
              </div>
              <div className="text-xl font-extrabold text-slate-900 tabular-nums">
                {formatRupiah(kpis.totalOmset)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Dari {kpis.totalPeserta} peserta SIM</div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Kas Fisik</span>
                <Wallet className="w-4 h-4 text-sky-600" />
              </div>
              <div
                className={`text-xl font-extrabold tabular-nums ${
                  kpis.kasFisik >= 0 ? 'text-brand-700' : 'text-red-600'
                }`}
              >
                {formatRupiah(kpis.kasFisik)}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                Masuk {formatRupiah(kpis.totalUangMasuk)} − Keluar {formatRupiah(kpis.totalPengeluaran)}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Total Biaya Proses</span>
                <Receipt className="w-4 h-4 text-orange-600" />
              </div>
              <div className="text-xl font-extrabold text-orange-700 tabular-nums">
                {formatRupiah(kpis.totalBiayaProses)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Biaya penerbitan &amp; proses SIM</div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Total Pengeluaran</span>
                <ArrowUpRight className="w-4 h-4 text-red-600" />
              </div>
              <div className="text-xl font-extrabold text-red-600 tabular-nums">
                {formatRupiah(kpis.totalPengeluaran)}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                Proses {formatRupiah(kpis.totalBiayaProses)} + Ops {formatRupiah(kpis.totalPengeluaranOperasional)}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-slate-500">Total Piutang</span>
                {kpis.totalPiutang > 0 ? (
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                )}
              </div>
              <div
                className={`text-xl font-extrabold tabular-nums ${
                  kpis.totalPiutang > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {formatRupiah(kpis.totalPiutang)}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                {kpis.lebihBayar > 0
                  ? `Titipan vendor: ${formatRupiah(kpis.lebihBayar)}`
                  : 'Kurang bayar vendor belum lunas'}
              </div>
            </div>

            <div className="rounded-2xl bg-emerald-50/50 border border-emerald-200 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase text-emerald-800">Laba Bersih (RIIL)</span>
                <TrendingUp className="w-4 h-4 text-emerald-700" />
              </div>
              <div
                className={`text-xl font-extrabold tabular-nums ${
                  kpis.labaBersihRiil >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {formatRupiah(kpis.labaBersihRiil)}
              </div>
              <div className="text-xs text-emerald-800/80 mt-1">Omset dikurangi total pengeluaran</div>
            </div>
          </section>
        )}

        {/* Sub-Tabs */}
        <div className="inline-flex flex-wrap rounded-xl bg-white border border-slate-200 p-1 gap-1">
          {[
            { id: 'ringkasan', label: 'Ringkasan & Rekap SIM' },
            { id: 'vendor', label: 'Rekap Vendor & Perorangan' },
            { id: 'bukukas', label: `Buku Kas (${ledgerRows.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors ${
                activeTab === t.id
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Ringkasan & Rekap SIM */}
        {activeTab === 'ringkasan' && (
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">Setoran Masuk per Metode Bayar</h3>
                <div className="space-y-2.5">
                  {paymentBreakdown.byMethod.map((m) => (
                    <div
                      key={m.label}
                      className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-sm"
                    >
                      <div>
                        <div className="font-bold text-slate-800">{m.label}</div>
                        <div className="text-xs text-slate-500">{m.count} transaksi</div>
                      </div>
                      <div className="font-extrabold text-emerald-700 tabular-nums">{formatRupiah(m.total)}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-3">Setoran Masuk per Jenis Pembayaran</h3>
                <div className="space-y-2">
                  {paymentBreakdown.byType.map((t) => (
                    <div key={t.label} className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100">
                      <span className="text-slate-600">
                        {t.label} <span className="text-xs text-slate-400">({t.count}x)</span>
                      </span>
                      <span className="font-bold text-slate-900 tabular-nums">{formatRupiah(t.total)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-1">Rekap Peserta &amp; Omzet per Jenis SIM</h3>
              <p className="text-xs text-slate-500 mb-4">
                Jumlah pembuat SIM dan progres status penerbitan pada periode terpilih.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-3 px-3">Jenis SIM</th>
                      <th className="py-3 px-3 text-right">Peserta</th>
                      <th className="py-3 px-3 text-right">Proses</th>
                      <th className="py-3 px-3 text-right">Diambil</th>
                      <th className="py-3 px-3 text-right">Diterima</th>
                      <th className="py-3 px-3 text-right">Total Tagihan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {simBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          Belum ada peserta SIM pada periode ini.
                        </td>
                      </tr>
                    ) : (
                      simBreakdown.map((s) => (
                        <tr key={s.jenisSim} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 font-bold text-slate-900">{s.jenisSim}</td>
                          <td className="py-3 px-3 text-right font-bold tabular-nums">{s.jumlah}</td>
                          <td className="py-3 px-3 text-right text-amber-700 tabular-nums">{s.proses}</td>
                          <td className="py-3 px-3 text-right text-sky-700 tabular-nums">{s.diambil}</td>
                          <td className="py-3 px-3 text-right text-emerald-700 tabular-nums">{s.diterima}</td>
                          <td className="py-3 px-3 text-right font-extrabold text-slate-900 tabular-nums">
                            {formatRupiah(s.totalTarif)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {simBreakdown.length > 0 && (
                    <tfoot>
                      <tr className="bg-slate-50 border-t border-slate-200 font-bold">
                        <td className="py-3 px-3 text-slate-800">Total</td>
                        <td className="py-3 px-3 text-right tabular-nums">{kpis.totalPeserta}</td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {simBreakdown.reduce((s, x) => s + x.proses, 0)}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {simBreakdown.reduce((s, x) => s + x.diambil, 0)}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {simBreakdown.reduce((s, x) => s + x.diterima, 0)}
                        </td>
                        <td className="py-3 px-3 text-right text-brand-700 tabular-nums">
                          {formatRupiah(kpis.nilaiTagihanPeserta)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Rekap Vendor & Perorangan */}
        {activeTab === 'vendor' && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Laporan Vendor &amp; Rincian Perorangan (Jumlah Orang Dibawa Membuat SIM)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Menampilkan posisi keuangan setiap vendor beserta masing-masing perorangan di dalamnya.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-3">Vendor / Perorangan</th>
                    <th className="py-3 px-3 text-right">Orang Buat SIM</th>
                    <th className="py-3 px-3">Rincian Jenis SIM</th>
                    <th className="py-3 px-3">Progres SIM</th>
                    <th className="py-3 px-3 text-right">Nilai Tagihan</th>
                    <th className="py-3 px-3 text-right">Setoran Vendor</th>
                    <th className="py-3 px-3 text-right">Sisa / Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendorReportRows.map((vr) => (
                    <React.Fragment key={vr.vendor.id}>
                      {/* Vendor Group Row */}
                      <tr className="bg-brand-50/40 font-semibold">
                        <td className="py-3 px-3">
                          <div className="font-extrabold text-brand-800">
                            {vr.vendor.kode} — {vr.vendor.nama}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {vr.totalPerorangan} Perorangan · PIC: {vr.vendor.pic}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-slate-900 tabular-nums">
                          {vr.totalPeserta} org
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-500">-</td>
                        <td className="py-3 px-3 text-xs text-slate-500">-</td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                          {formatRupiah(vr.totalTagihan)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-emerald-700 tabular-nums">
                          {formatRupiah(vr.totalSetor)}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {vr.kurangBayar > 0 ? (
                            <span className="font-bold text-red-600">Kurang {formatRupiah(vr.kurangBayar)}</span>
                          ) : vr.lebihBayar > 0 ? (
                            <span className="font-bold text-sky-700">Titipan {formatRupiah(vr.lebihBayar)}</span>
                          ) : (
                            <span className="font-bold text-emerald-700">Lunas</span>
                          )}
                        </td>
                      </tr>

                      {/* Perorangan Rows inside Vendor */}
                      {vr.orgRows.map((org) => (
                        <tr key={org.id} className="hover:bg-slate-50/70 text-xs">
                          <td className="py-2.5 px-3 pl-7">
                            <div className="font-bold text-slate-800">↳ {org.nama}</div>
                            <div className="text-[11px] text-slate-500">
                              {org.telepon || '-'} · {org.wilayah || '-'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-brand-700 tabular-nums">
                            {org.jumlahOrang} org
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{org.simLabel}</td>
                          <td className="py-2.5 px-3 text-slate-600">
                            Proses {org.proses} · Diambil {org.diambil} · Diterima {org.diterima}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-800 tabular-nums">
                            {formatRupiah(org.totalTagihan)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-400">-</td>
                          <td className="py-2.5 px-3 text-right text-slate-400">-</td>
                        </tr>
                      ))}

                      {vr.directCount > 0 && (
                        <tr className="text-xs text-slate-600">
                          <td className="py-2.5 px-3 pl-7 italic">↳ Langsung via Vendor (Tanpa Perorangan)</td>
                          <td className="py-2.5 px-3 text-right font-bold tabular-nums">{vr.directCount} org</td>
                          <td className="py-2.5 px-3">-</td>
                          <td className="py-2.5 px-3">-</td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                            {formatRupiah(vr.directTagihan)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-400">-</td>
                          <td className="py-2.5 px-3 text-right text-slate-400">-</td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Buku Kas (Uang Masuk & Keluar) */}
        {activeTab === 'bukukas' && (
          <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {isVendor ? 'Buku Riwayat Setoran Anda' : 'Buku Kas — Rincian Uang Masuk & Uang Keluar'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Diurutkan kronologis dengan saldo kas berjalan.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-3 px-3">Tanggal</th>
                    <th className="py-3 px-3">Ref / Kategori</th>
                    <th className="py-3 px-3">Vendor</th>
                    <th className="py-3 px-3">Keterangan</th>
                    <th className="py-3 px-3 text-right">Uang Masuk</th>
                    {!isVendor && <th className="py-3 px-3 text-right">Uang Keluar</th>}
                    {!isVendor && <th className="py-3 px-3 text-right">Saldo Berjalan</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerRows.length === 0 ? (
                    <tr>
                      <td colSpan={isVendor ? 5 : 7} className="py-8 text-center text-slate-500">
                        Tidak ada transaksi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    ledgerRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3 whitespace-nowrap text-xs text-slate-600">
                          {formatTanggalPendek(row.tanggal)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="text-xs font-bold text-slate-800">{row.kode}</div>
                          <div className="text-[11px] text-slate-500">{row.kategori}</div>
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold text-slate-700">{row.vendorLabel}</td>
                        <td className="py-3 px-3 text-xs text-slate-600 max-w-xs">{row.keterangan}</td>
                        <td className="py-3 px-3 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                          {row.masuk > 0 ? `+ ${formatRupiah(row.masuk)}` : '-'}
                        </td>
                        {!isVendor && (
                          <td className="py-3 px-3 text-right font-bold text-red-600 tabular-nums whitespace-nowrap">
                            {row.keluar > 0 ? `- ${formatRupiah(row.keluar)}` : '-'}
                          </td>
                        )}
                        {!isVendor && (
                          <td className="py-3 px-3 text-right font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatRupiah(row.saldo)}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                {ledgerRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200 font-bold text-sm">
                      <td colSpan={4} className="py-3 px-3 text-slate-800">
                        Total ({ledgerRows.length} transaksi)
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-700 tabular-nums">
                        {formatRupiah(kpis.totalUangMasuk)}
                      </td>
                      {!isVendor && (
                        <td className="py-3 px-3 text-right text-red-600 tabular-nums">
                          {formatRupiah(kpis.totalUangKeluar)}
                        </td>
                      )}
                      {!isVendor && (
                        <td className="py-3 px-3 text-right text-brand-700 tabular-nums">
                          {formatRupiah(kpis.kasBersih)}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}
      </div>

      {/* PRINT-ONLY A4 FINANCIAL REPORT (Rendered cleanly when printing PDF) */}
      <div id="printable-financial-report" className="hidden bg-white text-slate-900 space-y-5">
        {/* Kop Surat */}
        <div className="border-b-2 border-slate-900 pb-3 flex items-start justify-between">
          <div>
            <div className="text-xl font-extrabold tracking-tight text-slate-900">GUDANG 70</div>
            <div className="text-xs text-slate-600">Sistem Pengelolaan Kolektif SIM &amp; Keuangan Vendor</div>
          </div>
          <div className="text-right text-xs">
            <div className="font-bold text-slate-900 uppercase">Laporan Keuangan Resmi</div>
            <div className="text-slate-600">Periode: {periodLabel}</div>
            <div className="text-slate-600">Vendor: {vendorScopeLabel}</div>
            <div className="text-slate-500">Dicetak: {formatTanggal(getTodayISO())} ({currentUser.nama})</div>
          </div>
        </div>

        {/* Summary Grid */}
        {isVendor ? (
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Total Tagihan SIM</div>
              <div className="text-sm font-extrabold tabular-nums mt-0.5">{formatRupiah(kpis.totalOmset)}</div>
              <div className="text-[11px] text-slate-500">{kpis.totalPeserta} orang buat SIM</div>
            </div>
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Sudah Disetor</div>
              <div className="text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {formatRupiah(kpis.totalUangMasuk)}
              </div>
              <div className="text-[11px] text-slate-500">{filteredPayments.length} setoran</div>
            </div>
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Sisa Piutang / Tagihan</div>
              <div className="text-sm font-extrabold tabular-nums mt-0.5">{formatRupiah(kpis.totalPiutang)}</div>
              <div className="text-[11px] text-slate-500">
                {kpis.lebihBayar > 0 ? `Titipan: ${formatRupiah(kpis.lebihBayar)}` : 'Periode terpilih'}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Total Omset</div>
              <div className="text-sm font-extrabold tabular-nums mt-0.5">{formatRupiah(kpis.totalOmset)}</div>
              <div className="text-[11px] text-slate-500">{kpis.totalPeserta} orang buat SIM</div>
            </div>
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Kas Fisik</div>
              <div className="text-sm font-extrabold text-brand-700 tabular-nums mt-0.5">
                {formatRupiah(kpis.kasFisik)}
              </div>
              <div className="text-[11px] text-slate-500">Masuk {formatRupiah(kpis.totalUangMasuk)}</div>
            </div>
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Total Biaya Proses</div>
              <div className="text-sm font-extrabold text-orange-700 tabular-nums mt-0.5">
                {formatRupiah(kpis.totalBiayaProses)}
              </div>
              <div className="text-[11px] text-slate-500">Biaya proses penerbitan SIM</div>
            </div>
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Total Pengeluaran</div>
              <div className="text-sm font-extrabold text-red-700 tabular-nums mt-0.5">
                {formatRupiah(kpis.totalPengeluaran)}
              </div>
              <div className="text-[11px] text-slate-500">Proses + Ops {formatRupiah(kpis.totalPengeluaranOperasional)}</div>
            </div>
            <div className="border border-slate-300 rounded-lg p-2.5">
              <div className="text-slate-500 font-semibold">Total Piutang</div>
              <div className="text-sm font-extrabold text-amber-700 tabular-nums mt-0.5">
                {formatRupiah(kpis.totalPiutang)}
              </div>
              <div className="text-[11px] text-slate-500">Belum disetor vendor</div>
            </div>
            <div className="border border-slate-300 bg-emerald-50/40 rounded-lg p-2.5">
              <div className="text-emerald-800 font-semibold">Laba Bersih (RIIL)</div>
              <div className="text-sm font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {formatRupiah(kpis.labaBersihRiil)}
              </div>
              <div className="text-[11px] text-slate-600">Omset − Total Pengeluaran</div>
            </div>
          </div>
        )}

        {/* Section 1: Vendor & Perorangan */}
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 mb-2">
            1. Rekapitulasi Vendor &amp; Perorangan (Pembawa Peserta SIM)
          </h3>
          <table className="w-full text-left border-collapse text-[11px] border border-slate-300">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 font-bold">
                <th className="p-2 border-r border-slate-300">Vendor / Perorangan</th>
                <th className="p-2 border-r border-slate-300 text-right">Orang Buat SIM</th>
                <th className="p-2 border-r border-slate-300">Rincian SIM</th>
                <th className="p-2 border-r border-slate-300 text-right">Nilai Tagihan</th>
                <th className="p-2 border-r border-slate-300 text-right">Sudah Setor</th>
                <th className="p-2 text-right">Sisa Tagihan</th>
              </tr>
            </thead>
            <tbody>
              {vendorReportRows.map((vr) => (
                <React.Fragment key={vr.vendor.id}>
                  <tr className="bg-slate-50 font-bold border-b border-slate-200">
                    <td className="p-2 border-r border-slate-300">
                      {vr.vendor.kode} — {vr.vendor.nama} ({vr.totalPerorangan} Perorangan)
                    </td>
                    <td className="p-2 border-r border-slate-300 text-right tabular-nums">{vr.totalPeserta} org</td>
                    <td className="p-2 border-r border-slate-300">PIC: {vr.vendor.pic}</td>
                    <td className="p-2 border-r border-slate-300 text-right tabular-nums">
                      {formatRupiah(vr.totalTagihan)}
                    </td>
                    <td className="p-2 border-r border-slate-300 text-right tabular-nums">
                      {formatRupiah(vr.totalSetor)}
                    </td>
                    <td className="p-2 text-right tabular-nums">
                      {vr.kurangBayar > 0
                        ? `Kurang ${formatRupiah(vr.kurangBayar)}`
                        : vr.lebihBayar > 0
                        ? `Titipan ${formatRupiah(vr.lebihBayar)}`
                        : 'Lunas'}
                    </td>
                  </tr>
                  {vr.orgRows.map((org) => (
                    <tr key={org.id} className="border-b border-slate-200">
                      <td className="p-1.5 pl-5 border-r border-slate-300">
                        • {org.nama} ({org.wilayah || '-'})
                      </td>
                      <td className="p-1.5 border-r border-slate-300 text-right tabular-nums">
                        {org.jumlahOrang} org
                      </td>
                      <td className="p-1.5 border-r border-slate-300">{org.simLabel}</td>
                      <td className="p-1.5 border-r border-slate-300 text-right tabular-nums">
                        {formatRupiah(org.totalTagihan)}
                      </td>
                      <td className="p-1.5 border-r border-slate-300 text-right">-</td>
                      <td className="p-1.5 text-right">-</td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {/* Section 2: Buku Kas */}
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800 mb-2">
            2. Buku Kas (Arus Uang Masuk &amp; Keluar)
          </h3>
          <table className="w-full text-left border-collapse text-[11px] border border-slate-300">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 font-bold">
                <th className="p-2 border-r border-slate-300">Tanggal</th>
                <th className="p-2 border-r border-slate-300">Ref / Kategori</th>
                <th className="p-2 border-r border-slate-300">Vendor</th>
                <th className="p-2 border-r border-slate-300">Keterangan</th>
                <th className="p-2 border-r border-slate-300 text-right">Masuk</th>
                {!isVendor && <th className="p-2 border-r border-slate-300 text-right">Keluar</th>}
                {!isVendor && <th className="p-2 text-right">Saldo</th>}
              </tr>
            </thead>
            <tbody>
              {ledgerRows.map((row) => (
                <tr key={row.id} className="border-b border-slate-200">
                  <td className="p-1.5 border-r border-slate-300 whitespace-nowrap">
                    {formatTanggalPendek(row.tanggal)}
                  </td>
                  <td className="p-1.5 border-r border-slate-300">
                    {row.kode} · {row.kategori}
                  </td>
                  <td className="p-1.5 border-r border-slate-300">{row.vendorLabel}</td>
                  <td className="p-1.5 border-r border-slate-300">{row.keterangan}</td>
                  <td className="p-1.5 border-r border-slate-300 text-right tabular-nums">
                    {row.masuk > 0 ? formatRupiah(row.masuk) : '-'}
                  </td>
                  {!isVendor && (
                    <td className="p-1.5 border-r border-slate-300 text-right tabular-nums">
                      {row.keluar > 0 ? formatRupiah(row.keluar) : '-'}
                    </td>
                  )}
                  {!isVendor && (
                    <td className="p-1.5 text-right font-semibold tabular-nums">{formatRupiah(row.saldo)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Signatures */}
        <div className="pt-6 grid grid-cols-2 gap-8 text-xs text-center">
          <div>
            <div className="text-slate-600 mb-14">Dibuat Oleh,</div>
            <div className="font-bold border-t border-slate-400 inline-block px-8 pt-1">{currentUser.nama}</div>
          </div>
          <div>
            <div className="text-slate-600 mb-14">Mengetahui (Pemilik Gudang 70),</div>
            <div className="font-bold border-t border-slate-400 inline-block px-8 pt-1">H. Hendra Wijaya</div>
          </div>
        </div>
      </div>
    </div>
  );
}
