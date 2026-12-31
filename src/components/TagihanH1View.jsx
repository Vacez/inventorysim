import React, { useMemo, useState } from 'react';
import {
  BellRing,
  Plus,
  MessageCircle,
  CheckCircle2,
  X,
  Copy,
  Check,
  Clock,
  AlertTriangle,
  Trash2,
  ChevronRight,
  ChevronDown,
  Users,
} from 'lucide-react';
import { ROLES } from '../data/mockData';
import {
  addDaysISO,
  computePeroranganSummary,
  computeVendorSummary,
  formatRupiah,
  formatTanggal,
  getDueBadgeMeta,
} from '../utils/formatters';

function getPesertaPaymentInfo(p) {
  const tarif = Number(p.tarif) || 0;
  const paid = Math.max(0, Number(p.jumlahBayar) || 0);
  const sisa = Math.max(0, tarif - paid);
  const status = tarif > 0 && paid >= tarif ? 'Lunas' : paid > 0 ? 'DP' : 'Belum Bayar';
  return { tarif, paid, sisa, status };
}

function pesertaBadgeClass(status) {
  if (status === 'Lunas') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'DP') return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-red-50 text-red-700 border-red-200';
}

export default function TagihanH1View({
  currentUser,
  vendors,
  peroranganList = [],
  participants,
  payments,
  invoices,
  globalVendorId,
  onAddInvoice,
  onMarkInvoicePaid,
  onDeleteInvoice,
  onOpenQuickPay,
}) {
  const [statusFilter, setStatusFilter] = useState('belum_lunas'); // ALL | belum_lunas | h_minus_1 | lunas
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [waPreviewInvoice, setWaPreviewInvoice] = useState(null);
  const [copied, setCopied] = useState(false);
  const [expandedVendors, setExpandedVendors] = useState({});
  const [expandedOperators, setExpandedOperators] = useState({});
  const [expandedInvoices, setExpandedInvoices] = useState({});

  const toggleVendorExpand = (vendorId) => {
    setExpandedVendors((prev) => ({ ...prev, [vendorId]: !prev[vendorId] }));
  };

  const toggleOperatorExpand = (key) => {
    setExpandedOperators((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleInvoiceExpand = (invId) => {
    setExpandedInvoices((prev) => ({ ...prev, [invId]: !prev[invId] }));
  };

  const canModify =
    currentUser.role === ROLES.SUPER_ADMIN ||
    currentUser.role === ROLES.ADMIN_INPUT ||
    currentUser.role === ROLES.OPERATOR;
  const canDelete = currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;

  const [invForm, setInvForm] = useState({
    vendorId: globalVendorId !== 'ALL' ? globalVendorId : vendors[0]?.id || 'AG',
    peroranganId: '',
    judul: '',
    nominalTagihan: '',
    dueDate: addDaysISO(1),
    catatan: '',
  });

  const modalOperators = useMemo(
    () => peroranganList.filter((o) => o.vendorId === invForm.vendorId),
    [peroranganList, invForm.vendorId]
  );

  const getOperatorName = (orgId) => {
    if (!orgId) return 'Umum Vendor';
    return peroranganList.find((o) => o.id === orgId)?.nama || 'Subvendor';
  };

  const enrichedInvoices = useMemo(() => {
    return invoices
      .filter((inv) => globalVendorId === 'ALL' || inv.vendorId === globalVendorId)
      .map((inv) => {
        const vendor = vendors.find((v) => v.id === inv.vendorId);
        const operator = inv.peroranganId ? peroranganList.find((o) => o.id === inv.peroranganId) : null;
        const meta = getDueBadgeMeta(inv.dueDate, inv.status);

        // Compute unpaid operators & pembuat SIM under this invoice's vendor (or subvendor if scoped)
        const scopedParticipants = participants.filter(
          (p) =>
            p.vendorId === inv.vendorId &&
            (!inv.peroranganId || p.peroranganId === inv.peroranganId)
        );
        const unpaidParticipants = scopedParticipants
          .map((p) => ({ ...p, payInfo: getPesertaPaymentInfo(p) }))
          .filter((p) => p.payInfo.sisa > 0);

        const unpaidOperators = peroranganList
          .filter((o) => o.vendorId === inv.vendorId && (!inv.peroranganId || o.id === inv.peroranganId))
          .map((op) => ({
            op,
            ...computePeroranganSummary(op.id, participants, payments),
          }))
          .filter((row) => row.kurangBayar > 0 || row.participants.some((p) => getPesertaPaymentInfo(p).sisa > 0));

        return {
          ...inv,
          vendorKode: vendor?.kode || inv.vendorId,
          vendorNama: vendor?.nama || '',
          vendorPic: vendor?.pic || '',
          vendorTelepon: operator?.telepon && operator.telepon !== '-' ? operator.telepon : vendor?.telepon || '',
          operatorNama: operator?.nama || '',
          unpaidOperators,
          unpaidParticipants,
          meta,
        };
      })
      .sort((a, b) => {
        const rank = { terlambat: 0, hari_ini: 1, h_minus_1: 2, mendatang: 3, jadwal: 4, lunas: 5 };
        return (rank[a.meta.code] ?? 9) - (rank[b.meta.code] ?? 9) || a.dueDate.localeCompare(b.dueDate);
      });
  }, [invoices, vendors, peroranganList, participants, payments, globalVendorId]);

  const filteredInvoices = useMemo(() => {
    return enrichedInvoices.filter((inv) => {
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'h_minus_1') return inv.meta.code === 'h_minus_1';
      return inv.status === statusFilter;
    });
  }, [enrichedInvoices, statusFilter]);

  const counts = useMemo(() => {
    return {
      hMinus1: enrichedInvoices.filter((i) => i.meta.code === 'h_minus_1').length,
      urgent: enrichedInvoices.filter((i) => ['terlambat', 'hari_ini', 'h_minus_1'].includes(i.meta.code)).length,
      unpaid: enrichedInvoices.filter((i) => i.status === 'belum_lunas').length,
      paid: enrichedInvoices.filter((i) => i.status === 'lunas').length,
    };
  }, [enrichedInvoices]);

  const vendorPositions = useMemo(() => {
    const targetVendors = globalVendorId === 'ALL' ? vendors : vendors.filter((v) => v.id === globalVendorId);
    return targetVendors.map((v) => {
      const vOps = peroranganList
        .filter((o) => o.vendorId === v.id)
        .map((op) => {
          const summary = computePeroranganSummary(op.id, participants, payments);
          const sortedParticipants = [...summary.participants]
            .map((p) => ({ ...p, payInfo: getPesertaPaymentInfo(p) }))
            .sort((a, b) => b.payInfo.sisa - a.payInfo.sisa);
          const unpaidCount = sortedParticipants.filter((p) => p.payInfo.sisa > 0).length;
          return {
            op,
            ...summary,
            participantsWithPay: sortedParticipants,
            unpaidCount,
          };
        });

      // Handle direct participants without subvendor
      const directParticipants = participants
        .filter((p) => p.vendorId === v.id && !p.peroranganId)
        .map((p) => ({ ...p, payInfo: getPesertaPaymentInfo(p) }))
        .sort((a, b) => b.payInfo.sisa - a.payInfo.sisa);
      const directPayments = payments.filter((pay) => pay.vendorId === v.id && !pay.peroranganId);
      const directTagihan = directParticipants.reduce((s, p) => s + p.payInfo.tarif, 0);
      const directSetoran = directPayments.reduce((s, p) => s + (Number(p.nominal) || 0), 0);
      const directDiff = directTagihan - directSetoran;
      const directRow =
        directParticipants.length > 0 || directPayments.length > 0
          ? {
              op: { id: '', vendorId: v.id, nama: 'Umum Vendor (Tanpa Subvendor)', telepon: '' },
              totalPeserta: directParticipants.length,
              totalTagihan: directTagihan,
              totalSetoran: directSetoran,
              kurangBayar: directDiff > 0 ? directDiff : 0,
              lebihBayar: directDiff < 0 ? Math.abs(directDiff) : 0,
              participantsWithPay: directParticipants,
              unpaidCount: directParticipants.filter((p) => p.payInfo.sisa > 0).length,
            }
          : null;

      return {
        vendor: v,
        operators: directRow ? [...vOps, directRow] : vOps,
        ...computeVendorSummary(v.id, participants, payments),
      };
    });
  }, [vendors, peroranganList, participants, payments, globalVendorId]);

  const handleSaveInvoice = (e) => {
    e.preventDefault();
    const num = Number(invForm.nominalTagihan);
    if (!invForm.judul.trim() || !num) return;
    onAddInvoice({
      vendorId: invForm.vendorId,
      peroranganId: invForm.peroranganId || '',
      judul: invForm.judul.trim(),
      nominalTagihan: num,
      dueDate: invForm.dueDate,
      catatan: invForm.catatan.trim(),
    });
    setInvForm({
      vendorId: globalVendorId !== 'ALL' ? globalVendorId : vendors[0]?.id || 'AG',
      peroranganId: '',
      judul: '',
      nominalTagihan: '',
      dueDate: addDaysISO(1),
      catatan: '',
    });
    setAddModalOpen(false);
  };

  const buildWaMessage = (inv) => {
    const sapaan = inv.operatorNama || inv.vendorPic || inv.vendorNama;
    return (
      `Halo ${sapaan},\n\n` +
      `Pengingat tagihan SIM Kolektif (${inv.kodeTagihan}) untuk vendor *${inv.vendorKode} — ${inv.vendorNama}*` +
      (inv.operatorNama ? ` (Subvendor: *${inv.operatorNama}*)` : '') +
      `:\n` +
      `• Keterangan: ${inv.judul}\n` +
      `• Nominal: *${formatRupiah(inv.nominalTagihan)}*\n` +
      `• Jatuh Tempo: *${formatTanggal(inv.dueDate)}* (${inv.meta.label})\n\n` +
      `Mohon konfirmasi pembayaran atau kirim bukti transfer jika sudah melakukan setoran. Terima kasih.`
    );
  };

  const handleCopyWa = (inv) => {
    const msg = buildWaMessage(inv);
    navigator.clipboard?.writeText(msg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const badgeTone = (tone) => {
    if (tone === 'amber') return 'bg-amber-50 text-amber-800 border-amber-200';
    if (tone === 'red') return 'bg-red-50 text-red-700 border-red-200';
    if (tone === 'emerald') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
  };

  return (
    <div className="space-y-5">
      {/* Pengingat Tagihan Otomatis */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Pengingat Tagihan Otomatis (Jatuh Tempo)</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Sistem otomatis menandai tagihan <strong>1 hari sebelum jatuh tempo</strong> di lonceng notifikasi
              dan banner atas. Saat ini ada <strong>{counts.hMinus1} tagihan jatuh tempo besok</strong> dan{' '}
              <strong>{counts.urgent} tagihan mendesak</strong>.
            </p>
          </div>
        </div>

        {canModify && (
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Jadwal Tagihan</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'belum_lunas', label: `Belum Lunas (${counts.unpaid})` },
          { id: 'h_minus_1', label: `Jatuh Tempo Besok (${counts.hMinus1})` },
          { id: 'lunas', label: `Sudah Lunas (${counts.paid})` },
          { id: 'ALL', label: `Semua (${enrichedInvoices.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
              statusFilter === tab.id
                ? 'bg-brand-600 text-white border-brand-600'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Invoice Cards */}
      <div className="grid md:grid-cols-2 gap-4 items-start">
        {filteredInvoices.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            Tidak ada jadwal tagihan pada kategori ini.
          </div>
        ) : (
          filteredInvoices.map((inv) => {
            const isInvExpanded = Boolean(expandedInvoices[inv.id]);
            const hasUnpaidDetail =
              inv.unpaidOperators.length > 0 || inv.unpaidParticipants.length > 0;
            return (
              <div
                key={inv.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${badgeTone(
                        inv.meta.tone
                      )}`}
                    >
                      {inv.meta.code === 'h_minus_1' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : inv.status === 'lunas' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {inv.meta.label}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">{inv.kodeTagihan}</span>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {inv.vendorKode} — {inv.vendorNama}
                    </div>
                    {inv.operatorNama && (
                      <div className="text-xs font-semibold text-brand-700 mt-0.5">
                        Subvendor: {inv.operatorNama}
                      </div>
                    )}
                    <div className="text-xs text-slate-600 mt-0.5">{inv.judul}</div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-[11px] text-slate-400">Nominal Tagihan</div>
                      <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                        {formatRupiah(inv.nominalTagihan)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">Jatuh Tempo</div>
                      <div className="text-xs font-bold text-slate-700">{formatTanggal(inv.dueDate)}</div>
                    </div>
                  </div>

                  {inv.catatan && <p className="text-xs text-slate-500">{inv.catatan}</p>}

                  {/* Collapsible Subvendor & Pembuat SIM Unpaid Detail on Invoice Card */}
                  {inv.status !== 'lunas' && hasUnpaidDetail && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => toggleInvoiceExpand(inv.id)}
                        className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-brand-700 flex items-center justify-between transition-colors"
                      >
                        <span className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          <span>
                            Rincian Belum Bayar ({inv.unpaidOperators.length} Subvendor ·{' '}
                            {inv.unpaidParticipants.length} Pembuat SIM)
                          </span>
                        </span>
                        {isInvExpanded ? (
                          <ChevronDown className="w-4 h-4 shrink-0" />
                        ) : (
                          <ChevronRight className="w-4 h-4 shrink-0" />
                        )}
                      </button>

                      {isInvExpanded && (
                        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3 text-xs">
                          {inv.unpaidOperators.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                Subvendor Belum Lunas
                              </div>
                              {inv.unpaidOperators.map((opRow) => (
                                <div
                                  key={opRow.op.id}
                                  className="rounded-lg bg-white border border-slate-200 px-3 py-2 flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 truncate">{opRow.op.nama}</div>
                                    <div className="text-[11px] text-slate-500 tabular-nums">
                                      {opRow.totalPeserta} peserta · Sisa{' '}
                                      <strong className="text-red-600">
                                        {formatRupiah(opRow.kurangBayar)}
                                      </strong>
                                    </div>
                                  </div>
                                  {canModify && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenQuickPay({
                                          vendorId: inv.vendorId,
                                          peroranganId: opRow.op.id,
                                          nominal: opRow.kurangBayar > 0 ? opRow.kurangBayar : '',
                                          jenis: 'Cicilan',
                                          keterangan: `Pembayaran subvendor ${opRow.op.nama} (${inv.kodeTagihan})`,
                                        })
                                      }
                                      className="px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold shrink-0"
                                    >
                                      Catat Bayar
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {inv.unpaidParticipants.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                Pembuat SIM Belum Bayar / DP ({inv.unpaidParticipants.length})
                              </div>
                              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-0.5">
                                {inv.unpaidParticipants.map((p) => (
                                  <div
                                    key={p.id}
                                    className="rounded-lg bg-white border border-slate-200 px-3 py-2 flex items-center justify-between gap-2"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-bold text-slate-900 truncate">{p.nama}</span>
                                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                          {p.jenisSim}
                                        </span>
                                        <span
                                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${pesertaBadgeClass(
                                            p.payInfo.status
                                          )}`}
                                        >
                                          {p.payInfo.status}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                                        {getOperatorName(p.peroranganId)} · Sisa{' '}
                                        <strong className="text-red-600">
                                          {formatRupiah(p.payInfo.sisa)}
                                        </strong>
                                      </div>
                                    </div>
                                    {canModify && (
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
                                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0"
                                      >
                                        Catat Bayar
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {inv.status !== 'lunas' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    {canModify && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenQuickPay({
                            vendorId: inv.vendorId,
                            peroranganId: inv.peroranganId || '',
                            nominal: inv.nominalTagihan,
                            jenis: 'Pelunasan',
                            keterangan: `Pembayaran ${inv.kodeTagihan} — ${inv.judul}`,
                            invoiceId: inv.id,
                          })
                        }
                        className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                      >
                        Catat Bayar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setWaPreviewInvoice(inv)}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Pengingat WA</span>
                    </button>

                    {canModify && (
                      <button
                        type="button"
                        onClick={() => onMarkInvoicePaid(inv.id)}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold"
                      >
                        Tandai Lunas
                      </button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => onDeleteInvoice(inv.id)}
                        title="Hapus jadwal tagihan"
                        className="min-h-[40px] p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Posisi Piutang Per Vendor, Subvendor & Pembuat SIM */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-1">
          Rekap Posisi Piutang Per Vendor, Subvendor &amp; Pembuat SIM
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Klik vendor untuk melihat subvendor, lalu klik subvendor untuk melihat siapa saja pembuat SIM yang belum bayar. Pembayaran bisa dicatat langsung di level vendor, subvendor, maupun per pembuat SIM.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <th className="py-3 px-4">Vendor / Subvendor / Pembuat SIM</th>
                <th className="py-3 px-4 text-right">Peserta</th>
                <th className="py-3 px-4 text-right">Total Tagihan</th>
                <th className="py-3 px-4 text-right">Sudah Setor</th>
                <th className="py-3 px-4 text-right">Status Pembayaran</th>
                {canModify && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {vendorPositions.map(({ vendor, operators, totalPeserta, totalTagihan, totalSetoran, kurangBayar, lebihBayar }) => {
                const hasOperators = operators.length > 0;
                const isExpanded = Boolean(expandedVendors[vendor.id]);
                return (
                  <React.Fragment key={vendor.id}>
                    <tr
                      onClick={() => hasOperators && toggleVendorExpand(vendor.id)}
                      className={`bg-slate-50/40 hover:bg-slate-100/70 ${hasOperators ? 'cursor-pointer' : ''}`}
                    >
                      <td className="py-3 px-4">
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
                              {vendor.kode} — {vendor.nama}
                            </div>
                            <div className="text-xs text-slate-500">
                              PIC: {vendor.pic} · {vendor.telepon}
                              {hasOperators && (
                                <span className="ml-1.5 text-brand-700 font-semibold">
                                  · {operators.length} subvendor ({isExpanded ? 'tutup' : 'klik lihat'})
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">{totalPeserta}</td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-800 tabular-nums">
                        {formatRupiah(totalTagihan)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700 tabular-nums">
                        {formatRupiah(totalSetoran)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {kurangBayar > 0 ? (
                          <span className="font-bold text-red-600 tabular-nums">
                            Kurang {formatRupiah(kurangBayar)}
                          </span>
                        ) : lebihBayar > 0 ? (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-xs font-bold tabular-nums">
                            Titipan {formatRupiah(lebihBayar)}
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                            Lunas
                          </span>
                        )}
                      </td>
                      {canModify && (
                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onOpenQuickPay({
                                vendorId: vendor.id,
                                peroranganId: '',
                                nominal: kurangBayar > 0 ? kurangBayar : '',
                                jenis: 'Cicilan',
                                keterangan: `Setoran langsung vendor ${vendor.kode}`,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                          >
                            Catat Bayar
                          </button>
                        </td>
                      )}
                    </tr>

                    {isExpanded &&
                      operators.map((opRow) => {
                        const opKey = `${vendor.id}-${opRow.op.id || 'umum'}`;
                        const hasParticipants = opRow.participantsWithPay.length > 0;
                        const isOpExpanded = Boolean(expandedOperators[opKey]);

                        return (
                          <React.Fragment key={opKey}>
                            <tr
                              onClick={() => hasParticipants && toggleOperatorExpand(opKey)}
                              className={`bg-white hover:bg-slate-50 text-xs ${hasParticipants ? 'cursor-pointer' : ''}`}
                            >
                              <td className="py-2.5 pl-9 pr-4 text-slate-700">
                                <div className="flex items-start gap-1.5">
                                  {hasParticipants ? (
                                    <span className="mt-0.5 text-slate-400 shrink-0">
                                      {isOpExpanded ? (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      ) : (
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      )}
                                    </span>
                                  ) : (
                                    <span className="w-3.5 shrink-0" />
                                  )}
                                  <div>
                                    <div>
                                      <span className="font-semibold text-slate-900">
                                        {opRow.op.id ? `Subvendor: ${opRow.op.nama}` : opRow.op.nama}
                                      </span>
                                      {opRow.op.telepon && opRow.op.telepon !== '-' && (
                                        <span className="text-slate-400 ml-1.5">({opRow.op.telepon})</span>
                                      )}
                                    </div>
                                    {hasParticipants && (
                                      <div className="text-[11px] mt-0.5">
                                        {opRow.unpaidCount > 0 ? (
                                          <span className="text-red-600 font-semibold">
                                            {opRow.unpaidCount} belum lunas
                                          </span>
                                        ) : (
                                          <span className="text-emerald-700 font-semibold">Semua lunas</span>
                                        )}
                                        <span className="text-brand-700 ml-1.5">
                                          ({isOpExpanded ? 'tutup daftar SIM' : 'klik lihat pembuat SIM'})
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-4 text-right tabular-nums text-slate-600">
                                {opRow.totalPeserta}
                              </td>
                              <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                                {formatRupiah(opRow.totalTagihan)}
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-emerald-700 tabular-nums">
                                {formatRupiah(opRow.totalSetoran)}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                {opRow.kurangBayar > 0 ? (
                                  <span className="font-bold text-red-600 tabular-nums">
                                    Kurang {formatRupiah(opRow.kurangBayar)}
                                  </span>
                                ) : opRow.lebihBayar > 0 ? (
                                  <span className="text-sky-700 font-bold tabular-nums">
                                    Titipan {formatRupiah(opRow.lebihBayar)}
                                  </span>
                                ) : (
                                  <span className="text-emerald-700 font-bold">Lunas</span>
                                )}
                              </td>
                              {canModify && (
                                <td
                                  className="py-2.5 px-4 text-right whitespace-nowrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenQuickPay({
                                        vendorId: vendor.id,
                                        peroranganId: opRow.op.id || '',
                                        nominal: opRow.kurangBayar > 0 ? opRow.kurangBayar : '',
                                        jenis: 'Cicilan',
                                        keterangan: opRow.op.id
                                          ? `Setoran subvendor ${opRow.op.nama} (${vendor.kode})`
                                          : `Setoran langsung vendor ${vendor.kode}`,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg border border-brand-200 bg-brand-50 hover:bg-brand-100 text-brand-700 text-[11px] font-bold"
                                  >
                                    Catat Bayar
                                  </button>
                                </td>
                              )}
                            </tr>

                            {/* Level 3: Pembuat SIM / Peserta */}
                            {isOpExpanded &&
                              opRow.participantsWithPay.map((p) => (
                                <tr key={p.id} className="bg-slate-50/70 text-[11px]">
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
                                  <td className="py-2 px-4 text-right text-slate-400">1</td>
                                  <td className="py-2 px-4 text-right tabular-nums text-slate-700">
                                    {formatRupiah(p.payInfo.tarif)}
                                  </td>
                                  <td className="py-2 px-4 text-right tabular-nums text-emerald-700 font-semibold">
                                    {formatRupiah(p.payInfo.paid)}
                                  </td>
                                  <td className="py-2 px-4 text-right">
                                    {p.payInfo.sisa > 0 ? (
                                      <span
                                        className={`inline-flex px-2 py-0.5 rounded-full border font-bold tabular-nums ${pesertaBadgeClass(
                                          p.payInfo.status
                                        )}`}
                                      >
                                        {p.payInfo.status} · Sisa {formatRupiah(p.payInfo.sisa)}
                                      </span>
                                    ) : (
                                      <span className="inline-flex px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200 font-bold">
                                        Lunas
                                      </span>
                                    )}
                                  </td>
                                  {canModify && (
                                    <td className="py-2 px-4 text-right whitespace-nowrap">
                                      {p.payInfo.sisa > 0 ? (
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
                                        <span className="text-[11px] text-emerald-700 font-semibold">✓ Lunas</span>
                                      )}
                                    </td>
                                  )}
                                </tr>
                              ))}
                          </React.Fragment>
                        );
                      })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah Jadwal Tagihan */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Buat Jadwal Tagihan Vendor &amp; Subvendor</h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveInvoice} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Vendor</label>
                  <select
                    value={invForm.vendorId}
                    onChange={(e) =>
                      setInvForm({ ...invForm, vendorId: e.target.value, peroranganId: '' })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.kode} — {v.nama}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Subvendor (Opsional)</label>
                  <select
                    value={invForm.peroranganId}
                    onChange={(e) => setInvForm({ ...invForm, peroranganId: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
                  >
                    <option value="">Umum Vendor</option>
                    {modalOperators.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nama}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan Tagihan</label>
                <input
                  type="text"
                  value={invForm.judul}
                  onChange={(e) => setInvForm({ ...invForm, judul: e.target.value })}
                  placeholder="Contoh: Pelunasan Gelombang Januari"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    value={invForm.nominalTagihan}
                    onChange={(e) => setInvForm({ ...invForm, nominalTagihan: e.target.value })}
                    placeholder="1500000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Jatuh Tempo</label>
                  <input
                    type="date"
                    value={invForm.dueDate}
                    onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                    required
                  />
                </div>
              </div>
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                Tip: Tanggal bawaan diset ke <strong>besok</strong> agar pengingat jatuh tempo otomatis langsung aktif.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
                >
                  Simpan Tagihan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Preview Pengingat WA */}
      {waPreviewInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Pesan Pengingat WhatsApp (Siap Kirim)</h3>
              <button
                type="button"
                onClick={() => setWaPreviewInvoice(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <pre className="whitespace-pre-wrap font-sans text-xs bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-slate-700 leading-relaxed">
                {buildWaMessage(waPreviewInvoice)}
              </pre>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyWa(waPreviewInvoice)}
                  className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Pesan Tersalin!' : 'Salin Pesan'}</span>
                </button>
                {waPreviewInvoice.vendorTelepon && (
                  <a
                    href={`https://wa.me/${waPreviewInvoice.vendorTelepon.replace(/^0/, '62')}?text=${encodeURIComponent(
                      buildWaMessage(waPreviewInvoice)
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Buka WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
