import React, { useEffect, useMemo, useState } from 'react';
import { X, PlusCircle } from 'lucide-react';
import { PAYMENT_METHODS, PAYMENT_TYPES } from '../data/mockData';
import {
  computePeroranganSummary,
  computeVendorSummary,
  formatRupiah,
  formatTanggalPendek,
  getTodayISO,
} from '../utils/formatters';

export default function PaymentFormModal({
  isOpen,
  editingPayment,
  prefill,
  vendors,
  peroranganList = [],
  participants,
  payments,
  globalVendorId,
  onClose,
  onSwitchToAddCicilan,
  onSubmit,
}) {
  const defaultVendor =
    prefill?.vendorId ||
    editingPayment?.vendorId ||
    (globalVendorId !== 'ALL' ? globalVendorId : vendors[0]?.id || 'AG');

  const [form, setForm] = useState({
    vendorId: defaultVendor,
    peroranganId: '',
    pesertaId: '',
    tanggal: getTodayISO(),
    jenis: 'Cicilan',
    metode: 'Transfer Bank',
    nominal: '',
    keterangan: '',
  });

  useEffect(() => {
    if (!isOpen) return;
    if (editingPayment) {
      setForm({
        vendorId: editingPayment.vendorId,
        peroranganId: editingPayment.peroranganId || '',
        pesertaId: editingPayment.pesertaId || '',
        tanggal: editingPayment.tanggal,
        jenis: editingPayment.jenis,
        metode: editingPayment.metode,
        nominal: String(editingPayment.nominal),
        keterangan: editingPayment.keterangan || '',
      });
    } else {
      setForm({
        vendorId:
          prefill?.vendorId || (globalVendorId !== 'ALL' ? globalVendorId : vendors[0]?.id || 'AG'),
        peroranganId: prefill?.peroranganId || '',
        pesertaId: prefill?.pesertaId || '',
        tanggal: getTodayISO(),
        jenis: prefill?.jenis || 'Cicilan',
        metode: 'Transfer Bank',
        nominal:
          prefill?.nominal !== undefined && prefill?.nominal !== null && prefill?.nominal !== ''
            ? String(prefill.nominal)
            : '',
        keterangan: prefill?.keterangan || '',
      });
    }
  }, [isOpen, editingPayment, prefill, globalVendorId, vendors]);

  const vendorOperators = useMemo(
    () => peroranganList.filter((o) => o.vendorId === form.vendorId),
    [peroranganList, form.vendorId]
  );

  const selectedOperator = useMemo(
    () => vendorOperators.find((o) => o.id === form.peroranganId) || null,
    [vendorOperators, form.peroranganId]
  );

  const selectableParticipants = useMemo(() => {
    return participants
      .filter((p) => p.vendorId === form.vendorId)
      .filter((p) => {
        if (!form.peroranganId) return true;
        return p.peroranganId === form.peroranganId;
      })
      .sort((a, b) => {
        const sisaA = Math.max(0, (Number(a.tarif) || 0) - (Number(a.jumlahBayar) || 0));
        const sisaB = Math.max(0, (Number(b.tarif) || 0) - (Number(b.jumlahBayar) || 0));
        if (sisaA > 0 && sisaB === 0) return -1;
        if (sisaA === 0 && sisaB > 0) return 1;
        return a.nama.localeCompare(b.nama);
      });
  }, [participants, form.vendorId, form.peroranganId]);

  const selectedPeserta = useMemo(
    () => (form.pesertaId ? participants.find((p) => p.id === form.pesertaId) || null : null),
    [participants, form.pesertaId]
  );

  const vendorBalance = useMemo(
    () => computeVendorSummary(form.vendorId, participants, payments),
    [form.vendorId, participants, payments]
  );

  const operatorBalance = useMemo(
    () =>
      form.peroranganId
        ? computePeroranganSummary(form.peroranganId, participants, payments)
        : null,
    [form.peroranganId, participants, payments]
  );

  const pesertaBalance = useMemo(() => {
    if (!selectedPeserta) return null;
    const totalTagihan = Number(selectedPeserta.tarif) || 0;
    const totalSetoran = Math.max(0, Number(selectedPeserta.jumlahBayar) || 0);
    const diff = totalTagihan - totalSetoran;
    return {
      totalTagihan,
      totalSetoran,
      kurangBayar: diff > 0 ? diff : 0,
      lebihBayar: diff < 0 ? Math.abs(diff) : 0,
    };
  }, [selectedPeserta]);

  const activeBalance = pesertaBalance || operatorBalance || vendorBalance;

  const priorPayments = useMemo(
    () =>
      payments
        .filter((p) => {
          if (p.vendorId !== form.vendorId) return false;
          if (form.pesertaId) {
            if (p.pesertaId !== form.pesertaId) return false;
          } else if (form.peroranganId && p.peroranganId !== form.peroranganId) {
            return false;
          }
          if (editingPayment && p.id === editingPayment.id) return false;
          return true;
        })
        .sort((a, b) => (a.tanggal > b.tanggal ? 1 : -1)),
    [payments, form.vendorId, form.peroranganId, form.pesertaId, editingPayment]
  );

  if (!isOpen) return null;

  const nominalInput = Math.max(0, Number(form.nominal) || 0);
  const editingCountsTowardScope =
    editingPayment &&
    editingPayment.vendorId === form.vendorId &&
    (form.pesertaId
      ? editingPayment.pesertaId === form.pesertaId
      : !form.peroranganId || editingPayment.peroranganId === form.peroranganId);
  const previousPaid = editingCountsTowardScope
    ? Math.max(0, activeBalance.totalSetoran - (Number(editingPayment.nominal) || 0))
    : activeBalance.totalSetoran;
  const projectedTotalPaid = previousPaid + nominalInput;
  const projectedDiff = activeBalance.totalTagihan - projectedTotalPaid;
  const projectedKurang = Math.max(0, projectedDiff);
  const projectedLebih = Math.max(0, -projectedDiff);

  const getOperatorLabel = (orgId) => {
    if (!orgId) return 'Umum Vendor';
    return peroranganList.find((o) => o.id === orgId)?.nama || 'Subvendor';
  };

  const scopeLabel = selectedPeserta
    ? selectedPeserta.nama
    : selectedOperator
    ? selectedOperator.nama
    : `Vendor ${form.vendorId}`;

  const handleSubmit = (e) => {
    e.preventDefault();
    const numeric = Number(form.nominal);
    if (!numeric || numeric <= 0) return;
    const isFinal = projectedKurang === 0 && activeBalance.totalTagihan > 0;
    const resolvedJenis =
      !editingPayment && form.jenis === 'Cicilan' && isFinal ? 'Pelunasan' : form.jenis;
    onSubmit({
      ...form,
      jenis: resolvedJenis,
      nominal: numeric,
      keterangan: form.keterangan.trim() || '-',
      invoiceId: prefill?.invoiceId || null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            {editingPayment
              ? `Edit Transaksi (${editingPayment.noPembayaran})`
              : 'Catat Pembayaran / Cicilan'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {editingPayment && onSwitchToAddCicilan && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
              <div>
                <div className="font-bold">Ingin menambah cicilan baru (bukan mengubah cicilan ini)?</div>
                <div className="text-amber-700 mt-0.5">
                  Nominal transaksi ini ({formatRupiah(editingPayment.nominal)}) tetap tersimpan, lalu cicilan baru
                  ditambahkan terpisah.
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSwitchToAddCicilan({
                    vendorId: editingPayment.vendorId,
                    peroranganId: editingPayment.peroranganId || '',
                    pesertaId: editingPayment.pesertaId || '',
                    jenis: 'Cicilan',
                    nominal: '',
                  })
                }
                className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5 shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>+ Tambah Cicilan Baru</span>
              </button>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Pilih Vendor</label>
              <select
                value={form.vendorId}
                onChange={(e) => {
                  const nextVendor = e.target.value;
                  const stillValidOp = peroranganList.some(
                    (o) => o.id === form.peroranganId && o.vendorId === nextVendor
                  );
                  setForm({
                    ...form,
                    vendorId: nextVendor,
                    peroranganId: stillValidOp ? form.peroranganId : '',
                    pesertaId: '',
                  });
                }}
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
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Pilih Subvendor <span className="text-slate-400 font-normal">(Opsional)</span>
              </label>
              <select
                value={form.peroranganId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    peroranganId: e.target.value,
                    pesertaId: '',
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
              >
                <option value="">Umum / Gabungan Vendor</option>
                {vendorOperators.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Specific Pembuat SIM / Peserta Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Pembuat SIM / Peserta <span className="text-slate-400 font-normal">(Opsional — kosongkan untuk bayar vendor/subvendor langsung)</span>
            </label>
            <select
              value={form.pesertaId}
              onChange={(e) => {
                const nextPesertaId = e.target.value;
                const ps = participants.find((p) => p.id === nextPesertaId);
                if (ps) {
                  const sisa = Math.max(0, (Number(ps.tarif) || 0) - (Number(ps.jumlahBayar) || 0));
                  setForm((prev) => ({
                    ...prev,
                    pesertaId: nextPesertaId,
                    peroranganId: ps.peroranganId || prev.peroranganId,
                    nominal: !editingPayment && sisa > 0 ? String(sisa) : prev.nominal,
                    keterangan:
                      !editingPayment && !prev.keterangan
                        ? `Pembayaran SIM ${ps.nama} (${ps.jenisSim})`
                        : prev.keterangan,
                  }));
                } else {
                  setForm((prev) => ({ ...prev, pesertaId: '' }));
                }
              }}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
            >
              <option value="">
                — {selectedOperator ? `Gabungan Subvendor ${selectedOperator.nama}` : 'Bayar Vendor Langsung (Semua Peserta)'} —
              </option>
              {selectableParticipants.map((p) => {
                const sisa = Math.max(0, (Number(p.tarif) || 0) - (Number(p.jumlahBayar) || 0));
                return (
                  <option key={p.id} value={p.id}>
                    {p.nama} ({p.jenisSim}) —{' '}
                    {sisa > 0 ? `Sisa ${formatRupiah(sisa)}` : 'Lunas'}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Ringkasan Tagihan & Cicilan Sebelumnya */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80">
              <span className="font-bold text-slate-800">
                {selectedPeserta
                  ? `Tagihan Pembuat SIM: ${selectedPeserta.nama} (${selectedPeserta.jenisSim})`
                  : selectedOperator
                  ? `Tagihan Subvendor: ${selectedOperator.nama}`
                  : `Tagihan Langsung Vendor (${form.vendorId})`}
              </span>
              {(selectedPeserta || selectedOperator) && (
                <span className="text-[11px] text-slate-500 tabular-nums">
                  Sisa Vendor: {formatRupiah(vendorBalance.kurangBayar)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 tabular-nums">
              <div>
                <div className="text-slate-500">Total Tagihan</div>
                <div className="font-bold text-slate-900">{formatRupiah(activeBalance.totalTagihan)}</div>
              </div>
              <div>
                <div className="text-slate-500">Sudah Dicicil / Dibayar</div>
                <div className="font-bold text-emerald-700">{formatRupiah(previousPaid)}</div>
              </div>
              <div>
                <div className="text-slate-500">Kurang Bayar Saat Ini</div>
                <div className="font-bold text-red-600">
                  {formatRupiah(Math.max(0, activeBalance.totalTagihan - previousPaid))}
                </div>
              </div>
            </div>

            {priorPayments.length > 0 && (
              <div className="pt-2 border-t border-slate-200/80 space-y-1">
                <div className="text-[11px] font-bold text-slate-600">
                  Riwayat Cicilan Sebelumnya ({priorPayments.length}x):
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1">
                  {priorPayments.map((pay, idx) => (
                    <div key={pay.id} className="flex items-center justify-between text-[11px] text-slate-600">
                      <span>
                        Cicilan #{idx + 1} · {formatTanggalPendek(pay.tanggal)} ·{' '}
                        {!selectedOperator && !selectedPeserta ? `${getOperatorLabel(pay.peroranganId)} · ` : ''}
                        {pay.jenis}
                      </span>
                      <span className="font-bold text-slate-800 tabular-nums">{formatRupiah(pay.nominal)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeBalance.kurangBayar > 0 && !editingPayment && (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      nominal: String(activeBalance.kurangBayar),
                      jenis: 'Pelunasan',
                    }))
                  }
                  className="px-2.5 py-1.5 rounded-lg bg-brand-50 text-brand-700 border border-brand-200 font-bold hover:bg-brand-100"
                >
                  Isi Sisa Lunas ({scopeLabel}: {formatRupiah(activeBalance.kurangBayar)})
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Jenis Setoran</label>
              <select
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
              >
                {PAYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Metode Bayar</label>
              <select
                value={form.metode}
                onChange={(e) => setForm({ ...form, metode: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm bg-white"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {editingPayment ? 'Nominal Transaksi Ini (Rp)' : 'Nominal Cicilan Sekarang (Rp)'}
              </label>
              <input
                type="number"
                min="1000"
                step="1000"
                value={form.nominal}
                onChange={(e) => setForm({ ...form, nominal: e.target.value })}
                placeholder="Contoh: 500000"
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal Setor</label>
              <input
                type="date"
                value={form.tanggal}
                onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                required
              />
            </div>
          </div>

          {/* Live Akumulasi Setelah Ditambah */}
          <div className="rounded-xl bg-brand-50/70 border border-brand-200 p-3 text-xs space-y-1 tabular-nums">
            <div className="flex justify-between text-slate-600">
              <span>Cicilan Sebelumnya ({priorPayments.length}x):</span>
              <span className="font-semibold">{formatRupiah(previousPaid)}</span>
            </div>
            <div className="flex justify-between text-brand-700">
              <span>+ Cicilan Sekarang:</span>
              <span className="font-bold">{formatRupiah(nominalInput)}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-brand-200 font-bold text-slate-900">
              <span>= Total Terbayar Setelah Input:</span>
              <span className="text-emerald-700">{formatRupiah(projectedTotalPaid)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Sisa Kurang Bayar ({scopeLabel}):</span>
              {projectedKurang > 0 ? (
                <span className="text-red-600">{formatRupiah(projectedKurang)}</span>
              ) : projectedLebih > 0 ? (
                <span className="text-sky-700">Lunas (Titipan {formatRupiah(projectedLebih)})</span>
              ) : (
                <span className="text-emerald-700">Rp 0 (Lunas)</span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Keterangan (Opsional)</label>
            <input
              type="text"
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              placeholder="Contoh: Cicilan ke-2 transfer BCA"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
            >
              {editingPayment ? 'Simpan Koreksi' : '+ Tambah Cicilan / Setoran'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
