import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  FileText,
  Edit3,
  Trash2,
  Download,
  RotateCcw,
  ArrowRight,
  Search,
  Eye,
  CreditCard,
  CircleDollarSign,
  BellRing,
  Printer,
  ChevronRight,
  ChevronDown,
  FileSpreadsheet,
} from 'lucide-react';
import { PAYMENT_METHODS, PAYMENT_TYPES, ROLES } from '../data/mockData';
import {
  computePeroranganSummary,
  computeVendorSummary,
  formatRupiah,
  formatTanggal,
  formatTanggalPendek,
  getDueBadgeMeta,
  getTodayISO,
} from '../utils/formatters';
import { exportWorkbookXlsx } from '../utils/exportExcel';
import TagihanH1View from './TagihanH1View';

export default function PembayaranView({
  currentUser,
  vendors,
  peroranganList = [],
  participants,
  payments,
  invoices = [],
  globalVendorId,
  mode = 'piutang_tagihan', // 'riwayat' | 'piutang_tagihan'
  initialTab = 'piutang',
  onOpenAddPayment,
  onOpenQuickPay,
  onOpenVendorDetail,
  onOpenEditPayment,
  onDeletePayment,
  onOpenKwitansi,
  onAddInvoice,
  onMarkInvoicePaid,
  onDeleteInvoice,
}) {
  const isRiwayatMode = mode === 'riwayat';
  const [activeTab, setActiveTab] = useState(
    isRiwayatMode ? 'pembayaran' : initialTab === 'tagihan' ? 'tagihan' : 'piutang'
  );
  // Filters for Riwayat Pembayaran tab
  const [operatorFilter, setOperatorFilter] = useState('ALL');
  const [jenisFilter, setJenisFilter] = useState('ALL');
  const [metodeFilter, setMetodeFilter] = useState('ALL');
  const [tglDari, setTglDari] = useState('');
  const [tglSampai, setTglSampai] = useState('');
  const [search, setSearch] = useState('');

  // Filters for Rekap Piutang tab
  const [tipeFilter, setTipeFilter] = useState('ALL');
  const [statusPiutangFilter, setStatusPiutangFilter] = useState('ALL');
  const [piutangOperatorFilter, setPiutangOperatorFilter] = useState('ALL');
  const [expandedVendors, setExpandedVendors] = useState({});
  const [expandedPiutangOperators, setExpandedPiutangOperators] = useState({});
  const [tagihanRincian, setTagihanRincian] = useState(true);
  const [tagihanPrintOpen, setTagihanPrintOpen] = useState(false);
  const [tagihanVendorFilter, setTagihanVendorFilter] = useState('ALL'); // 'ALL' | <vendorId>
  const [tagihanLayoutMode, setTagihanLayoutMode] = useState('PER_VENDOR'); // 'PER_VENDOR' | 'GABUNGAN'

  useEffect(() => {
    setTagihanVendorFilter(globalVendorId !== 'ALL' ? globalVendorId : 'ALL');
  }, [globalVendorId]);

  useEffect(() => {
    if (!tagihanPrintOpen) return undefined;
    document.body.classList.add('report-preview-open');
    return () => document.body.classList.remove('report-preview-open');
  }, [tagihanPrintOpen]);

  const toggleVendorExpand = (vendorId) => {
    setExpandedVendors((prev) => ({ ...prev, [vendorId]: !prev[vendorId] }));
  };

  const togglePiutangOperatorExpand = (key) => {
    setExpandedPiutangOperators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const getPesertaPayInfo = (p) => {
    const tarif = Number(p.tarif) || 0;
    const paid = Math.max(0, Number(p.jumlahBayar) || 0);
    const sisa = Math.max(0, tarif - paid);
    const status = tarif > 0 && paid >= tarif ? 'Lunas' : paid > 0 ? 'DP' : 'Belum Bayar';
    return { tarif, paid, sisa, status };
  };

  useEffect(() => {
    if (isRiwayatMode) {
      setActiveTab('pembayaran');
    } else if (initialTab === 'tagihan' || initialTab === 'piutang') {
      setActiveTab(initialTab);
    } else {
      setActiveTab('piutang');
    }
  }, [initialTab, isRiwayatMode]);

  const canModify =
    currentUser.role === ROLES.SUPER_ADMIN ||
    currentUser.role === ROLES.ADMIN_INPUT ||
    currentUser.role === ROLES.OPERATOR;
  const canDelete = currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;

  const scopedOperators = useMemo(
    () => peroranganList.filter((o) => globalVendorId === 'ALL' || o.vendorId === globalVendorId),
    [peroranganList, globalVendorId]
  );

  const getOperatorObj = (orgId) =>
    orgId ? peroranganList.find((o) => o.id === orgId) || null : null;

  const getOperatorLabel = (orgId) => {
    if (!orgId) return 'Umum Vendor';
    return getOperatorObj(orgId)?.nama || 'Subvendor';
  };

  const urgentInvoiceCount = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== 'lunas')
      .filter((inv) => globalVendorId === 'ALL' || inv.vendorId === globalVendorId)
      .filter((inv) => ['terlambat', 'hari_ini', 'h_minus_1'].includes(getDueBadgeMeta(inv.dueDate, inv.status).code))
      .length;
  }, [invoices, globalVendorId]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments
      .filter((p) => {
        if (globalVendorId !== 'ALL' && p.vendorId !== globalVendorId) return false;
        if (operatorFilter === 'UMUM' && p.peroranganId) return false;
        if (operatorFilter !== 'ALL' && operatorFilter !== 'UMUM' && p.peroranganId !== operatorFilter) return false;
        if (jenisFilter !== 'ALL' && p.jenis !== jenisFilter) return false;
        if (metodeFilter !== 'ALL' && p.metode !== metodeFilter) return false;
        if (tglDari && p.tanggal < tglDari) return false;
        if (tglSampai && p.tanggal > tglSampai) return false;
        if (q) {
          const v = vendors.find((ven) => ven.id === p.vendorId);
          const op = getOperatorObj(p.peroranganId);
          const hay = `${p.noPembayaran} ${p.keterangan} ${v?.kode || ''} ${v?.nama || ''} ${op?.nama || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : 0));
  }, [payments, globalVendorId, operatorFilter, jenisFilter, metodeFilter, tglDari, tglSampai, search, vendors, peroranganList]);

  const totalFiltered = useMemo(
    () => filteredPayments.reduce((sum, p) => sum + (Number(p.nominal) || 0), 0),
    [filteredPayments]
  );

  const summaryByVendor = useMemo(() => {
    const map = {};
    for (const v of vendors) {
      map[v.id] = computeVendorSummary(v.id, participants, payments);
    }
    return map;
  }, [vendors, participants, payments]);

  const summaryByOperator = useMemo(() => {
    const map = {};
    for (const op of peroranganList) {
      map[op.id] = computePeroranganSummary(op.id, participants, payments);
    }
    return map;
  }, [peroranganList, participants, payments]);

  const piutangParticipants = useMemo(() => {
    if (tipeFilter === 'ALL') return participants;
    return participants.filter((p) => p.tipeProses === tipeFilter);
  }, [participants, tipeFilter]);

  const piutangRows = useMemo(() => {
    return vendors
      .filter((v) => globalVendorId === 'ALL' || v.id === globalVendorId)
      .map((v) => {
        const vendorSummary = computeVendorSummary(v.id, piutangParticipants, payments);
        const vOps = peroranganList
          .filter((o) => o.vendorId === v.id)
          .filter((o) => piutangOperatorFilter === 'ALL' || o.id === piutangOperatorFilter)
          .map((op) => {
            const summary = computePeroranganSummary(
              op.id,
              piutangParticipants.filter((p) => p.vendorId === v.id),
              payments.filter((pay) => pay.vendorId === v.id)
            );
            const participantsWithPay = [...summary.participants]
              .map((p) => ({ ...p, payInfo: getPesertaPayInfo(p) }))
              .sort((a, b) => b.payInfo.sisa - a.payInfo.sisa);
            return {
              op,
              ...summary,
              participantsWithPay,
              unpaidCount: participantsWithPay.filter((p) => p.payInfo.sisa > 0).length,
            };
          });

        // Handle any direct participants/payments without subvendor on this vendor
        const directParticipants = piutangParticipants
          .filter((p) => p.vendorId === v.id && !p.peroranganId)
          .map((p) => ({ ...p, payInfo: getPesertaPayInfo(p) }))
          .sort((a, b) => b.payInfo.sisa - a.payInfo.sisa);
        const directPayments = payments.filter((pay) => pay.vendorId === v.id && !pay.peroranganId);
        const directTagihan = directParticipants.reduce((s, p) => s + p.payInfo.tarif, 0);
        const directSetoran = directPayments.reduce((s, p) => s + (Number(p.nominal) || 0), 0);
        const hasDirect = directParticipants.length > 0 || directPayments.length > 0;
        const directDiff = directTagihan - directSetoran;
        const directRow =
          hasDirect && (piutangOperatorFilter === 'ALL' || piutangOperatorFilter === 'UMUM')
            ? {
                op: { id: '', vendorId: v.id, nama: 'Umum Vendor (Tanpa Subvendor)', telepon: '' },
                totalPeserta: directParticipants.length,
                totalTagihan: directTagihan,
                totalSetoran: directSetoran,
                kurangBayar: directDiff > 0 ? directDiff : 0,
                lebihBayar: directDiff < 0 ? Math.abs(directDiff) : 0,
                participantsWithPay: directParticipants,
                unpaidCount: directParticipants.filter((p) => p.payInfo.sisa > 0).length,
                statusPiutang:
                  directTagihan === 0 && directSetoran === 0
                    ? 'Lunas'
                    : directDiff < 0
                    ? 'Titipan'
                    : directDiff === 0
                    ? 'Lunas'
                    : directSetoran > 0
                    ? 'Sebagian'
                    : 'Belum Bayar',
                progressPct:
                  directTagihan > 0
                    ? Math.min(100, Math.round((directSetoran / directTagihan) * 100))
                    : directSetoran > 0
                    ? 100
                    : 0,
              }
            : null;

        return {
          vendor: v,
          operators: directRow ? [...vOps, directRow] : vOps,
          ...vendorSummary,
        };
      })
      .filter((row) => {
        if (piutangOperatorFilter !== 'ALL' && row.operators.length === 0) return false;
        return statusPiutangFilter === 'ALL' || row.statusPiutang === statusPiutangFilter;
      });
  }, [vendors, peroranganList, globalVendorId, piutangParticipants, payments, statusPiutangFilter, piutangOperatorFilter]);

  const allVendorSummaryRows = useMemo(() => {
    return vendors
      .filter((v) => globalVendorId === 'ALL' || v.id === globalVendorId)
      .map((v) => ({
        vendor: v,
        participants: participants.filter((p) => p.vendorId === v.id),
        operators: peroranganList
          .filter((o) => o.vendorId === v.id)
          .map((op) => ({
            op,
            ...computePeroranganSummary(op.id, participants, payments),
          })),
        ...computeVendorSummary(v.id, participants, payments),
      }));
  }, [vendors, peroranganList, globalVendorId, participants, payments]);

  const filteredTagihanRows = useMemo(() => {
    if (tagihanVendorFilter === 'ALL') return allVendorSummaryRows;
    return allVendorSummaryRows.filter((r) => r.vendor.id === tagihanVendorFilter);
  }, [allVendorSummaryRows, tagihanVendorFilter]);

  const tagihanGrandTotals = useMemo(() => {
    const pesertaList = filteredTagihanRows.flatMap((r) =>
      (r.participants || []).map((p) => ({ ...p, vendorObj: r.vendor }))
    );
    return {
      totalPeserta: pesertaList.length,
      totalTagihan: filteredTagihanRows.reduce((s, r) => s + r.totalTagihan, 0),
      totalSetoran: filteredTagihanRows.reduce((s, r) => s + r.totalSetoran, 0),
      kurangBayar: filteredTagihanRows.reduce((s, r) => s + r.kurangBayar, 0),
      lebihBayar: filteredTagihanRows.reduce((s, r) => s + r.lebihBayar, 0),
      pesertaList,
    };
  }, [filteredTagihanRows]);

  const handleExportTagihanExcel = () => {
    const cTitle = (v) => ({ v, s: 1 });
    const cSub = (v) => ({ v, s: 2 });
    const cHead = (v) => ({ v, s: 3 });
    const cTxt = (v) => ({ v, s: 4 });
    const cRp = (v) => ({ v: Number(v) || 0, s: 5, t: 'n' });
    const cTotL = (v) => ({ v, s: 7 });
    const cTotRp = (v) => ({ v: Number(v) || 0, s: 8, t: 'n' });

    const buildRows = (title, sub, list, totals) => [
      [cTitle(title)],
      [cSub(sub)],
      [],
      [
        cHead('No'),
        cHead('No. List'),
        cHead('Tgl Input'),
        cHead('Vendor'),
        cHead('Subvendor'),
        cHead('Nama Lengkap'),
        cHead('Gol. SIM'),
        cHead('Tagihan (Rp)'),
        cHead('Sudah Bayar (Rp)'),
        cHead('Sisa (Rp)'),
        cHead('Status Bayar'),
      ],
      ...list.map((p, idx) => {
        const v = p.vendorObj || vendors.find((ven) => ven.id === p.vendorId);
        const info = getPesertaPayInfo(p);
        return [
          cTxt(idx + 1),
          cTxt(p.noList || p.noReg),
          cTxt(p.tanggalDaftar || '-'),
          cTxt(v ? `${v.kode} — ${v.nama}` : p.vendorId),
          cTxt(getOperatorLabel(p.peroranganId)),
          cTxt(p.nama),
          cTxt(p.jenisSim),
          cRp(info.tarif),
          cRp(info.paid),
          cRp(info.sisa),
          cTxt(info.status),
        ];
      }),
      [
        cTotL('TOTAL'),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(''),
        cTotL(`${list.length} Peserta`),
        cTotL(''),
        cTotRp(totals.totalTagihan),
        cTotRp(totals.totalSetoran),
        cTotRp(totals.kurangBayar),
        cTotL(totals.lebihBayar > 0 ? `Titipan ${formatRupiah(totals.lebihBayar)}` : ''),
      ],
    ];

    const colWidths = [6, 12, 13, 22, 20, 24, 12, 16, 16, 16, 14];
    const todayStr = getTodayISO();

    if (tagihanVendorFilter !== 'ALL' && filteredTagihanRows.length === 1) {
      const row = filteredTagihanRows[0];
      const name = `${row.vendor.kode} - ${row.vendor.nama}`;
      exportWorkbookXlsx(`tagihan-vendor-${row.vendor.kode.toLowerCase()}-${todayStr}.xlsx`, [
        {
          name: name.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || row.vendor.kode,
          rows: buildRows(
            `TAGIHAN VENDOR — ${name}`,
            `PIC: ${row.vendor.pic || '-'} | Total Peserta: ${row.totalPeserta} | Tanggal Ekspor: ${formatTanggalPendek(todayStr)}`,
            row.participants || [],
            row
          ),
          colWidths,
        },
      ]);
      return;
    }

    if (tagihanLayoutMode === 'PER_VENDOR') {
      const sheets = filteredTagihanRows.map((row) => {
        const raw = `${row.vendor.kode} - ${row.vendor.nama}`;
        return {
          name: raw.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || row.vendor.kode,
          rows: buildRows(
            `TAGIHAN VENDOR — ${raw}`,
            `PIC: ${row.vendor.pic || '-'} | Total Peserta: ${row.totalPeserta} | Tanggal Ekspor: ${formatTanggalPendek(todayStr)}`,
            row.participants || [],
            row
          ),
          colWidths,
        };
      });
      if (sheets.length === 0) return;
      exportWorkbookXlsx(`tagihan-per-vendor-${todayStr}.xlsx`, sheets);
      return;
    }

    exportWorkbookXlsx(`tagihan-keseluruhan-${todayStr}.xlsx`, [
      {
        name: 'Tagihan Keseluruhan',
        rows: buildRows(
          'TAGIHAN KESELURUHAN (SEMUA VENDOR)',
          `Total Vendor: ${filteredTagihanRows.length} | Total Peserta: ${tagihanGrandTotals.totalPeserta} | Tanggal Ekspor: ${formatTanggalPendek(todayStr)}`,
          tagihanGrandTotals.pesertaList,
          tagihanGrandTotals
        ),
        colWidths,
      },
    ]);
  };

  const piutangTotals = useMemo(() => {
    return {
      tagihan: piutangRows.reduce((s, r) => s + r.totalTagihan, 0),
      dibayar: piutangRows.reduce((s, r) => s + r.totalSetoran, 0),
      kurang: piutangRows.reduce((s, r) => s + r.kurangBayar, 0),
      lebih: piutangRows.reduce((s, r) => s + r.lebihBayar, 0),
    };
  }, [piutangRows]);

  const jenisBadgeClass = (jenis) => {
    if (jenis === 'Pelunasan') return 'bg-emerald-100 text-emerald-800';
    if (jenis === 'Cicilan') return 'bg-amber-100 text-amber-800';
    return 'bg-blue-100 text-blue-700';
  };

  const statusPiutangBadge = (st) => {
    if (st === 'Lunas') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (st === 'Titipan') return 'bg-sky-50 text-sky-700 border-sky-200';
    if (st === 'Sebagian') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-red-50 text-red-700 border-red-200';
  };

  const handleExportCSV = () => {
    const headers = [
      'No Pembayaran',
      'Tanggal',
      'Kode Vendor',
      'Nama Vendor',
      'Subvendor',
      'Jenis',
      'Metode',
      'Nominal',
      'Keterangan',
    ];
    const rows = filteredPayments.map((p) => {
      const v = vendors.find((ven) => ven.id === p.vendorId);
      return [
        p.noPembayaran,
        p.tanggal,
        v?.kode || p.vendorId,
        v?.nama || '',
        getOperatorLabel(p.peroranganId),
        p.jenis,
        p.metode,
        p.nominal,
        `"${String(p.keterangan || '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pembayaran-vendor-operator-${globalVendorId.toLowerCase()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const renderBalanceCell = (payment) => {
    const opSummary = payment.peroranganId ? summaryByOperator[payment.peroranganId] : null;
    const vSummary = summaryByVendor[payment.vendorId];
    const target = opSummary || vSummary;
    if (!target) return <span className="text-slate-400">-</span>;
    const scopeLabel = opSummary ? `Subvendor` : `Vendor`;

    if (target.kurangBayar > 0) {
      return (
        <div className="inline-flex flex-col items-end gap-0.5">
          <span className="font-bold text-red-600 tabular-nums">{formatRupiah(target.kurangBayar)}</span>
          <span className="text-[10px] text-slate-400">Sisa {scopeLabel}</span>
        </div>
      );
    }
    if (target.lebihBayar > 0) {
      return (
        <div className="inline-flex flex-col items-end gap-0.5">
          <span className="inline-flex px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold tabular-nums">
            Titipan {formatRupiah(target.lebihBayar)}
          </span>
          <span className="text-[10px] text-slate-400">{scopeLabel}</span>
        </div>
      );
    }
    return (
      <div className="inline-flex flex-col items-end gap-0.5">
        <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
          Lunas
        </span>
        <span className="text-[10px] text-slate-400">{scopeLabel}</span>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 4 Unified KPI Cards */}
      <div className={`grid sm:grid-cols-2 ${isRiwayatMode ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4`}>
        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">Total Tagihan</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">
            {formatRupiah(piutangTotals.tagihan)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Total biaya peserta vendor &amp; operator</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">Sudah Dibayar (Kas Masuk)</div>
          <div className="text-2xl font-extrabold text-emerald-600 tabular-nums mt-1">
            {formatRupiah(isRiwayatMode ? totalFiltered : piutangTotals.dibayar)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {filteredPayments.length} transaksi setoran DP, cicilan &amp; pelunasan
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-400">Sisa Piutang (Belum Lunas)</div>
          <div className="text-2xl font-extrabold text-red-600 tabular-nums mt-1">
            {formatRupiah(piutangTotals.kurang)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {piutangTotals.lebih > 0
              ? `Catatan: Ada saldo titipan ${formatRupiah(piutangTotals.lebih)}`
              : 'Jumlah yang masih harus ditagih'}
          </div>
        </div>

        {!isRiwayatMode && (
          <button
            type="button"
            onClick={() => setActiveTab('tagihan')}
            className="rounded-2xl bg-white border border-slate-200 hover:border-brand-500 p-5 text-left flex flex-col justify-center transition-colors"
          >
            <span className="text-sm font-bold text-brand-700 flex items-center gap-1.5">
              <span>Tagihan &amp; Jatuh Tempo</span>
              <ArrowRight className="w-4 h-4" />
            </span>
            <span className="text-xs text-slate-500 mt-1">
              {urgentInvoiceCount > 0
                ? `${urgentInvoiceCount} tagihan butuh tindak lanjut (besok / telat)`
                : 'Semua jadwal tagihan aman terkendali'}
            </span>
          </button>
        )}
      </div>

      {/* Header / Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200 p-2">
        {isRiwayatMode ? (
          <div className="flex items-center gap-2 px-3 py-1.5">
            <CreditCard className="w-4 h-4 text-brand-600" />
            <span className="text-sm font-bold text-slate-900">
              Riwayat Pembayaran ({filteredPayments.length})
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('piutang')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors ${
                activeTab === 'piutang'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <CircleDollarSign className="w-4 h-4" />
              <span>Rekap Piutang Vendor &amp; Subvendor ({piutangRows.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tagihan')}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors ${
                activeTab === 'tagihan'
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <BellRing className="w-4 h-4" />
              <span>Tagihan</span>
              {urgentInvoiceCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'tagihan'
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}
                >
                  {urgentInvoiceCount}
                </span>
              )}
            </button>
          </div>
        )}

        {canModify && (
          <button
            type="button"
            onClick={() => (onOpenQuickPay ? onOpenQuickPay({ jenis: 'Cicilan', nominal: '' }) : onOpenAddPayment?.())}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Cicilan / Setoran</span>
          </button>
        )}
      </div>

      {/* TAB 1: RIWAYAT PEMBAYARAN / SETORAN */}
      {activeTab === 'pembayaran' && (
        <>
          <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari No. Pembayaran, vendor, subvendor, atau keterangan..."
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm focus:border-brand-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {(operatorFilter !== 'ALL' || jenisFilter !== 'ALL' || metodeFilter !== 'ALL' || tglDari || tglSampai || search) && (
                  <button
                    type="button"
                    onClick={() => {
                      setOperatorFilter('ALL');
                      setJenisFilter('ALL');
                      setMetodeFilter('ALL');
                      setTglDari('');
                      setTglSampai('');
                      setSearch('');
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleExportCSV}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Subvendor</label>
                <select
                  value={operatorFilter}
                  onChange={(e) => setOperatorFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
                >
                  <option value="ALL">Semua Subvendor</option>
                  <option value="UMUM">Umum / Langsung Vendor</option>
                  {scopedOperators.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.nama} ({op.vendorId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Jenis Setoran</label>
                <select
                  value={jenisFilter}
                  onChange={(e) => setJenisFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
                >
                  <option value="ALL">Semua Jenis</option>
                  {PAYMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Metode</label>
                <select
                  value={metodeFilter}
                  onChange={(e) => setMetodeFilter(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
                >
                  <option value="ALL">Semua Metode</option>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Dari Tanggal</label>
                <input
                  type="date"
                  value={tglDari}
                  onChange={(e) => setTglDari(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sampai Tanggal</label>
                <input
                  type="date"
                  value={tglSampai}
                  onChange={(e) => setTglSampai(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm"
                />
              </div>
            </div>
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 px-3">No. &amp; Tanggal</th>
                    <th className="py-3 px-3">Vendor &amp; Subvendor</th>
                    <th className="py-3 px-3">Jenis &amp; Metode</th>
                    <th className="py-3 px-3 text-right">Nominal Setor</th>
                    <th className="py-3 px-3 text-right">Sisa / Kurang Bayar</th>
                    <th className="py-3 px-3">Keterangan</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Belum ada data pembayaran yang sesuai dengan filter.
                      </td>
                    </tr>
                  ) : (
                    filteredPayments.map((p) => {
                      const vendor = vendors.find((v) => v.id === p.vendorId);
                      const operator = getOperatorObj(p.peroranganId);
                      const pesertaObj = p.pesertaId ? participants.find((ps) => ps.id === p.pesertaId) : null;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-semibold text-slate-800 text-xs sm:text-sm">{p.noPembayaran}</div>
                            <div className="text-xs text-slate-400">{formatTanggal(p.tanggal)}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-brand-700">{vendor?.kode || p.vendorId} — {vendor?.nama || '-'}</div>
                            <div className="text-xs text-slate-600 mt-0.5">
                              Subvendor:{' '}
                              <span className={operator ? 'font-semibold text-slate-900' : 'text-slate-400'}>
                                {operator ? operator.nama : 'Umum Vendor'}
                              </span>
                            </div>
                            {pesertaObj && (
                              <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                                Pembuat SIM: {pesertaObj.nama} ({pesertaObj.jenisSim})
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${jenisBadgeClass(
                                p.jenis
                              )}`}
                            >
                              {p.jenis}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-1">{p.metode}</div>
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold text-emerald-600 tabular-nums whitespace-nowrap">
                            {formatRupiah(p.nominal)}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">{renderBalanceCell(p)}</td>
                          <td className="py-3 px-3 text-xs text-slate-600 max-w-[180px]">{p.keterangan || '-'}</td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => onOpenKwitansi(p)}
                                title="Cetak Kwitansi"
                                className="p-1.5 rounded-lg text-slate-500 hover:text-brand-600 hover:bg-brand-50"
                              >
                                <FileText className="w-4 h-4" />
                              </button>
                              {canModify && (
                                <button
                                  type="button"
                                  onClick={() => onOpenEditPayment(p)}
                                  title="Koreksi Pembayaran"
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Hapus pembayaran ${p.noPembayaran}?`)) {
                                      onDeletePayment(p.id);
                                    }
                                  }}
                                  title="Hapus Pembayaran"
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredPayments.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 border-t border-slate-200 font-bold text-sm">
                      <td colSpan={3} className="py-3 px-3 text-slate-700">
                        Total Setoran ({filteredPayments.length} data)
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-600 tabular-nums">
                        {formatRupiah(totalFiltered)}
                      </td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {filteredPayments.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-6 text-center text-sm text-slate-500">
                Belum ada data pembayaran yang sesuai filter.
              </div>
            ) : (
              filteredPayments.map((p) => {
                const vendor = vendors.find((v) => v.id === p.vendorId);
                const operator = getOperatorObj(p.peroranganId);
                return (
                  <div key={p.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-400">
                          {p.noPembayaran} · {formatTanggal(p.tanggal)}
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-0.5">
                          {vendor ? `${vendor.kode} — ${vendor.nama}` : p.vendorId}
                        </div>
                        <div className="text-xs font-semibold text-brand-700">
                          Subvendor: {operator ? operator.nama : 'Umum Vendor'}
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${jenisBadgeClass(p.jenis)}`}>
                        {p.jenis}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[11px] text-slate-500">Nominal Setoran ({p.metode})</div>
                        <div className="text-lg font-extrabold text-emerald-600 tabular-nums">
                          {formatRupiah(p.nominal)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-500">Sisa Tagihan</div>
                        <div>{renderBalanceCell(p)}</div>
                      </div>
                    </div>

                    {p.keterangan && p.keterangan !== '-' && (
                      <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2">{p.keterangan}</div>
                    )}

                    <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => onOpenKwitansi(p)}
                        className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5 text-brand-600" />
                        <span>Kwitansi</span>
                      </button>
                      {canModify && (
                        <button
                          type="button"
                          onClick={() => onOpenEditPayment(p)}
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                        >
                          Edit
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Hapus pembayaran ${p.noPembayaran}?`)) onDeletePayment(p.id);
                          }}
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-600"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* TAB 2: REKAP PIUTANG VENDOR & SUBVENDOR */}
      {activeTab === 'piutang' && (
        <>
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={piutangOperatorFilter}
                onChange={(e) => setPiutangOperatorFilter(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
              >
                <option value="ALL">Semua Subvendor</option>
                <option value="UMUM">Umum Vendor (Tanpa Subvendor)</option>
                {scopedOperators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.nama} ({op.vendorId})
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

              <select
                value={statusPiutangFilter}
                onChange={(e) => setStatusPiutangFilter(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:text-sm bg-white"
              >
                <option value="ALL">Semua Status Piutang</option>
                <option value="Belum Bayar">Belum Bayar</option>
                <option value="Sebagian">Sebagian</option>
                <option value="Lunas">Lunas</option>
                <option value="Titipan">Titipan / Lebih Bayar</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportTagihanExcel}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel Tagihan
              </button>
              <button
                type="button"
                onClick={() => setTagihanPrintOpen(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak Tagihan (PDF)
              </button>
            </div>
          </div>

          {/* Desktop Table with Vendor + Subvendor Breakdown */}
          <div className="hidden md:block rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <th className="py-3.5 px-4">Vendor &amp; Subvendor</th>
                  <th className="py-3.5 px-4 text-right">Total Tagihan</th>
                  <th className="py-3.5 px-4 text-right">Sudah Dibayar</th>
                  <th className="py-3.5 px-4 text-right">Sisa / Titipan</th>
                  <th className="py-3.5 px-4 w-44">Progres</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {piutangRows.map((r) => {
                  const hasOperators = r.operators.length > 0;
                  const isExpanded = Boolean(expandedVendors[r.vendor.id]);
                  return (
                  <React.Fragment key={r.vendor.id}>
                    <tr
                      onClick={() => hasOperators && toggleVendorExpand(r.vendor.id)}
                      className={`bg-slate-50/50 hover:bg-slate-100/70 ${hasOperators ? 'cursor-pointer' : ''}`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-2">
                          {hasOperators ? (
                            <span className="mt-0.5 text-slate-400 shrink-0">
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </span>
                          ) : (
                            <span className="w-4 shrink-0" />
                          )}
                          <div>
                            <div className="font-bold text-slate-900">
                              {r.vendor.kode} — {r.vendor.nama}
                            </div>
                            <div className="text-xs text-slate-500">
                              {r.totalPeserta} peserta · PIC: {r.vendor.pic} ·{' '}
                              <span className={hasOperators ? 'text-brand-700 font-semibold' : ''}>
                                {r.operators.length} operator{hasOperators ? (isExpanded ? ' (tutup)' : ' (klik lihat)') : ''}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold tabular-nums">
                        {formatRupiah(r.totalTagihan)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-700 tabular-nums">
                        {formatRupiah(r.totalSetoran)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold tabular-nums">
                        {r.kurangBayar > 0 ? (
                          <span className="text-red-600">{formatRupiah(r.kurangBayar)}</span>
                        ) : r.lebihBayar > 0 ? (
                          <span className="text-sky-700">Titipan {formatRupiah(r.lebihBayar)}</span>
                        ) : (
                          <span className="text-emerald-700">Rp 0</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                r.kurangBayar === 0 ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                              style={{ width: `${r.progressPct}%` }}
                            />
                          </div>
                          <span className="text-xs font-bold text-slate-600 tabular-nums w-9 text-right">
                            {r.progressPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${statusPiutangBadge(
                            r.statusPiutang
                          )}`}
                        >
                          {r.statusPiutang === 'Titipan' ? 'Titipan / Lebih' : r.statusPiutang}
                        </span>
                      </td>
                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {canModify && onOpenQuickPay && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenQuickPay({
                                  vendorId: r.vendor.id,
                                  peroranganId: '',
                                  nominal: r.kurangBayar > 0 ? r.kurangBayar : '',
                                  jenis: 'Cicilan',
                                  keterangan: `Setoran langsung vendor ${r.vendor.kode}`,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                            >
                              Catat Bayar
                            </button>
                          )}
                          {onOpenVendorDetail && (
                            <button
                              type="button"
                              onClick={() => onOpenVendorDetail(r.vendor.id)}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center gap-1"
                            >
                              <Eye className="w-3.5 h-3.5" /> Detail
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Subvendor Sub-Rows (Tampil hanya saat vendor diklik) */}
                    {isExpanded && r.operators.map((opRow) => {
                      const opKey = `${r.vendor.id}-${opRow.op.id || 'umum'}`;
                      const hasPeserta = (opRow.participantsWithPay || []).length > 0;
                      const isOpExpanded = Boolean(expandedPiutangOperators[opKey]);
                      return (
                        <React.Fragment key={opKey}>
                          <tr
                            onClick={() => hasPeserta && togglePiutangOperatorExpand(opKey)}
                            className={`hover:bg-slate-50/70 text-xs ${hasPeserta ? 'cursor-pointer' : ''}`}
                          >
                            <td className="py-2.5 pl-10 pr-4">
                              <div className="flex items-start gap-1.5">
                                {hasPeserta ? (
                                  <span className="mt-0.5 text-slate-400 shrink-0">
                                    {isOpExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                  </span>
                                ) : (
                                  <span className="text-slate-400">↳</span>
                                )}
                                <div>
                                  <div className="font-bold text-slate-800">
                                    {opRow.op.id ? `Subvendor: ${opRow.op.nama}` : opRow.op.nama}
                                  </div>
                                  <div className="text-[11px] text-slate-400">
                                    {opRow.totalPeserta} peserta
                                    {opRow.op.telepon && opRow.op.telepon !== '-' ? ` · ${opRow.op.telepon}` : ''}
                                    {hasPeserta && (
                                      <span className="ml-1.5">
                                        ·{' '}
                                        {opRow.unpaidCount > 0 ? (
                                          <span className="text-red-600 font-semibold">{opRow.unpaidCount} belum lunas</span>
                                        ) : (
                                          <span className="text-emerald-700 font-semibold">semua lunas</span>
                                        )}
                                        <span className="text-brand-700 ml-1">
                                          ({isOpExpanded ? 'tutup' : 'klik lihat pembuat SIM'})
                                        </span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-right font-semibold text-slate-700 tabular-nums">
                              {formatRupiah(opRow.totalTagihan)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-emerald-700 tabular-nums">
                              {formatRupiah(opRow.totalSetoran)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold tabular-nums">
                              {opRow.kurangBayar > 0 ? (
                                <span className="text-red-600">{formatRupiah(opRow.kurangBayar)}</span>
                              ) : opRow.lebihBayar > 0 ? (
                                <span className="text-sky-700">Titipan {formatRupiah(opRow.lebihBayar)}</span>
                              ) : (
                                <span className="text-emerald-700">Rp 0</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      opRow.kurangBayar === 0 ? 'bg-emerald-500' : 'bg-amber-500'
                                    }`}
                                    style={{ width: `${opRow.progressPct}%` }}
                                  />
                                </div>
                                <span className="text-[11px] font-bold text-slate-500 tabular-nums w-9 text-right">
                                  {opRow.progressPct}%
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${statusPiutangBadge(
                                  opRow.statusPiutang
                                )}`}
                              >
                                {opRow.statusPiutang === 'Titipan' ? 'Titipan / Lebih' : opRow.statusPiutang}
                              </span>
                            </td>
                            <td
                              className="py-2.5 px-4 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {canModify && onOpenQuickPay && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenQuickPay({
                                      vendorId: r.vendor.id,
                                      peroranganId: opRow.op.id || '',
                                      nominal: opRow.kurangBayar > 0 ? opRow.kurangBayar : '',
                                      jenis: 'Cicilan',
                                      keterangan: opRow.op.id
                                        ? `Setoran subvendor ${opRow.op.nama} (${r.vendor.kode})`
                                        : `Setoran langsung vendor ${r.vendor.kode}`,
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-[11px] font-bold"
                                >
                                  Catat Bayar
                                </button>
                              )}
                            </td>
                          </tr>

                          {/* Pembuat SIM / Peserta Sub-Sub-Rows */}
                          {isOpExpanded &&
                            (opRow.participantsWithPay || []).map((p) => (
                              <tr key={p.id} className="bg-slate-50/80 text-[11px]">
                                <td className="py-2 pl-16 pr-4">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-slate-400">•</span>
                                    <span className="font-bold text-slate-900">{p.nama}</span>
                                    <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 font-semibold">
                                      {p.jenisSim}
                                    </span>
                                    <span className="text-slate-400">{p.noList || p.noReg}</span>
                                  </div>
                                </td>
                                <td className="py-2 px-4 text-right tabular-nums text-slate-700">
                                  {formatRupiah(p.payInfo.tarif)}
                                </td>
                                <td className="py-2 px-4 text-right tabular-nums font-semibold text-emerald-700">
                                  {formatRupiah(p.payInfo.paid)}
                                </td>
                                <td className="py-2 px-4 text-right tabular-nums font-bold">
                                  {p.payInfo.sisa > 0 ? (
                                    <span className="text-red-600">{formatRupiah(p.payInfo.sisa)}</span>
                                  ) : (
                                    <span className="text-emerald-700">Rp 0</span>
                                  )}
                                </td>
                                <td className="py-2 px-4">
                                  <span className="text-slate-400">{formatTanggalPendek(p.tanggalDaftar)}</span>
                                </td>
                                <td className="py-2 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full border font-bold ${
                                      p.payInfo.status === 'Lunas'
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : p.payInfo.status === 'DP'
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-red-50 text-red-700 border-red-200'
                                    }`}
                                  >
                                    {p.payInfo.status}
                                  </span>
                                </td>
                                <td className="py-2 px-4 text-right whitespace-nowrap">
                                  {canModify && onOpenQuickPay && p.payInfo.sisa > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenQuickPay({
                                          vendorId: p.vendorId,
                                          peroranganId: p.peroranganId || '',
                                          pesertaId: p.id,
                                          nominal: p.payInfo.sisa,
                                          jenis: 'Pelunasan',
                                          keterangan: `Pembayaran SIM ${p.nama} (${p.jenisSim})`,
                                        })
                                      }
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                                    >
                                      Catat Bayar
                                    </button>
                                  ) : (
                                    <span className="text-emerald-700 font-semibold">✓ Lunas</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                        </React.Fragment>
                      );
                    })}
                  </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-200 font-bold text-sm">
                  <td className="py-3.5 px-4">Total</td>
                  <td className="py-3.5 px-4 text-right tabular-nums">{formatRupiah(piutangTotals.tagihan)}</td>
                  <td className="py-3.5 px-4 text-right text-emerald-700 tabular-nums">
                    {formatRupiah(piutangTotals.dibayar)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-red-600 tabular-nums">
                    {formatRupiah(piutangTotals.kurang)}
                  </td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Mobile Cards with Collapsible Subvendor breakdown */}
          <div className="md:hidden space-y-3">
            {piutangRows.map((r) => {
              const isExpanded = Boolean(expandedVendors[r.vendor.id]);
              return (
              <div key={r.vendor.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {r.vendor.kode} — {r.vendor.nama}
                    </div>
                    <div className="text-xs text-slate-500">
                      {r.totalPeserta} peserta · {r.operators.length} subvendor
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusPiutangBadge(
                      r.statusPiutang
                    )}`}
                  >
                    {r.statusPiutang}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                  <div>
                    <div className="text-slate-400">Tagihan</div>
                    <div className="font-bold">{formatRupiah(r.totalTagihan)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Dibayar</div>
                    <div className="font-bold text-emerald-700">{formatRupiah(r.totalSetoran)}</div>
                  </div>
                  <div>
                    <div className="text-slate-400">{r.lebihBayar > 0 ? 'Titipan' : 'Sisa'}</div>
                    <div className={`font-bold ${r.kurangBayar > 0 ? 'text-red-600' : 'text-sky-700'}`}>
                      {formatRupiah(r.lebihBayar > 0 ? r.lebihBayar : r.kurangBayar)}
                    </div>
                  </div>
                </div>

                {r.operators.length > 0 && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => toggleVendorExpand(r.vendor.id)}
                      className="w-full py-2 px-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-bold text-brand-700 flex items-center justify-between"
                    >
                      <span>Rincian Subvendor ({r.operators.length})</span>
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                    {isExpanded && (
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-2">
                        {r.operators.map((opRow) => {
                          const opKey = `${r.vendor.id}-mob-${opRow.op.id || 'umum'}`;
                          const isOpOpen = Boolean(expandedPiutangOperators[opKey]);
                          const pesertaList = opRow.participantsWithPay || [];
                          return (
                            <div
                              key={opRow.op.id || 'umum'}
                              className="space-y-1.5 border-t border-slate-200/60 first:border-t-0 pt-2 first:pt-0"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-800">{opRow.op.nama}</div>
                                  <div className="text-[11px] text-slate-500 tabular-nums">
                                    Tagihan {formatRupiah(opRow.totalTagihan)} · Setor {formatRupiah(opRow.totalSetoran)}
                                  </div>
                                </div>
                                <div className="text-right shrink-0 flex flex-col items-end gap-1">
                                  {opRow.kurangBayar > 0 ? (
                                    <div className="font-bold text-red-600 tabular-nums">
                                      Sisa {formatRupiah(opRow.kurangBayar)}
                                    </div>
                                  ) : opRow.lebihBayar > 0 ? (
                                    <span className="text-sky-700 font-bold text-[11px]">
                                      Titipan {formatRupiah(opRow.lebihBayar)}
                                    </span>
                                  ) : (
                                    <span className="text-emerald-700 font-bold text-[11px]">Lunas</span>
                                  )}
                                  {canModify && onOpenQuickPay && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenQuickPay({
                                          vendorId: r.vendor.id,
                                          peroranganId: opRow.op.id || '',
                                          nominal: opRow.kurangBayar > 0 ? opRow.kurangBayar : '',
                                          jenis: 'Cicilan',
                                          keterangan: opRow.op.id
                                            ? `Setoran subvendor ${opRow.op.nama}`
                                            : `Setoran langsung vendor ${r.vendor.kode}`,
                                        })
                                      }
                                      className="px-2 py-1 rounded-lg bg-brand-600 text-white text-[10px] font-bold"
                                    >
                                      Catat Bayar
                                    </button>
                                  )}
                                </div>
                              </div>

                              {pesertaList.length > 0 && (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => togglePiutangOperatorExpand(opKey)}
                                    className="text-[11px] font-semibold text-brand-700 flex items-center gap-1"
                                  >
                                    <span>
                                      {isOpOpen ? 'Tutup' : 'Lihat'} {pesertaList.length} pembuat SIM
                                      {opRow.unpaidCount > 0 ? ` (${opRow.unpaidCount} belum lunas)` : ''}
                                    </span>
                                    {isOpOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                                  </button>
                                  {isOpOpen && (
                                    <div className="mt-1.5 space-y-1.5 pl-2">
                                      {pesertaList.map((p) => (
                                        <div
                                          key={p.id}
                                          className="rounded-lg bg-white border border-slate-200 px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                                        >
                                          <div className="min-w-0">
                                            <div className="font-bold text-slate-900 truncate">
                                              {p.nama} · {p.jenisSim}
                                            </div>
                                            <div className="text-slate-500 tabular-nums">
                                              {p.payInfo.sisa > 0 ? (
                                                <span className="text-red-600 font-semibold">
                                                  {p.payInfo.status} · Sisa {formatRupiah(p.payInfo.sisa)}
                                                </span>
                                              ) : (
                                                <span className="text-emerald-700 font-semibold">Lunas</span>
                                              )}
                                            </div>
                                          </div>
                                          {canModify && onOpenQuickPay && p.payInfo.sisa > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                onOpenQuickPay({
                                                  vendorId: p.vendorId,
                                                  peroranganId: p.peroranganId || '',
                                                  pesertaId: p.id,
                                                  nominal: p.payInfo.sisa,
                                                  jenis: 'Pelunasan',
                                                  keterangan: `Pembayaran SIM ${p.nama} (${p.jenisSim})`,
                                                })
                                              }
                                              className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold shrink-0"
                                            >
                                              Bayar
                                            </button>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-2">
                  {canModify && onOpenQuickPay && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenQuickPay({
                          vendorId: r.vendor.id,
                          peroranganId: '',
                          nominal: r.kurangBayar > 0 ? r.kurangBayar : '',
                          jenis: 'Cicilan',
                          keterangan: `Setoran langsung vendor ${r.vendor.kode}`,
                        })
                      }
                      className="flex-1 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold"
                    >
                      Catat Bayar
                    </button>
                  )}
                  {onOpenVendorDetail && (
                    <button
                      type="button"
                      onClick={() => onOpenVendorDetail(r.vendor.id)}
                      className="flex-1 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      Detail
                    </button>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        </>
      )}

      {/* TAB 3: TAGIHAN & JATUH TEMPO */}
      {activeTab === 'tagihan' && (
        <div className="space-y-6">
          <TagihanH1View
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            payments={payments}
            invoices={invoices}
            globalVendorId={globalVendorId}
            onAddInvoice={onAddInvoice}
            onMarkInvoicePaid={onMarkInvoicePaid}
            onDeleteInvoice={onDeleteInvoice}
            onOpenQuickPay={onOpenQuickPay}
          />

          {/* Rincian Tagihan Peserta Kolektif Per Vendor & Subvendor */}
          <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Rincian Tagihan Peserta Kolektif Per Vendor &amp; Subvendor
                </h3>
                <p className="text-xs text-slate-500">
                  Rekap rincian peserta dan posisi tagihan masing-masing vendor serta subvendor.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 no-print">
                <select
                  aria-label="Filter Vendor Tagihan"
                  value={tagihanVendorFilter}
                  onChange={(e) => setTagihanVendorFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800"
                >
                  <option value="ALL">Semua Vendor (Keseluruhan)</option>
                  {allVendorSummaryRows.map((r) => (
                    <option key={r.vendor.id} value={r.vendor.id}>
                      {r.vendor.kode} — {r.vendor.nama}
                    </option>
                  ))}
                </select>
                {tagihanVendorFilter === 'ALL' && (
                  <select
                    aria-label="Mode Layout Tagihan"
                    value={tagihanLayoutMode}
                    onChange={(e) => setTagihanLayoutMode(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <option value="PER_VENDOR">Per Vendor (Beda Tabel/Sheet)</option>
                    <option value="GABUNGAN">Gabungan (1 Tabel/Sheet)</option>
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setTagihanRincian((v) => !v)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  {tagihanRincian ? 'Ringkasan Saja' : 'Tampilkan Peserta'}
                </button>
                <button
                  type="button"
                  onClick={handleExportTagihanExcel}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => setTagihanPrintOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> Cetak PDF
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {filteredTagihanRows.map((row) => (
                <div key={row.vendor.id} className="rounded-xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-slate-900">
                      VENDOR: {row.vendor.kode} — {row.vendor.nama} ({row.totalPeserta} peserta)
                    </span>
                    <span className="tabular-nums">
                      Tagihan: <strong>{formatRupiah(row.totalTagihan)}</strong> · Terbayar:{' '}
                      <strong className="text-emerald-700">{formatRupiah(row.totalSetoran)}</strong> ·{' '}
                      {row.kurangBayar > 0 ? (
                        <strong className="text-red-600">Sisa: {formatRupiah(row.kurangBayar)}</strong>
                      ) : row.lebihBayar > 0 ? (
                        <strong className="text-sky-700">Titipan: {formatRupiah(row.lebihBayar)}</strong>
                      ) : (
                        <strong className="text-emerald-700">Lunas</strong>
                      )}
                    </span>
                  </div>

                  {row.operators.length > 0 && (
                    <div className="px-4 py-2 bg-slate-50/50 border-b border-slate-200 flex flex-wrap gap-2 text-[11px]">
                      {row.operators.map((opRow) => (
                        <span
                          key={opRow.op.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 tabular-nums"
                        >
                          <strong className="text-slate-900">{opRow.op.nama}:</strong>
                          <span>Tagihan {formatRupiah(opRow.totalTagihan)}</span>
                          <span>·</span>
                          {opRow.kurangBayar > 0 ? (
                            <strong className="text-red-600">Sisa {formatRupiah(opRow.kurangBayar)}</strong>
                          ) : opRow.lebihBayar > 0 ? (
                            <strong className="text-sky-700">Titipan {formatRupiah(opRow.lebihBayar)}</strong>
                          ) : (
                            <strong className="text-emerald-700">Lunas</strong>
                          )}
                        </span>
                      ))}
                    </div>
                  )}

                  {tagihanRincian && (row.participants || []).length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 px-3">No</th>
                            <th className="py-2 px-3">No. List</th>
                            <th className="py-2 px-3">Tanggal Input</th>
                            <th className="py-2 px-3">Nama Lengkap</th>
                            <th className="py-2 px-3">Subvendor</th>
                            <th className="py-2 px-3">Golongan SIM</th>
                            <th className="py-2 px-3 text-right">Nominal Tagihan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {row.participants.map((p, idx) => (
                            <tr key={p.id}>
                              <td className="py-2 px-3">{idx + 1}</td>
                              <td className="py-2 px-3">{p.noList || p.noReg}</td>
                              <td className="py-2 px-3">{formatTanggalPendek(p.tanggalDaftar)}</td>
                              <td className="py-2 px-3 font-semibold">{p.nama}</td>
                              <td className="py-2 px-3 text-slate-600">{getOperatorLabel(p.peroranganId)}</td>
                              <td className="py-2 px-3">{p.jenisSim}</td>
                              <td className="py-2 px-3 text-right tabular-nums font-bold">
                                {formatRupiah(p.tarif)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Printable Tagihan Modal (Filter Per Vendor / Keseluruhan + Mode Per Vendor / Gabungan + PDF & Excel) */}
      {tagihanPrintOpen &&
        createPortal(
          <div
            id="report-preview-portal"
            className="fixed inset-0 z-50 bg-[#eef2f6] overflow-y-auto py-6 px-3 sm:px-6 print-modal-backdrop"
          >
            <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-2.5 mb-5 no-print">
              <select
                aria-label="Pilih Vendor Cetak Tagihan"
                value={tagihanVendorFilter}
                onChange={(e) => setTagihanVendorFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-slate-800 shadow-sm"
              >
                <option value="ALL">Semua Vendor (Keseluruhan)</option>
                {allVendorSummaryRows.map((r) => (
                  <option key={r.vendor.id} value={r.vendor.id}>
                    {r.vendor.kode} — {r.vendor.nama}
                  </option>
                ))}
              </select>

              {tagihanVendorFilter === 'ALL' && (
                <select
                  aria-label="Pilih Layout Cetak Tagihan"
                  value={tagihanLayoutMode}
                  onChange={(e) => setTagihanLayoutMode(e.target.value)}
                  className="px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm font-bold text-slate-700 shadow-sm"
                >
                  <option value="PER_VENDOR">Per Vendor (Beda Halaman/Tabel)</option>
                  <option value="GABUNGAN">Gabungan (1 Halaman/Tabel)</option>
                </select>
              )}

              <button
                type="button"
                onClick={handleExportTagihanExcel}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4" /> Ekspor Excel
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-6 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Cetak / Simpan PDF
              </button>
              <button
                type="button"
                onClick={() => setTagihanPrintOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-sm font-bold shadow-sm"
              >
                Kembali
              </button>
            </div>

            <div id="printable-report-sheet" className="max-w-4xl mx-auto space-y-6">
              {tagihanVendorFilter === 'ALL' && tagihanLayoutMode === 'GABUNGAN' ? (
                <div className="bg-white border border-slate-200/80 shadow-lg px-6 py-7 sm:px-10 sm:py-9 print-sheet-page space-y-4">
                  <header className="text-center space-y-1">
                    <div className="text-2xl sm:text-3xl font-extrabold tracking-wide text-brand-700">
                      GUDANG70
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-slate-900">
                      RINCIAN TAGIHAN KESELURUHAN
                    </h2>
                    <div className="text-xs text-slate-500">
                      {filteredTagihanRows.length} Vendor · {tagihanGrandTotals.totalPeserta} Peserta · Dicetak{' '}
                      {formatTanggalPendek(getTodayISO())}
                    </div>
                  </header>

                  <div className="border-b-2 border-slate-900" />

                  <div className="rounded-xl border border-slate-200 px-5 py-3 flex flex-wrap gap-x-8 gap-y-2 text-xs">
                    <div>
                      <div className="text-slate-500">Total Tagihan</div>
                      <div className="text-base font-extrabold text-slate-900 tabular-nums">
                        {formatRupiah(tagihanGrandTotals.totalTagihan)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Sudah Dibayar</div>
                      <div className="text-base font-extrabold text-emerald-700 tabular-nums">
                        {formatRupiah(tagihanGrandTotals.totalSetoran)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Sisa Piutang</div>
                      <div className="text-base font-extrabold text-red-600 tabular-nums">
                        {formatRupiah(tagihanGrandTotals.kurangBayar)}
                      </div>
                    </div>
                    {tagihanGrandTotals.lebihBayar > 0 && (
                      <div>
                        <div className="text-slate-500">Saldo Titipan</div>
                        <div className="text-base font-extrabold text-sky-700 tabular-nums">
                          {formatRupiah(tagihanGrandTotals.lebihBayar)}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="border border-slate-200 overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-700">
                          <th className="py-2 px-2.5 border-r border-slate-200 text-left">No</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-left text-brand-700">No. List</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-left">Vendor</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-left">Subvendor</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-left">Nama Lengkap</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-left">Gol. SIM</th>
                          <th className="py-2 px-2.5 border-r border-slate-200 text-right">Tagihan</th>
                          <th className="py-2 px-2.5 text-right">Sisa</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tagihanGrandTotals.pesertaList.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-8 text-center text-slate-400">
                              Belum ada data peserta.
                            </td>
                          </tr>
                        ) : (
                          tagihanGrandTotals.pesertaList.map((p, idx) => {
                            const info = getPesertaPayInfo(p);
                            return (
                              <tr key={p.id}>
                                <td className="py-2 px-2.5 border-r border-slate-100">{idx + 1}</td>
                                <td className="py-2 px-2.5 border-r border-slate-100 font-bold text-brand-700">
                                  {p.noList || p.noReg}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-100 font-semibold">
                                  {p.vendorObj?.kode || p.vendorId}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-100 text-slate-600">
                                  {getOperatorLabel(p.peroranganId)}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-100 font-semibold">{p.nama}</td>
                                <td className="py-2 px-2.5 border-r border-slate-100 font-semibold">{p.jenisSim}</td>
                                <td className="py-2 px-2.5 border-r border-slate-100 text-right tabular-nums">
                                  {formatRupiah(info.tarif)}
                                </td>
                                <td className={`py-2 px-2.5 text-right font-bold tabular-nums ${info.sisa > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                                  {info.sisa > 0 ? formatRupiah(info.sisa) : 'Lunas'}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                      {tagihanGrandTotals.pesertaList.length > 0 && (
                        <tfoot>
                          <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-xs">
                            <td colSpan={6} className="py-2.5 px-2.5 border-r border-slate-200">
                              TOTAL KESELURUHAN ({tagihanGrandTotals.totalPeserta} Peserta)
                            </td>
                            <td className="py-2.5 px-2.5 border-r border-slate-200 text-right tabular-nums">
                              {formatRupiah(tagihanGrandTotals.totalTagihan)}
                            </td>
                            <td className="py-2.5 px-2.5 text-right text-red-600 tabular-nums">
                              {formatRupiah(tagihanGrandTotals.kurangBayar)}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>

                  <footer className="text-center text-xs text-slate-400 border-t border-slate-200 pt-3">
                    Halaman 1 dari 1 · Total {tagihanGrandTotals.totalPeserta} peserta ({filteredTagihanRows.length} vendor)
                  </footer>
                </div>
              ) : (
                filteredTagihanRows.map((row, vIdx) => (
                  <div
                    key={row.vendor.id}
                    className="bg-white border border-slate-200/80 shadow-lg px-6 py-7 sm:px-10 sm:py-9 print-sheet-page space-y-4"
                    style={
                      vIdx < filteredTagihanRows.length - 1
                        ? { pageBreakAfter: 'always' }
                        : undefined
                    }
                  >
                    <header className="text-center space-y-1">
                      <div className="text-2xl sm:text-3xl font-extrabold tracking-wide text-brand-700">
                        GUDANG70
                      </div>
                      <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-slate-900">
                        RINCIAN TAGIHAN VENDOR
                      </h2>
                      <div className="text-xs font-bold text-slate-700">
                        {row.vendor.kode} — {row.vendor.nama}
                      </div>
                      <div className="text-xs text-slate-500">
                        PIC: {row.vendor.pic || '-'} · {row.vendor.telepon || '-'} · {row.totalPeserta} Peserta
                      </div>
                    </header>

                    <div className="border-b-2 border-slate-900" />

                    <div className="rounded-xl border border-slate-200 px-5 py-3 flex flex-wrap gap-x-8 gap-y-2 text-xs">
                      <div>
                        <div className="text-slate-500">Total Tagihan</div>
                        <div className="text-base font-extrabold text-slate-900 tabular-nums">
                          {formatRupiah(row.totalTagihan)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Sudah Dibayar</div>
                        <div className="text-base font-extrabold text-emerald-700 tabular-nums">
                          {formatRupiah(row.totalSetoran)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">
                          {row.lebihBayar > 0 ? 'Saldo Titipan' : 'Sisa Tagihan'}
                        </div>
                        <div
                          className={`text-base font-extrabold tabular-nums ${
                            row.kurangBayar > 0
                              ? 'text-red-600'
                              : row.lebihBayar > 0
                              ? 'text-sky-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {row.kurangBayar > 0
                            ? formatRupiah(row.kurangBayar)
                            : row.lebihBayar > 0
                            ? formatRupiah(row.lebihBayar)
                            : 'Rp 0 (Lunas)'}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Halaman</div>
                        <div className="text-base font-extrabold text-slate-900 tabular-nums">
                          {vIdx + 1} / {filteredTagihanRows.length}
                        </div>
                      </div>
                    </div>

                    {row.operators.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-[11px]">
                        {row.operators.map((opRow) => (
                          <span
                            key={opRow.op.id}
                            className="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 tabular-nums"
                          >
                            <strong>{opRow.op.nama}:</strong> Tagihan {formatRupiah(opRow.totalTagihan)} ·{' '}
                            {opRow.kurangBayar > 0
                              ? `Sisa ${formatRupiah(opRow.kurangBayar)}`
                              : opRow.lebihBayar > 0
                              ? `Titipan ${formatRupiah(opRow.lebihBayar)}`
                              : 'Lunas'}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="border border-slate-200 overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase text-slate-700">
                            <th className="py-2 px-2.5 border-r border-slate-200 text-left">No</th>
                            <th className="py-2 px-2.5 border-r border-slate-200 text-left text-brand-700">
                              No. List
                            </th>
                            <th className="py-2 px-2.5 border-r border-slate-200 text-left">Tgl Input</th>
                            <th className="py-2 px-2.5 border-r border-slate-200 text-left">Nama Lengkap</th>
                            <th className="py-2 px-2.5 border-r border-slate-200 text-left">Subvendor</th>
                            <th className="py-2 px-2.5 border-r border-slate-200 text-left">Gol. SIM</th>
                            <th className="py-2 px-2.5 text-right">Nominal Tagihan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(row.participants || []).length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-slate-400">
                                Belum ada peserta pada vendor ini.
                              </td>
                            </tr>
                          ) : (
                            row.participants.map((p, idx) => (
                              <tr key={p.id}>
                                <td className="py-2 px-2.5 border-r border-slate-100">{idx + 1}</td>
                                <td className="py-2 px-2.5 border-r border-slate-100 font-bold text-brand-700">
                                  {p.noList || p.noReg}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-100">
                                  {formatTanggalPendek(p.tanggalDaftar)}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-100 font-semibold">
                                  {p.nama}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-100 text-slate-600">
                                  {getOperatorLabel(p.peroranganId)}
                                </td>
                                <td className="py-2 px-2.5 border-r border-slate-100 font-semibold">
                                  {p.jenisSim}
                                </td>
                                <td className="py-2 px-2.5 text-right font-bold tabular-nums">
                                  {formatRupiah(p.tarif)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        {(row.participants || []).length > 0 && (
                          <tfoot>
                            <tr className="bg-slate-50 border-t border-slate-200 font-extrabold text-xs">
                              <td colSpan={6} className="py-2.5 px-2.5 border-r border-slate-200">
                                TOTAL TAGIHAN VENDOR {row.vendor.kode}
                              </td>
                              <td className="py-2.5 px-2.5 text-right tabular-nums">
                                {formatRupiah(row.totalTagihan)}
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>

                    <footer className="text-center text-xs text-slate-400 border-t border-slate-200 pt-3">
                      Vendor {vIdx + 1} dari {filteredTagihanRows.length} · Total {row.totalPeserta} peserta
                    </footer>
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
