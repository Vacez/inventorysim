import React, { useMemo, useState } from 'react';
import { Eye, Printer, FileSpreadsheet, RotateCcw, ChevronRight, ChevronDown } from 'lucide-react';
import { COST_COMPONENTS, EXPENSE_CATEGORIES, ROLES } from '../data/mockData';
import {
  computePeroranganSummary,
  computeVendorSummary,
  formatRupiah,
  formatTanggal,
  formatTanggalPendek,
  getTodayISO,
  sumCostComponents,
} from '../utils/formatters';
import { exportWorkbookXlsx } from '../utils/exportExcel';
import ReportPreviewModal from './ReportPreviewModal';

const MONTH_OPTIONS = [
  ['01', 'Januari'], ['02', 'Februari'], ['03', 'Maret'], ['04', 'April'],
  ['05', 'Mei'], ['06', 'Juni'], ['07', 'Juli'], ['08', 'Agustus'],
  ['09', 'September'], ['10', 'Oktober'], ['11', 'November'], ['12', 'Desember'],
];

const TABS = [
  { id: 'laporan_harian', label: 'Laporan Harian' },
  { id: 'laporan_bulanan', label: 'Laporan Bulanan' },
  { id: 'laporan_tahunan', label: 'Laporan Tahunan' },
  { id: 'laporan_keuangan', label: 'Laporan Keuangan' },
  { id: 'laporan_rincian_biaya', label: 'Rincian Biaya Proses' },
  { id: 'laporan_rincian_pengeluaran', label: 'Rincian Pengeluaran' },
  { id: 'laporan_piutang', label: 'Piutang Vendor' },
];

