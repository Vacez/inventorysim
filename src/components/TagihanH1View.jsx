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

  const toggleVendorExpand = (vendorId) => {
    setExpandedVendors((prev) => ({ ...prev, [vendorId]: !prev[vendorId] }));
  };

  const canModify = currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT;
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
    if (!orgId) return '';
    return peroranganList.find((o) => o.id === orgId)?.nama || '';
  };

  const enrichedInvoices = useMemo(() => {
    return invoices
      .filter((inv) => globalVendorId === 'ALL' || inv.vendorId === globalVendorId)
      .map((inv) => {
        const vendor = vendors.find((v) => v.id === inv.vendorId);
        const operator = inv.peroranganId ? peroranganList.find((o) => o.id === inv.peroranganId) : null;
        const meta = getDueBadgeMeta(inv.dueDate, inv.status);
        return {
          ...inv,
          vendorKode: vendor?.kode || inv.vendorId,
          vendorNama: vendor?.nama || '',
          vendorPic: vendor?.pic || '',
          vendorTelepon: operator?.telepon && operator.telepon !== '-' ? operator.telepon : vendor?.telepon || '',
          operatorNama: operator?.nama || '',
          meta,
        };
      })
      .sort((a, b) => {
        const rank = { terlambat: 0, hari_ini: 1, h_minus_1: 2, mendatang: 3, jadwal: 4, lunas: 5 };
        return (rank[a.meta.code] ?? 9) - (rank[b.meta.code] ?? 9) || a.dueDate.localeCompare(b.dueDate);
      });
  }, [invoices, vendors, peroranganList, globalVendorId]);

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
    return targetVendors.map((v) => ({
      vendor: v,
      operators: peroranganList
        .filter((o) => o.vendorId === v.id)
        .map((op) => ({
          op,
          ...computePeroranganSummary(op.id, participants, payments),
        })),
      ...computeVendorSummary(v.id, participants, payments),
    }));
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
      (inv.operatorNama ? ` (Operator: *${inv.operatorNama}*)` : '') +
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
      <div className="grid md:grid-cols-2 gap-4">
        {filteredInvoices.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            Tidak ada jadwal tagihan pada kategori ini.
          </div>
        ) : (
          filteredInvoices.map((inv) => (
            <div key={inv.id} className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-4">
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
                      Operator: {inv.operatorNama}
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
          ))
        )}
      </div>

      {/* Posisi Piutang Per Vendor & Operator */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-1">Rekap Posisi Piutang Per Vendor &amp; Operator</h3>
        <p className="text-xs text-slate-500 mb-4">
          Perhitungan otomatis dari total tarif peserta SIM dikurangi total setoran masing-masing vendor dan operator.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <th className="py-3 px-4">Vendor / Operator</th>
                <th className="py-3 px-4 text-right">Peserta</th>
                <th className="py-3 px-4 text-right">Total Tagihan</th>
                <th className="py-3 px-4 text-right">Sudah Setor</th>
                <th className="py-3 px-4 text-right">Status Pembayaran</th>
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
                                · {operators.length} operator ({isExpanded ? 'tutup' : 'klik lihat'})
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
                  </tr>
                  {isExpanded && operators.map((opRow) => (
                    <tr key={opRow.op.id} className="hover:bg-slate-50/60 text-xs">
                      <td className="py-2.5 pl-10 pr-4 text-slate-700">
                        <span className="text-slate-400 mr-1.5">↳</span>
                        <span className="font-semibold text-slate-900">Operator: {opRow.op.nama}</span>
                        {opRow.op.telepon && opRow.op.telepon !== '-' && (
                          <span className="text-slate-400 ml-1.5">({opRow.op.telepon})</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-600">{opRow.totalPeserta}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">{formatRupiah(opRow.totalTagihan)}</td>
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
                    </tr>
                  ))}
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
              <h3 className="text-sm font-bold text-slate-900">Buat Jadwal Tagihan Vendor &amp; Operator</h3>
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
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Operator (Opsional)</label>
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