export default function LaporanView({
  activeTab,
  onSelectTab,
  currentUser,
  vendors,
  peroranganList = [],
  participants,
  payments,
  expenses,
  globalVendorId,
  systemSettings,
}) {
  const today = getTodayISO();
  const [tanggalHarian, setTanggalHarian] = useState(today);
  const [bulan, setBulan] = useState(today.slice(5, 7));
  const [tahun, setTahun] = useState(today.slice(0, 4));
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState('');
  const [tipeFilter, setTipeFilter] = useState('ALL');
  const [caloFilter, setCaloFilter] = useState('ALL'); // ALL | DIRECT | <peroranganId>
  const [expandedPiutangVendors, setExpandedPiutangVendors] = useState({});
  const [showPreview, setShowPreview] = useState(false);

  const togglePiutangVendor = (vendorId) => {
    setExpandedPiutangVendors((prev) => ({ ...prev, [vendorId]: !prev[vendorId] }));
  };

  const isVendor = currentUser.role === ROLES.VENDOR;

  const scopedCaloOptions = useMemo(() => {
    return peroranganList.filter((o) => globalVendorId === 'ALL' || o.vendorId === globalVendorId);
  }, [peroranganList, globalVendorId]);

  const baseParticipants = useMemo(() => {
    return participants.filter((p) => {
      if (globalVendorId !== 'ALL' && p.vendorId !== globalVendorId) return false;
      if (tipeFilter !== 'ALL' && p.tipeProses !== tipeFilter) return false;
      if (caloFilter === 'DIRECT' && p.peroranganId) return false;
      if (caloFilter !== 'ALL' && caloFilter !== 'DIRECT' && p.peroranganId !== caloFilter) return false;
      return true;
    });
  }, [participants, globalVendorId, tipeFilter, caloFilter]);

  const basePayments = useMemo(() => {
    return payments.filter((p) => {
      if (globalVendorId !== 'ALL' && p.vendorId !== globalVendorId) return false;
      if (caloFilter !== 'ALL' && caloFilter !== 'DIRECT' && p.peroranganId && p.peroranganId !== caloFilter) {
        return false;
      }
      return true;
    });
  }, [payments, globalVendorId, caloFilter]);

  const baseExpenses = useMemo(() => {
    if (isVendor) return [];
    return expenses.filter((e) => {
      if (globalVendorId !== 'ALL' && e.vendorId !== globalVendorId) return false;
      if (tipeFilter !== 'ALL' && e.tipeProses !== tipeFilter) return false;
      return true;
    });
  }, [expenses, globalVendorId, tipeFilter, isVendor]);

  // 1. Harian Data
  const harianParticipants = useMemo(
    () => baseParticipants.filter((p) => p.tanggalDaftar === tanggalHarian),
    [baseParticipants, tanggalHarian]
  );
  const harianExpenses = useMemo(
    () => baseExpenses.filter((e) => e.tanggal === tanggalHarian),
    [baseExpenses, tanggalHarian]
  );
  const harianGross = harianParticipants.reduce((s, p) => s + (Number(p.tarif) || 0), 0);
  const harianBiaya = harianParticipants.reduce((s, p) => s + sumCostComponents(p.costs), 0);
  const harianNetMasuk = harianGross - harianBiaya;
  const harianKeluar = harianExpenses.reduce((s, e) => s + (Number(e.nominal) || 0), 0);
  const harianProfit = harianNetMasuk - harianKeluar;

  // 2. Bulanan Data
  const monthPrefix = `${tahun}-${bulan}`;
  const bulananRows = useMemo(() => {
    const map = {};
    for (const p of baseParticipants) {
      if (!p.tanggalDaftar?.startsWith(monthPrefix)) continue;
      const d = p.tanggalDaftar;
      if (!map[d]) map[d] = { tanggal: d, netMasuk: 0, keluar: 0, peserta: 0 };
      map[d].peserta += 1;
      map[d].netMasuk += (Number(p.tarif) || 0) - sumCostComponents(p.costs);
    }
    for (const e of baseExpenses) {
      if (!e.tanggal?.startsWith(monthPrefix)) continue;
      const d = e.tanggal;
      if (!map[d]) map[d] = { tanggal: d, netMasuk: 0, keluar: 0, peserta: 0 };
      map[d].keluar += Number(e.nominal) || 0;
    }
    return Object.values(map).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [baseParticipants, baseExpenses, monthPrefix]);

  // 2b. Tahunan Data (per bulan dalam 1 tahun)
  const tahunanRows = useMemo(() => {
    const map = {};
    for (const [val, label] of MONTH_OPTIONS) {
      map[val] = { id: `${tahun}-${val}`, bulan: val, namaBulan: `${label} ${tahun}`, peserta: 0, gross: 0, biaya: 0, netMasuk: 0, keluar: 0 };
    }
    for (const p of baseParticipants) {
      if (!p.tanggalDaftar?.startsWith(`${tahun}-`)) continue;
      const m = p.tanggalDaftar.slice(5, 7);
      if (!map[m]) continue;
      const bp = sumCostComponents(p.costs);
      const tarif = Number(p.tarif) || 0;
      map[m].peserta += 1;
      map[m].gross += tarif;
      map[m].biaya += bp;
      map[m].netMasuk += tarif - bp;
    }
    for (const e of baseExpenses) {
      if (!e.tanggal?.startsWith(`${tahun}-`)) continue;
      const m = e.tanggal.slice(5, 7);
      if (!map[m]) continue;
      map[m].keluar += Number(e.nominal) || 0;
    }
    return MONTH_OPTIONS.map(([val]) => {
      const r = map[val];
      return { ...r, laba: r.netMasuk - r.keluar };
    });
  }, [baseParticipants, baseExpenses, tahun]);

  const tahunanTotals = useMemo(() => {
    return tahunanRows.reduce(
      (acc, r) => ({
        peserta: acc.peserta + r.peserta,
        gross: acc.gross + r.gross,
        biaya: acc.biaya + r.biaya,
        netMasuk: acc.netMasuk + r.netMasuk,
        keluar: acc.keluar + r.keluar,
        laba: acc.laba + r.laba,
      }),
      { peserta: 0, gross: 0, biaya: 0, netMasuk: 0, keluar: 0, laba: 0 }
    );
  }, [tahunanRows]);

  // 3. Keuangan Terpadu Data (Range Filter)
  const rangeParticipants = useMemo(() => {
    return baseParticipants.filter((p) => {
      if (tglDari && p.tanggalDaftar < tglDari) return false;
      if (tglSampai && p.tanggalDaftar > tglSampai) return false;
      return true;
    });
  }, [baseParticipants, tglDari, tglSampai]);

  const rangePayments = useMemo(() => {
    return basePayments.filter((p) => {
      if (tglDari && p.tanggal < tglDari) return false;
      if (tglSampai && p.tanggal > tglSampai) return false;
      return true;
    });
  }, [basePayments, tglDari, tglSampai]);

  const rangeExpenses = useMemo(() => {
    return baseExpenses.filter((e) => {
      if (tglDari && e.tanggal < tglDari) return false;
      if (tglSampai && e.tanggal > tglSampai) return false;
      return true;
    });
  }, [baseExpenses, tglDari, tglSampai]);

  const keuOmset = rangeParticipants.reduce((s, p) => s + (Number(p.tarif) || 0), 0);
  const keuBiayaProses = rangeParticipants.reduce((s, p) => s + sumCostComponents(p.costs), 0);
  const keuKasMasuk = rangePayments.reduce((s, p) => s + (Number(p.nominal) || 0), 0);
  const keuPengeluaran = rangeExpenses.reduce((s, e) => s + (Number(e.nominal) || 0), 0);
  const keuPiutang = Math.max(0, keuOmset - keuKasMasuk);
  const keuTitipan = keuKasMasuk > keuOmset ? keuKasMasuk - keuOmset : 0;
  const keuLabaAkrual = keuOmset - keuBiayaProses - keuPengeluaran;
  const keuLabaKas = keuKasMasuk - keuBiayaProses - keuPengeluaran;

  // 4. Rincian Biaya Proses (11 Komponen)
  const costBreakdown = useMemo(() => {
    return COST_COMPONENTS.map((comp) => {
      let total = 0;
      let count = 0;
      for (const p of rangeParticipants) {
        const val = Number(p.costs?.[comp.key]) || 0;
        if (val > 0) {
          total += val;
          count += 1;
        }
      }
      return { ...comp, total, count };
    });
  }, [rangeParticipants]);

  // 5. Rincian Pengeluaran per Kategori
  const expenseByCategory = useMemo(() => {
    const map = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, { kategori: c, count: 0, total: 0 }]));
    for (const e of rangeExpenses) {
      if (!map[e.kategori]) map[e.kategori] = { kategori: e.kategori, count: 0, total: 0 };
      map[e.kategori].count += 1;
      map[e.kategori].total += Number(e.nominal) || 0;
    }
    return Object.values(map).filter((x) => x.count > 0);
  }, [rangeExpenses]);

  // 6. Vendor & Satuan Calo Positions
  const vendorRows = useMemo(() => {
    return vendors
      .filter((v) => globalVendorId === 'ALL' || v.id === globalVendorId)
      .map((v) => ({
        vendor: v,
        participants: rangeParticipants.filter((p) => p.vendorId === v.id),
        operators: peroranganList
          .filter((o) => o.vendorId === v.id)
          .filter((o) => caloFilter === 'ALL' || o.id === caloFilter)
          .map((op) => ({
            op,
            ...computePeroranganSummary(
              op.id,
              rangeParticipants.filter((p) => p.vendorId === v.id),
              rangePayments.filter((pay) => pay.vendorId === v.id)
            ),
          })),
        ...computeVendorSummary(v.id, rangeParticipants, rangePayments),
      }));
  }, [vendors, peroranganList, caloFilter, globalVendorId, rangeParticipants, rangePayments]);

  const caloRows = useMemo(() => {
    return scopedCaloOptions
      .filter((o) => caloFilter === 'ALL' || o.id === caloFilter)
      .map((org) => {
        const v = vendors.find((ven) => ven.id === org.vendorId);
        const list = rangeParticipants.filter((p) => p.peroranganId === org.id);
        const omset = list.reduce((s, p) => s + (Number(p.tarif) || 0), 0);
        const biaya = list.reduce((s, p) => s + sumCostComponents(p.costs), 0);
        return {
          org,
          vendor: v,
          jumlahOrang: list.length,
          omset,
          biaya,
          net: omset - biaya,
        };
      });
  }, [scopedCaloOptions, caloFilter, vendors, rangeParticipants]);

  const handleExportActiveTab = () => {
    const cTitle = (v) => ({ v, s: 1 });
    const cSub = (v) => ({ v, s: 2 });
    const cHead = (v) => ({ v, s: 3 });
    const cTxt = (v) => ({ v, s: 4 });
    const cRp = (v) => ({ v: Number(v) || 0, s: 5, t: 'n' });
    const cInt = (v) => ({ v: Number(v) || 0, s: 6, t: 'n' });
    const cTotL = (v) => ({ v, s: 7 });
    const cTotRp = (v) => ({ v: Number(v) || 0, s: 8, t: 'n' });

    const caloLabel =
      caloFilter === 'ALL'
        ? 'Semua Vendor & Subvendor'
        : caloFilter === 'DIRECT'
        ? 'Langsung via Vendor'
        : scopedCaloOptions.find((o) => o.id === caloFilter)?.nama || caloFilter;

    if (activeTab === 'laporan_harian') {
      exportWorkbookXlsx(`laporan-harian-${tanggalHarian}.xlsx`, [
        {
          name: 'Laporan Harian',
          rows: [
            [cTitle(`LAPORAN HARIAN — ${formatTanggal(tanggalHarian)}`)],
            [cSub(`Vendor: ${globalVendorId} | Subvendor: ${caloLabel}`)],
            [],
            [cHead('No. List'), cHead('Nama Peserta'), cHead('Vendor'), cHead('Subvendor'), cHead('SIM'), cHead('Tarif'), cHead('Biaya Proses'), cHead('Net')],
            ...harianParticipants.map((p) => {
              const org = peroranganList.find((o) => o.id === p.peroranganId);
              const bp = sumCostComponents(p.costs);
              return [cTxt(p.noList || p.noReg), cTxt(p.nama), cTxt(p.vendorId), cTxt(org?.nama || 'Langsung'), cTxt(p.jenisSim), cRp(p.tarif), cRp(bp), cRp((Number(p.tarif) || 0) - bp)];
            }),
          ],
        },
      ]);
      return;
    }

    if (activeTab === 'laporan_bulanan') {
      exportWorkbookXlsx(`laporan-bulanan-${monthPrefix}.xlsx`, [
        {
          name: 'Laporan Bulanan',
          rows: [
            [cTitle(`LAPORAN BULANAN — ${monthPrefix}`)],
            [cSub(`Vendor: ${globalVendorId} | Subvendor: ${caloLabel}`)],
            [],
            [cHead('Tanggal'), cHead('Peserta'), cHead('Pemasukan Bersih'), cHead('Pengeluaran'), cHead('Keuntungan Harian')],
            ...bulananRows.map((r) => [cTxt(r.tanggal), cInt(r.peserta), cRp(r.netMasuk), cRp(r.keluar), cRp(r.netMasuk - r.keluar)]),
          ],
        },
      ]);
      return;
    }

    if (activeTab === 'laporan_tahunan') {
      exportWorkbookXlsx(`laporan-tahunan-${tahun}.xlsx`, [
        {
          name: 'Laporan Tahunan',
          rows: [
            [cTitle(`LAPORAN TAHUNAN — ${tahun}`)],
            [cSub(`Vendor: ${globalVendorId} | Subvendor: ${caloLabel}`)],
            [],
            [cHead('Bulan'), cHead('Peserta'), cHead('Gross Tarif'), cHead('Biaya Proses'), cHead('Pemasukan Bersih'), cHead('Pengeluaran'), cHead('Laba Bersih')],
            ...tahunanRows.map((r) => [cTxt(r.namaBulan), cInt(r.peserta), cRp(r.gross), cRp(r.biaya), cRp(r.netMasuk), cRp(r.keluar), cRp(r.laba)]),
            [cTotL('TOTAL TAHUNAN'), cInt(tahunanTotals.peserta), cTotRp(tahunanTotals.gross), cTotRp(tahunanTotals.biaya), cTotRp(tahunanTotals.netMasuk), cTotRp(tahunanTotals.keluar), cTotRp(tahunanTotals.laba)],
          ],
        },
      ]);
      return;
    }

    // Default / Laporan Keuangan / Rincian -> Multi-sheet comprehensive workbook
    exportWorkbookXlsx(`laporan-keuangan-${globalVendorId.toLowerCase()}-${getTodayISO()}.xlsx`, [
      {
        name: 'Ringkasan Keuangan',
        rows: [
          [cTitle(`LAPORAN KEUANGAN — ${systemSettings?.namaPerusahaan || 'Gudang 70'}`)],
          [cSub(`Vendor: ${globalVendorId} | Subvendor: ${caloLabel} | Tgl: ${getTodayISO()}`)],
          [],
          [cHead('Komponen Keuangan'), cHead('Nominal (Rp)')],
          [cTxt('Total Omset'), cRp(keuOmset)],
          [cTxt('Kas Fisik (Uang Masuk)'), cRp(keuKasMasuk)],
          [cTxt('Total Biaya Proses'), cRp(keuBiayaProses)],
          [cTxt('Total Pengeluaran'), cRp(keuPengeluaran)],
          [cTxt('Total Piutang'), cRp(keuPiutang)],
          [cTotL('Laba Bersih (RIIL)'), cTotRp(keuLabaKas)],
        ],
      },
      {
        name: 'Vendor & Satuan Subvendor',
        rows: [
          [cTitle('REKAP VENDOR & SATUAN SUBVENDOR')],
          [],
          [cHead('Vendor'), cHead('Subvendor'), cHead('Orang Buat SIM'), cHead('Total Omset'), cHead('Biaya Proses'), cHead('Net Profit')],
          ...caloRows.map((r) => [cTxt(`${r.vendor?.kode || ''} — ${r.vendor?.nama || ''}`), cTxt(r.org.nama), cInt(r.jumlahOrang), cRp(r.omset), cRp(r.biaya), cRp(r.net)]),
        ],
      },
      {
        name: 'Piutang Vendor & Subvendor',
        rows: [
          [cTitle('REKAP PIUTANG VENDOR & SUBVENDOR')],
          [],
          [cHead('Kode Vendor'), cHead('Vendor / Subvendor'), cHead('Total Tagihan'), cHead('Sudah Bayar'), cHead('Kurang Bayar'), cHead('Titipan'), cHead('Status')],
          ...vendorRows.flatMap((r) => [
            [cTxt(r.vendor.kode), cTxt(r.vendor.nama), cRp(r.totalTagihan), cRp(r.totalSetoran), cRp(r.kurangBayar), cRp(r.lebihBayar), cTxt(r.statusPiutang)],
            ...(r.operators || []).map((opRow) => [
              cTxt(r.vendor.kode),
              cTxt(`  ↳ Subvendor: ${opRow.op.nama}`),
              cRp(opRow.totalTagihan),
              cRp(opRow.totalSetoran),
              cRp(opRow.kurangBayar),
              cRp(opRow.lebihBayar),
              cTxt(opRow.statusPiutang),
            ]),
          ]),
        ],
      },
    ]);
  };

  const buildPreviewProps = () => {
    const tipeLabel =
      tipeFilter === 'ALL' ? 'Semua Tipe Proses' : tipeFilter === 'Kolektif' ? 'Kolektif (Weekend)' : 'Harian (Weekday)';
    const vendorLabel =
      globalVendorId === 'ALL'
        ? 'Semua Vendor'
        : vendors.find((v) => v.id === globalVendorId)?.kode || globalVendorId;
    const caloLabel =
      caloFilter === 'ALL'
        ? null
        : caloFilter === 'DIRECT'
        ? 'Langsung via Vendor'
        : scopedCaloOptions.find((o) => o.id === caloFilter)?.nama || caloFilter;

    const filterSuffix = [tipeLabel, vendorLabel, caloLabel ? `Subvendor: ${caloLabel}` : null]
      .filter(Boolean)
      .join(' • ');

    const rangeLabel =
      tglDari || tglSampai
        ? `${tglDari ? formatTanggal(tglDari) : 'Awal'} s/d ${tglSampai ? formatTanggal(tglSampai) : 'Sekarang'}`
        : 'Semua Periode';

    const brandName = systemSettings?.namaPerusahaan || 'Gudang 70';

    if (activeTab === 'laporan_harian') {
      return {
        brandName,
        title: 'LAPORAN HARIAN',
        subtitleLine: `Periode: ${formatTanggal(tanggalHarian)} s/d ${formatTanggal(tanggalHarian)} • ${filterSuffix}`,
        summaryItems: [
          { label: 'Total Peserta', value: harianParticipants.length },
          { label: 'Pemasukan Bersih', value: formatRupiah(harianNetMasuk), valueClass: 'text-emerald-700' },
          { label: 'Pengeluaran', value: formatRupiah(harianKeluar), valueClass: 'text-red-600' },
          { label: 'Keuntungan Bersih', value: formatRupiah(harianProfit), valueClass: harianProfit >= 0 ? 'text-brand-700' : 'text-red-600' },
        ],
        columns: [
          { key: 'noList', label: 'NO LIST', accent: true, render: (p) => p.noList || p.noReg },
          { key: 'nama', label: 'NAMA LENGKAP', bold: true },
          { key: 'jenisSim', label: 'GOLONGAN SIM' },
          { key: 'vendorId', label: 'KODE VENDOR', accent: true, render: (p) => `${p.vendorId} · ${p.tipeProses}` },
          { key: 'tarif', label: 'TARIF', align: 'right', className: 'tabular-nums', render: (p) => formatRupiah(p.tarif) },
          { key: 'biaya', label: 'BIAYA PROSES', align: 'right', className: 'tabular-nums text-red-600', render: (p) => formatRupiah(sumCostComponents(p.costs)) },
          { key: 'net', label: 'NET', align: 'right', bold: true, className: 'tabular-nums text-emerald-700', render: (p) => formatRupiah((Number(p.tarif) || 0) - sumCostComponents(p.costs)) },
        ],
        rows: harianParticipants,
        emptyText: 'Tidak ada peserta pada tanggal dan filter ini.',
        totalLabel: 'peserta',
        footerRow: (
          <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-xs">
            <td colSpan={4} className="py-2.5 px-3 border-r border-slate-200">TOTAL HARIAN</td>
            <td className="py-2.5 px-3 text-right tabular-nums border-r border-slate-200">{formatRupiah(harianGross)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-red-600 border-r border-slate-200">{formatRupiah(harianBiaya)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-emerald-700">{formatRupiah(harianNetMasuk)}</td>
          </tr>
        ),
      };
    }

    if (activeTab === 'laporan_bulanan') {
      const monthName = MONTH_OPTIONS.find(([v]) => v === bulan)?.[1] || bulan;
      const totPeserta = bulananRows.reduce((s, r) => s + r.peserta, 0);
      const totNetMasuk = bulananRows.reduce((s, r) => s + r.netMasuk, 0);
      const totKeluar = bulananRows.reduce((s, r) => s + r.keluar, 0);
      const totLaba = totNetMasuk - totKeluar;
      return {
        brandName,
        title: 'LAPORAN BULANAN',
        subtitleLine: `Periode: ${monthName} ${tahun} • ${filterSuffix}`,
        summaryItems: [
          { label: 'Total Peserta', value: totPeserta },
          { label: 'Pemasukan Bersih', value: formatRupiah(totNetMasuk), valueClass: 'text-emerald-700' },
          { label: 'Pengeluaran', value: formatRupiah(totKeluar), valueClass: 'text-red-600' },
          { label: 'Keuntungan Bersih', value: formatRupiah(totLaba), valueClass: totLaba >= 0 ? 'text-brand-700' : 'text-red-600' },
        ],
        columns: [
          { key: 'tanggal', label: 'TANGGAL', accent: true, render: (r) => formatTanggal(r.tanggal) },
          { key: 'peserta', label: 'PESERTA', align: 'right', className: 'tabular-nums' },
          { key: 'netMasuk', label: 'PEMASUKAN BERSIH', align: 'right', className: 'tabular-nums text-emerald-700', render: (r) => formatRupiah(r.netMasuk) },
          { key: 'keluar', label: 'PENGELUARAN', align: 'right', className: 'tabular-nums text-red-600', render: (r) => formatRupiah(r.keluar) },
          { key: 'laba', label: 'KEUNTUNGAN (NET)', align: 'right', bold: true, className: 'tabular-nums text-brand-700', render: (r) => formatRupiah(r.netMasuk - r.keluar) },
        ],
        rows: bulananRows.map((r) => ({ ...r, id: r.tanggal })),
        emptyText: `Tidak ada data transaksi pada bulan ${monthName} ${tahun}.`,
        totalLabel: 'hari',
        footerRow: (
          <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-xs">
            <td className="py-2.5 px-3 border-r border-slate-200">TOTAL REKAPITULASI SEBULAN</td>
            <td className="py-2.5 px-3 text-right tabular-nums border-r border-slate-200">{totPeserta}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-emerald-700 border-r border-slate-200">{formatRupiah(totNetMasuk)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-red-600 border-r border-slate-200">{formatRupiah(totKeluar)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-brand-700">{formatRupiah(totLaba)}</td>
          </tr>
        ),
      };
    }

    if (activeTab === 'laporan_tahunan') {
      return {
        brandName,
        title: 'LAPORAN TAHUNAN',
        subtitleLine: `Periode: Tahun ${tahun} (Januari s/d Desember) • ${filterSuffix}`,
        summaryItems: [
          { label: 'Total Peserta', value: tahunanTotals.peserta },
          { label: 'Pemasukan Bersih', value: formatRupiah(tahunanTotals.netMasuk), valueClass: 'text-emerald-700' },
          { label: 'Pengeluaran', value: formatRupiah(tahunanTotals.keluar), valueClass: 'text-red-600' },
          { label: 'Laba Bersih', value: formatRupiah(tahunanTotals.laba), valueClass: tahunanTotals.laba >= 0 ? 'text-brand-700' : 'text-red-600' },
        ],
        columns: [
          { key: 'namaBulan', label: 'BULAN', accent: true },
          { key: 'peserta', label: 'PESERTA', align: 'right', className: 'tabular-nums' },
          { key: 'gross', label: 'GROSS TARIF', align: 'right', className: 'tabular-nums', render: (r) => formatRupiah(r.gross) },
          { key: 'biaya', label: 'BIAYA PROSES', align: 'right', className: 'tabular-nums text-red-600', render: (r) => formatRupiah(r.biaya) },
          { key: 'netMasuk', label: 'PEMASUKAN BERSIH', align: 'right', className: 'tabular-nums text-emerald-700', render: (r) => formatRupiah(r.netMasuk) },
          { key: 'keluar', label: 'PENGELUARAN', align: 'right', className: 'tabular-nums text-red-600', render: (r) => formatRupiah(r.keluar) },
          { key: 'laba', label: 'LABA BERSIH', align: 'right', bold: true, className: 'tabular-nums text-brand-700', render: (r) => formatRupiah(r.laba) },
        ],
        rows: tahunanRows,
        emptyText: `Tidak ada data transaksi pada tahun ${tahun}.`,
        totalLabel: 'bulan',
        footerRow: (
          <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-xs">
            <td className="py-2.5 px-3 border-r border-slate-200">TOTAL TAHUNAN {tahun}</td>
            <td className="py-2.5 px-3 text-right tabular-nums border-r border-slate-200">{tahunanTotals.peserta}</td>
            <td className="py-2.5 px-3 text-right tabular-nums border-r border-slate-200">{formatRupiah(tahunanTotals.gross)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-red-600 border-r border-slate-200">{formatRupiah(tahunanTotals.biaya)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-emerald-700 border-r border-slate-200">{formatRupiah(tahunanTotals.netMasuk)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-red-600 border-r border-slate-200">{formatRupiah(tahunanTotals.keluar)}</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-brand-700">{formatRupiah(tahunanTotals.laba)}</td>
          </tr>
        ),
      };
    }

    if (activeTab === 'laporan_rincian_biaya') {
      return {
        brandName,
        title: 'LAPORAN RINCIAN BIAYA PROSES',
        subtitleLine: `Periode: ${rangeLabel} • ${filterSuffix}`,
        summaryItems: [
          { label: 'Total Peserta', value: rangeParticipants.length },
          { label: 'Grand Total Biaya', value: formatRupiah(keuBiayaProses), valueClass: 'text-red-600' },
        ],
        columns: [
          { key: 'label', label: 'KOMPONEN BIAYA', accent: true },
          { key: 'desc', label: 'KETERANGAN' },
          { key: 'count', label: 'PESERTA TERKENA', align: 'right', className: 'tabular-nums' },
          { key: 'total', label: 'TOTAL BIAYA', align: 'right', bold: true, className: 'tabular-nums text-red-600', render: (c) => formatRupiah(c.total) },
        ],
        rows: costBreakdown.map((c) => ({ ...c, id: c.key })),
        emptyText: 'Tidak ada rincian biaya pada filter ini.',
        totalLabel: 'komponen',
        footerRow: (
          <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-xs">
            <td colSpan={3} className="py-2.5 px-3 border-r border-slate-200">GRAND TOTAL BIAYA PROSES</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-red-600">{formatRupiah(keuBiayaProses)}</td>
          </tr>
        ),
      };
    }

    if (activeTab === 'laporan_rincian_pengeluaran') {
      return {
        brandName,
        title: 'LAPORAN RINCIAN PENGELUARAN',
        subtitleLine: `Periode: ${rangeLabel} • ${filterSuffix}`,
        summaryItems: [
          { label: 'Jumlah Transaksi', value: rangeExpenses.length },
          { label: 'Total Pengeluaran', value: formatRupiah(keuPengeluaran), valueClass: 'text-red-600' },
        ],
        columns: [
          { key: 'tanggal', label: 'TANGGAL', accent: true, render: (e) => formatTanggalPendek(e.tanggal) },
          { key: 'kategori', label: 'KATEGORI', bold: true },
          { key: 'tipeProses', label: 'TIPE' },
          { key: 'deskripsi', label: 'KETERANGAN' },
          { key: 'nominal', label: 'NOMINAL', align: 'right', bold: true, className: 'tabular-nums text-red-600', render: (e) => formatRupiah(e.nominal) },
        ],
        rows: rangeExpenses,
        emptyText: 'Tidak ada pengeluaran pada filter ini.',
        totalLabel: 'transaksi',
        footerRow: (
          <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-xs">
            <td colSpan={4} className="py-2.5 px-3 border-r border-slate-200">TOTAL PENGELUARAN</td>
            <td className="py-2.5 px-3 text-right tabular-nums text-red-600">{formatRupiah(keuPengeluaran)}</td>
          </tr>
        ),
      };
    }

    if (activeTab === 'laporan_piutang') {
      const piutangRows = vendorRows.flatMap((r) => [
        {
          id: r.vendor.id,
          kode: r.vendor.kode,
          nama: r.vendor.nama,
          totalTagihan: r.totalTagihan,
          totalSetoran: r.totalSetoran,
          kurangBayar: r.kurangBayar,
          lebihBayar: r.lebihBayar,
          statusPiutang: r.statusPiutang,
          isOperator: false,
        },
        ...(r.operators || []).map((opRow) => ({
          id: `${r.vendor.id}-${opRow.op.id}`,
          kode: '↳',
          nama: `Subvendor: ${opRow.op.nama}`,
          totalTagihan: opRow.totalTagihan,
          totalSetoran: opRow.totalSetoran,
          kurangBayar: opRow.kurangBayar,
          lebihBayar: opRow.lebihBayar,
          statusPiutang: opRow.statusPiutang,
          isOperator: true,
        })),
      ]);
      return {
        brandName,
        title: 'LAPORAN PIUTANG VENDOR & SUBVENDOR',
        subtitleLine: `Periode: ${rangeLabel} • ${filterSuffix}`,
        summaryItems: [
          { label: 'Total Vendor', value: vendorRows.length },
          { label: 'Total Tagihan', value: formatRupiah(keuOmset) },
          { label: 'Sudah Setor', value: formatRupiah(keuKasMasuk), valueClass: 'text-emerald-700' },
          { label: 'Total Piutang', value: formatRupiah(keuPiutang), valueClass: 'text-amber-700' },
        ],
        columns: [
          { key: 'kode', label: 'KODE VENDOR', accent: true },
          { key: 'nama', label: 'VENDOR / SUBVENDOR', render: (r) => <span className={r.isOperator ? 'pl-3 text-slate-600' : 'font-bold text-slate-900'}>{r.nama}</span> },
          { key: 'totalTagihan', label: 'TOTAL TAGIHAN', align: 'right', className: 'tabular-nums', render: (r) => formatRupiah(r.totalTagihan) },
          { key: 'totalSetoran', label: 'TOTAL BAYAR', align: 'right', className: 'tabular-nums text-emerald-700', render: (r) => formatRupiah(r.totalSetoran) },
          { key: 'sisa', label: 'SISA / TITIPAN', align: 'right', bold: true, className: 'tabular-nums', render: (r) => (r.kurangBayar > 0 ? <span className="text-red-600">{formatRupiah(r.kurangBayar)}</span> : r.lebihBayar > 0 ? <span className="text-sky-700">Titipan {formatRupiah(r.lebihBayar)}</span> : 'Rp 0') },
          { key: 'statusPiutang', label: 'STATUS', bold: true },
        ],
        rows: piutangRows,
        emptyText: 'Tidak ada data piutang pada filter ini.',
        totalLabel: 'baris',
      };
    }

    // Default: laporan_keuangan
    return {
      brandName,
      title: 'LAPORAN KEUANGAN',
      subtitleLine: `Periode: ${rangeLabel} • ${filterSuffix}`,
      summaryItems: [
        { label: 'Total Peserta', value: rangeParticipants.length },
        { label: 'Total Omset', value: formatRupiah(keuOmset) },
        { label: 'Kas Masuk', value: formatRupiah(keuKasMasuk), valueClass: 'text-emerald-700' },
        { label: 'Piutang', value: formatRupiah(keuPiutang), valueClass: 'text-amber-700' },
        { label: 'Laba Riil', value: formatRupiah(keuLabaKas), valueClass: keuLabaKas >= 0 ? 'text-brand-700' : 'text-red-600' },
      ],
      extraSections: (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5 text-xs">
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="font-extrabold uppercase text-slate-700 mb-1">Neraca Sederhana</div>
            <div className="flex justify-between"><span>Kas Masuk (Setoran)</span><strong className="tabular-nums text-emerald-700">{formatRupiah(keuKasMasuk)}</strong></div>
            <div className="flex justify-between"><span>Piutang Vendor</span><strong className="tabular-nums text-amber-700">{formatRupiah(keuPiutang)}</strong></div>
            <div className="flex justify-between"><span>Titipan Lebih Bayar</span><strong className="tabular-nums text-sky-700">{formatRupiah(keuTitipan)}</strong></div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-extrabold"><span>Total Aktiva</span><span className="tabular-nums">{formatRupiah(keuKasMasuk + keuPiutang)}</span></div>
          </div>
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <div className="font-extrabold uppercase text-slate-700 mb-1">Rugi Laba (P&amp;L)</div>
            <div className="flex justify-between"><span>Target Omset</span><strong className="tabular-nums">{formatRupiah(keuOmset)}</strong></div>
            <div className="flex justify-between"><span>Biaya Proses</span><strong className="tabular-nums text-red-600">-{formatRupiah(keuBiayaProses)}</strong></div>
            <div className="flex justify-between"><span>Pengeluaran Ops</span><strong className="tabular-nums text-red-600">-{formatRupiah(keuPengeluaran)}</strong></div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-extrabold text-brand-700"><span>Laba Akrual</span><span className="tabular-nums">{formatRupiah(keuLabaAkrual)}</span></div>
          </div>
        </div>
      ),
      columns: [
        { key: 'subvendor', label: 'SUBVENDOR', bold: true, render: (r) => r.org.nama },
        { key: 'vendor', label: 'KODE VENDOR', accent: true, render: (r) => r.vendor?.kode || r.org.vendorId },
        { key: 'jumlahOrang', label: 'ORANG', align: 'right', className: 'tabular-nums' },
        { key: 'omset', label: 'OMSET', align: 'right', className: 'tabular-nums', render: (r) => formatRupiah(r.omset) },
        { key: 'biaya', label: 'BIAYA PROSES', align: 'right', className: 'tabular-nums text-red-600', render: (r) => formatRupiah(r.biaya) },
        { key: 'net', label: 'NET PROFIT', align: 'right', bold: true, className: 'tabular-nums text-emerald-700', render: (r) => formatRupiah(r.net) },
      ],
      rows: caloRows.map((r) => ({ ...r, id: r.org.id })),
      emptyText: 'Tidak ada data subvendor pada filter ini.',
      totalLabel: 'subvendor',
    };
  };

  return (
    <div className="space-y-4">
      {/* Shared 7 Laporan Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTab(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              activeTab === t.id
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Shared Filter Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'laporan_harian' && (
              <input
                type="date"
                value={tanggalHarian}
                onChange={(e) => setTanggalHarian(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
              />
            )}

            {activeTab === 'laporan_bulanan' && (
              <>
                <select
                  value={bulan}
                  onChange={(e) => setBulan(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
                >
                  {MONTH_OPTIONS.map(([val, lbl]) => (
                    <option key={val} value={val}>{lbl}</option>
                  ))}
                </select>
                <select
                  value={tahun}
                  onChange={(e) => setTahun(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
                >
                  {['2024', '2025', '2026', '2027'].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </>
            )}

            {activeTab === 'laporan_tahunan' && (
              <select
                value={tahun}
                onChange={(e) => setTahun(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
              >
                {['2024', '2025', '2026', '2027'].map((y) => (
                  <option key={y} value={y}>Tahun {y}</option>
                ))}
              </select>
            )}

            {['laporan_keuangan', 'laporan_rincian_biaya', 'laporan_rincian_pengeluaran', 'laporan_piutang'].includes(
              activeTab
            ) && (
              <>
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
              </>
            )}

            <select
              value={tipeFilter}
              onChange={(e) => setTipeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
            >
              <option value="ALL">Semua Tipe Proses</option>
              <option value="Kolektif">Kolektif (Weekend)</option>
              <option value="Harian">Harian (Weekday)</option>
            </select>

            <select
              aria-label="Filter Satuan Subvendor"
              value={caloFilter}
              onChange={(e) => setCaloFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
            >
              <option value="ALL">Semua Vendor &amp; Subvendor</option>
              <option value="DIRECT">Langsung via Vendor</option>
              {scopedCaloOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  Satuan Subvendor: {o.nama} ({o.vendorId})
                </option>
              ))}
            </select>

            {(tglDari || tglSampai || tipeFilter !== 'ALL' || caloFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setTglDari('');
                  setTglSampai('');
                  setTipeFilter('ALL');
                  setCaloFilter('ALL');
                }}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Eye className="w-3.5 h-3.5" /> Tampilkan
            </button>
            <button
              type="button"
              onClick={handleExportActiveTab}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Ekspor Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Cetak PDF
            </button>
          </div>
        </div>

      {/* Printable Report Body */}
      <div id="printable-kwitansi" className="space-y-4">
        {/* 1. LAPORAN HARIAN */}
        {activeTab === 'laporan_harian' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-400">Total Pemasukan Bersih</div>
                <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                  {formatRupiah(harianNetMasuk)}
                </div>
                <div className="text-xs text-slate-500 mt-1">Gross Tarif: {formatRupiah(harianGross)}</div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-400">Total Pengeluaran</div>
                <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-1">
                  {formatRupiah(harianKeluar)}
                </div>
                <div className="text-xs text-slate-500 mt-1">{harianExpenses.length} catatan operasional</div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-400">Keuntungan Bersih ({formatTanggal(tanggalHarian)})</div>
                <div className={`text-2xl font-extrabold tabular-nums mt-1 ${harianProfit >= 0 ? 'text-brand-700' : 'text-red-600'}`}>
                  {formatRupiah(harianProfit)}
                </div>
                <div className="text-xs text-slate-500 mt-1">{harianParticipants.length} peserta terdaftar</div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-bold text-slate-900 px-1">
                Detail Pendapatan Registrasi SIM per Vendor ({formatTanggal(tanggalHarian)})
              </h3>
              {harianParticipants.length === 0 ? (
                <div className="rounded-2xl bg-white border border-slate-200 p-6 text-sm text-slate-500">
                  Tidak ada registrasi peserta pada tanggal ini.
                </div>
              ) : (
                Array.from(
                  harianParticipants.reduce((map, p) => {
                    const key = p.vendorId || 'TANPA_VENDOR';
                    if (!map.has(key)) map.set(key, []);
                    map.get(key).push(p);
                    return map;
                  }, new Map()).entries()
                ).map(([vendorId, list]) => {
                  const v = vendors.find((ven) => ven.id === vendorId);
                  const vGross = list.reduce((s, p) => s + (Number(p.tarif) || 0), 0);
                  const vBiaya = list.reduce((s, p) => s + sumCostComponents(p.costs), 0);
                  const vNet = vGross - vBiaya;
                  return (
                    <div key={vendorId} className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                      <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-extrabold text-brand-700">
                          VENDOR: {v ? `${v.kode} — ${v.nama}` : vendorId} ({list.length} peserta)
                        </span>
                        <span className="tabular-nums text-slate-600">
                          Tarif: <strong>{formatRupiah(vGross)}</strong> · Biaya:{' '}
                          <strong className="text-red-600">{formatRupiah(vBiaya)}</strong> · Net:{' '}
                          <strong className="text-emerald-700">{formatRupiah(vNet)}</strong>
                        </span>
                      </div>
                      <div className="overflow-x-auto px-5 py-3">
                        <table className="w-full text-xs sm:text-sm text-left">
                          <thead>
                            <tr className="border-b border-slate-200 text-slate-500">
                              <th className="py-2">No. List</th>
                              <th className="py-2">Peserta</th>
                              <th className="py-2">Tipe</th>
                              <th className="py-2">SIM</th>
                              <th className="py-2 text-right">Tarif</th>
                              <th className="py-2 text-right">Biaya Proses</th>
                              <th className="py-2 text-right">Net</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {list.map((p) => {
                              const bp = sumCostComponents(p.costs);
                              return (
                                <tr key={p.id}>
                                  <td className="py-2 font-semibold text-brand-700">{p.noList || p.noReg}</td>
                                  <td className="py-2 font-bold">{p.nama}</td>
                                  <td className="py-2">{p.tipeProses}</td>
                                  <td className="py-2">{p.jenisSim}</td>
                                  <td className="py-2 text-right tabular-nums">{formatRupiah(p.tarif)}</td>
                                  <td className="py-2 text-right text-red-600 tabular-nums">{formatRupiah(bp)}</td>
                                  <td className="py-2 text-right text-emerald-700 font-bold tabular-nums">
                                    {formatRupiah((Number(p.tarif) || 0) - bp)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="border-t border-slate-200 font-bold text-xs">
                              <td colSpan={4} className="py-2">SUBTOTAL {v?.kode || vendorId}</td>
                              <td className="py-2 text-right tabular-nums">{formatRupiah(vGross)}</td>
                              <td className="py-2 text-right text-red-600 tabular-nums">{formatRupiah(vBiaya)}</td>
                              <td className="py-2 text-right text-emerald-700 tabular-nums">{formatRupiah(vNet)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 2. LAPORAN BULANAN */}
        {activeTab === 'laporan_bulanan' && (
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Rekap Harian Bulanan — {monthPrefix}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-3 px-3">Tanggal</th>
                    <th className="py-3 px-3 text-right">Peserta</th>
                    <th className="py-3 px-3 text-right">Pemasukan Bersih</th>
                    <th className="py-3 px-3 text-right">Pengeluaran</th>
                    <th className="py-3 px-3 text-right">Keuntungan Harian (Net)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bulananRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Belum ada data transaksi pada bulan {monthPrefix}.
                      </td>
                    </tr>
                  ) : (
                    bulananRows.map((r) => (
                      <tr key={r.tanggal}>
                        <td className="py-3 px-3 font-semibold">{formatTanggal(r.tanggal)}</td>
                        <td className="py-3 px-3 text-right tabular-nums">{r.peserta}</td>
                        <td className="py-3 px-3 text-right text-emerald-700 font-semibold tabular-nums">
                          {formatRupiah(r.netMasuk)}
                        </td>
                        <td className="py-3 px-3 text-right text-red-600 tabular-nums">{formatRupiah(r.keluar)}</td>
                        <td className="py-3 px-3 text-right font-extrabold text-brand-700 tabular-nums">
                          {formatRupiah(r.netMasuk - r.keluar)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {bulananRows.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200 font-bold">
                      <td className="py-3 px-3">TOTAL REKAPITULASI SEBULAN</td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        {bulananRows.reduce((s, r) => s + r.peserta, 0)}
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-700 tabular-nums">
                        {formatRupiah(bulananRows.reduce((s, r) => s + r.netMasuk, 0))}
                      </td>
                      <td className="py-3 px-3 text-right text-red-600 tabular-nums">
                        {formatRupiah(bulananRows.reduce((s, r) => s + r.keluar, 0))}
                      </td>
                      <td className="py-3 px-3 text-right text-brand-700 tabular-nums">
                        {formatRupiah(bulananRows.reduce((s, r) => s + (r.netMasuk - r.keluar), 0))}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        )}

        {/* 2b. LAPORAN TAHUNAN */}
        {activeTab === 'laporan_tahunan' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-400">Total Pemasukan Bersih ({tahun})</div>
                <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                  {formatRupiah(tahunanTotals.netMasuk)}
                </div>
                <div className="text-xs text-slate-500 mt-1">Gross Tarif: {formatRupiah(tahunanTotals.gross)}</div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-400">Total Pengeluaran ({tahun})</div>
                <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-1">
                  {formatRupiah(tahunanTotals.keluar)}
                </div>
                <div className="text-xs text-slate-500 mt-1">Biaya Proses: {formatRupiah(tahunanTotals.biaya)}</div>
              </div>
              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <div className="text-xs font-bold uppercase text-slate-400">Keuntungan Bersih ({tahun})</div>
                <div className={`text-2xl font-extrabold tabular-nums mt-1 ${tahunanTotals.laba >= 0 ? 'text-brand-700' : 'text-red-600'}`}>
                  {formatRupiah(tahunanTotals.laba)}
                </div>
                <div className="text-xs text-slate-500 mt-1">{tahunanTotals.peserta} peserta terdaftar</div>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Rekap Bulanan Tahunan — {tahun}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-3 px-3">Bulan</th>
                      <th className="py-3 px-3 text-right">Peserta</th>
                      <th className="py-3 px-3 text-right">Gross Tarif</th>
                      <th className="py-3 px-3 text-right">Biaya Proses</th>
                      <th className="py-3 px-3 text-right">Pemasukan Bersih</th>
                      <th className="py-3 px-3 text-right">Pengeluaran</th>
                      <th className="py-3 px-3 text-right">Laba Bersih (Net)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tahunanRows.map((r) => (
                      <tr key={r.bulan} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3 font-semibold">{r.namaBulan}</td>
                        <td className="py-3 px-3 text-right tabular-nums">{r.peserta}</td>
                        <td className="py-3 px-3 text-right tabular-nums">{formatRupiah(r.gross)}</td>
                        <td className="py-3 px-3 text-right text-red-600 tabular-nums">{formatRupiah(r.biaya)}</td>
                        <td className="py-3 px-3 text-right text-emerald-700 font-semibold tabular-nums">
                          {formatRupiah(r.netMasuk)}
                        </td>
                        <td className="py-3 px-3 text-right text-red-600 tabular-nums">{formatRupiah(r.keluar)}</td>
                        <td className={`py-3 px-3 text-right font-extrabold tabular-nums ${r.laba >= 0 ? 'text-brand-700' : 'text-red-600'}`}>
                          {formatRupiah(r.laba)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200 font-bold">
                      <td className="py-3 px-3">TOTAL TAHUNAN {tahun}</td>
                      <td className="py-3 px-3 text-right tabular-nums">{tahunanTotals.peserta}</td>
                      <td className="py-3 px-3 text-right tabular-nums">{formatRupiah(tahunanTotals.gross)}</td>
                      <td className="py-3 px-3 text-right text-red-600 tabular-nums">{formatRupiah(tahunanTotals.biaya)}</td>
                      <td className="py-3 px-3 text-right text-emerald-700 tabular-nums">{formatRupiah(tahunanTotals.netMasuk)}</td>
                      <td className="py-3 px-3 text-right text-red-600 tabular-nums">{formatRupiah(tahunanTotals.keluar)}</td>
                      <td className="py-3 px-3 text-right text-brand-700 tabular-nums">{formatRupiah(tahunanTotals.laba)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 3. LAPORAN KEUANGAN TERPADU (Neraca + Rugi Laba + UX Ramah Pemilik) */}
        {activeTab === 'laporan_keuangan' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-brand-50/60 border border-brand-200 p-4 text-xs sm:text-sm text-brand-950">
              <strong>Penjelasan Singkat Pemilik ({systemSettings?.namaPerusahaan}):</strong> Uang setoran masuk sebesar{' '}
              <strong className="tabular-nums">{formatRupiah(keuKasMasuk)}</strong>. Biaya proses SIM &amp; operasional
              sebesar <strong className="tabular-nums">{formatRupiah(keuBiayaProses + keuPengeluaran)}</strong>, sehingga{' '}
              <strong>uang kas bersih saat ini</strong> adalah{' '}
              <strong className="tabular-nums">{formatRupiah(keuLabaKas)}</strong>. Tagihan vendor yang masih perlu
              ditagih: <strong className="tabular-nums">{formatRupiah(keuPiutang)}</strong>.
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
              {/* Neraca Keuangan Sederhana */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Neraca Keuangan Sederhana</h3>
                <div className="space-y-2 text-xs sm:text-sm">
                  <div className="font-bold text-slate-500 uppercase text-[11px]">Aktiva (Harta &amp; Tagihan)</div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span>Kas Masuk (Setoran Diterima)</span>
                    <strong className="tabular-nums text-emerald-700">{formatRupiah(keuKasMasuk)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span>Piutang Vendor (Belum Lunas)</span>
                    <strong className="tabular-nums text-amber-700">{formatRupiah(keuPiutang)}</strong>
                  </div>
                  <div className="flex justify-between py-2 font-extrabold text-slate-900">
                    <span>TOTAL AKTIVA</span>
                    <span className="tabular-nums">{formatRupiah(keuKasMasuk + keuPiutang)}</span>
                  </div>

                  <div className="font-bold text-slate-500 uppercase text-[11px] pt-2">Pasiva (Kewajiban &amp; Saldo)</div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span>Titipan Lebih Bayar Vendor</span>
                    <strong className="tabular-nums text-sky-700">{formatRupiah(keuTitipan)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-100">
                    <span>Biaya Proses &amp; Operasional</span>
                    <strong className="tabular-nums text-red-600">{formatRupiah(keuBiayaProses + keuPengeluaran)}</strong>
                  </div>
                  <div className="flex justify-between py-2 font-extrabold text-brand-700">
                    <span>EKUITAS / SALDO BERSIH TERKUMPUL</span>
                    <span className="tabular-nums">{formatRupiah(keuLabaAkrual)}</span>
                  </div>
                </div>
              </div>

              {/* Laporan Rugi Laba (Akrual vs Kas Riil) */}
              <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Laporan Rugi Laba (P&amp;L)</h3>
                <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                    <div className="font-bold text-slate-900">Basis Akrual (Target Omset)</div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Omset</span>
                      <strong className="tabular-nums">{formatRupiah(keuOmset)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Biaya Proses</span>
                      <strong className="tabular-nums text-red-600">-{formatRupiah(keuBiayaProses)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Pengeluaran</span>
                      <strong className="tabular-nums text-red-600">-{formatRupiah(keuPengeluaran)}</strong>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex justify-between font-extrabold text-slate-900">
                      <span>Laba Akrual</span>
                      <span className="tabular-nums">{formatRupiah(keuLabaAkrual)}</span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-brand-50/60 border border-brand-200 p-3.5 space-y-2">
                    <div className="font-bold text-brand-900">Basis Kas (Uang Riil)</div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Uang Masuk</span>
                      <strong className="tabular-nums text-emerald-700">{formatRupiah(keuKasMasuk)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Biaya Proses</span>
                      <strong className="tabular-nums text-red-600">-{formatRupiah(keuBiayaProses)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Pengeluaran</span>
                      <strong className="tabular-nums text-red-600">-{formatRupiah(keuPengeluaran)}</strong>
                    </div>
                    <div className="pt-2 border-t border-brand-200 flex justify-between font-extrabold text-brand-800">
                      <span>Laba Riil</span>
                      <span className="tabular-nums">{formatRupiah(keuLabaKas)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Rekap Satuan Subvendor */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Rekap Satuan Subvendor</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-2.5">Subvendor</th>
                      <th className="py-2 px-2.5">Vendor</th>
                      <th className="py-2 px-2.5 text-right">Orang</th>
                      <th className="py-2 px-2.5 text-right">Omset</th>
                      <th className="py-2 px-2.5 text-right">Biaya Proses</th>
                      <th className="py-2 px-2.5 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {caloRows.map((r) => (
                      <tr key={r.org.id}>
                        <td className="py-2 px-2.5 font-bold text-slate-900">{r.org.nama}</td>
                        <td className="py-2 px-2.5 text-brand-700 font-semibold">{r.vendor?.kode || r.org.vendorId}</td>
                        <td className="py-2 px-2.5 text-right tabular-nums font-bold">{r.jumlahOrang}</td>
                        <td className="py-2 px-2.5 text-right tabular-nums">{formatRupiah(r.omset)}</td>
                        <td className="py-2 px-2.5 text-right tabular-nums text-red-600">{formatRupiah(r.biaya)}</td>
                        <td className="py-2 px-2.5 text-right tabular-nums font-bold text-emerald-700">
                          {formatRupiah(r.net)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 5. RINCIAN BIAYA PROSES (11 Komponen) */}
        {activeTab === 'laporan_rincian_biaya' && (
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Rincian Biaya Proses per Komponen ({rangeParticipants.length} peserta)
            </h3>
            <table className="w-full text-xs sm:text-sm text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <th className="py-3 px-4">Komponen Biaya</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4 text-right">Peserta Terkena</th>
                  <th className="py-3 px-4 text-right">Total Biaya Terakumulasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {costBreakdown.map((c) => (
                  <tr key={c.key}>
                    <td className="py-3 px-4 font-bold text-slate-900">{c.label}</td>
                    <td className="py-3 px-4 text-slate-600">{c.desc}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{c.count}</td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums">{formatRupiah(c.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-extrabold">
                  <td colSpan={3} className="py-3 px-4">GRAND TOTAL BIAYA PROSES</td>
                  <td className="py-3 px-4 text-right text-red-600 tabular-nums">{formatRupiah(keuBiayaProses)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* 6. RINCIAN PENGELUARAN */}
        {activeTab === 'laporan_rincian_pengeluaran' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Rekapitulasi Pengeluaran per Kategori</h3>
              <table className="w-full text-xs sm:text-sm text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-3 px-4">Kategori Beban</th>
                    <th className="py-3 px-4 text-right">Jumlah Transaksi</th>
                    <th className="py-3 px-4 text-right">Total Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expenseByCategory.map((cat) => (
                    <tr key={cat.kategori}>
                      <td className="py-3 px-4 font-bold text-slate-900">{cat.kategori}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{cat.count}</td>
                      <td className="py-3 px-4 text-right font-bold text-red-600 tabular-nums">
                        {formatRupiah(cat.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t border-slate-200 font-extrabold">
                    <td colSpan={2} className="py-3 px-4">TOTAL PENGELUARAN</td>
                    <td className="py-3 px-4 text-right text-red-600 tabular-nums">{formatRupiah(keuPengeluaran)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Daftar Riwayat Transaksi Pengeluaran</h3>
              <table className="w-full text-xs sm:text-sm text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-3">Tanggal</th>
                    <th className="py-2.5 px-3">Kategori</th>
                    <th className="py-2.5 px-3">Tipe</th>
                    <th className="py-2.5 px-3">Keterangan</th>
                    <th className="py-2.5 px-3 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rangeExpenses.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2.5 px-3">{formatTanggalPendek(e.tanggal)}</td>
                      <td className="py-2.5 px-3 font-semibold">{e.kategori}</td>
                      <td className="py-2.5 px-3">{e.tipeProses}</td>
                      <td className="py-2.5 px-3">{e.deskripsi}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-red-600 tabular-nums">
                        {formatRupiah(e.nominal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. LAPORAN PIUTANG VENDOR & SUBVENDOR (Beda Vendor Beda Tabel) */}
        {activeTab === 'laporan_piutang' && (
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900 px-1">Laporan Piutang Per Vendor &amp; Subvendor</h3>
            {vendorRows.map((r) => {
              const ops = r.operators || [];
              return (
                <div key={r.vendor.id} className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-brand-700">
                      VENDOR: {r.vendor.kode} — {r.vendor.nama} ({ops.length} subvendor)
                    </span>
                    <span className="tabular-nums">
                      Tagihan: <strong>{formatRupiah(r.totalTagihan)}</strong> · Bayar:{' '}
                      <strong className="text-emerald-700">{formatRupiah(r.totalSetoran)}</strong> ·{' '}
                      {r.kurangBayar > 0 ? (
                        <strong className="text-red-600">Sisa: {formatRupiah(r.kurangBayar)}</strong>
                      ) : r.lebihBayar > 0 ? (
                        <strong className="text-sky-700">Titipan: {formatRupiah(r.lebihBayar)}</strong>
                      ) : (
                        <strong className="text-emerald-700">Lunas</strong>
                      )}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2.5 px-4">Subvendor / Keterangan</th>
                          <th className="py-2.5 px-4 text-right">Total Tagihan</th>
                          <th className="py-2.5 px-4 text-right">Total Bayar</th>
                          <th className="py-2.5 px-4 text-right">Sisa / Titipan</th>
                          <th className="py-2.5 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        <tr className="bg-slate-50/40 font-semibold">
                          <td className="py-2.5 px-4">Total Vendor {r.vendor.kode}</td>
                          <td className="py-2.5 px-4 text-right tabular-nums">{formatRupiah(r.totalTagihan)}</td>
                          <td className="py-2.5 px-4 text-right text-emerald-700 tabular-nums">
                            {formatRupiah(r.totalSetoran)}
                          </td>
                          <td className="py-2.5 px-4 text-right tabular-nums">
                            {r.kurangBayar > 0 ? (
                              <span className="text-red-600">{formatRupiah(r.kurangBayar)}</span>
                            ) : r.lebihBayar > 0 ? (
                              <span className="text-sky-700">Titipan {formatRupiah(r.lebihBayar)}</span>
                            ) : (
                              'Rp 0'
                            )}
                          </td>
                          <td className="py-2.5 px-4">{r.statusPiutang}</td>
                        </tr>
                        {ops.map((opRow) => (
                          <tr key={`${r.vendor.id}-${opRow.op.id}`} className="text-xs">
                            <td className="py-2.5 px-4 pl-8 text-slate-700">
                              ↳ Subvendor: <strong className="text-slate-900">{opRow.op.nama}</strong>
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums">{formatRupiah(opRow.totalTagihan)}</td>
                            <td className="py-2.5 px-4 text-right text-emerald-700 font-semibold tabular-nums">
                              {formatRupiah(opRow.totalSetoran)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold tabular-nums">
                              {opRow.kurangBayar > 0 ? (
                                <span className="text-red-600">{formatRupiah(opRow.kurangBayar)}</span>
                              ) : opRow.lebihBayar > 0 ? (
                                <span className="text-sky-700">Titipan {formatRupiah(opRow.lebihBayar)}</span>
                              ) : (
                                'Rp 0'
                              )}
                            </td>
                            <td className="py-2.5 px-4 font-semibold">{opRow.statusPiutang}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ReportPreviewModal
        open={showPreview}
        onClose={() => setShowPreview(false)}
        {...(showPreview ? buildPreviewProps() : {})}
      />
    </div>
  );
}
