export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentTimeHHMM() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function addDaysISO(days) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() + days);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntil(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatRupiah(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatRingkas(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) {
    return `${num < 0 ? '-' : ''}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${num < 0 ? '-' : ''}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  return formatRupiah(num);
}

export function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${d} ${months[m - 1] || ''} ${y}`;
}

export function formatTanggalPendek(dateStr) {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[m - 1] || ''} ${y}`;
}

export function formatDateTimeID(isoStr) {
  if (!isoStr) return '-';
  try {
    const dt = new Date(isoStr);
    return dt.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

export function normalizeName(name) {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function sumCostComponents(costs = {}) {
  return Object.values(costs || {}).reduce((acc, val) => acc + (Number(val) || 0), 0);
}

export function evaluateAttendance(jamMasuk, maxClockIn = '08:00', latePenalty = 5) {
  const [h, m] = String(jamMasuk || '08:00').split(':').map(Number);
  const [mh, mm] = String(maxClockIn || '08:00').split(':').map(Number);
  const mins = (h || 0) * 60 + (m || 0);
  const maxMins = (mh || 8) * 60 + (mm || 0);
  const lateMinutes = Math.max(0, mins - maxMins);
  const isLate = lateMinutes > 0;
  return {
    isLate,
    lateMinutes,
    status: isLate ? 'terlambat' : 'tepat_waktu',
    potonganPoin: isLate ? Number(latePenalty) || 5 : 0,
  };
}

export function computePeroranganSummary(peroranganId, participants, payments = []) {
  const list = participants.filter((p) => p.peroranganId === peroranganId);
  const listPayments = payments.filter((pay) => pay.peroranganId === peroranganId);
  const totalTagihan = list.reduce((sum, p) => sum + (Number(p.tarif) || 0), 0);
  const totalBiayaProses = list.reduce((sum, p) => sum + sumCostComponents(p.costs), 0);
  const totalSetoran = listPayments.reduce((sum, pay) => sum + (Number(pay.nominal) || 0), 0);
  const selisih = totalTagihan - totalSetoran;
  const bySimMap = {};
  for (const p of list) {
    bySimMap[p.jenisSim] = (bySimMap[p.jenisSim] || 0) + 1;
  }
  return {
    totalPeserta: list.length,
    dalamProses: list.filter((p) => p.statusSim === 'dalam_proses').length,
    sudahDiambil: list.filter((p) => p.statusSim === 'sudah_diambil').length,
    sudahDiterima: list.filter((p) => p.statusSim === 'sudah_diterima').length,
    totalTagihan,
    totalBiayaProses,
    totalSetoran,
    kurangBayar: selisih > 0 ? selisih : 0,
    lebihBayar: selisih < 0 ? Math.abs(selisih) : 0,
    statusPiutang:
      totalTagihan === 0 && totalSetoran === 0
        ? 'Lunas'
        : selisih < 0
        ? 'Titipan'
        : selisih === 0
        ? 'Lunas'
        : totalSetoran > 0
        ? 'Sebagian'
        : 'Belum Bayar',
    progressPct:
      totalTagihan > 0 ? Math.min(100, Math.round((totalSetoran / totalTagihan) * 100)) : totalSetoran > 0 ? 100 : 0,
    simBreakdown: Object.entries(bySimMap).map(([jenisSim, jumlah]) => ({ jenisSim, jumlah })),
    participants: list,
    payments: listPayments,
  };
}

export function computeVendorSummary(vendorId, participants, payments) {
  const vendorParticipants = participants.filter((p) => p.vendorId === vendorId);
  const vendorPayments = payments.filter((p) => p.vendorId === vendorId);

  const totalTagihan = vendorParticipants.reduce((sum, p) => sum + (Number(p.tarif) || 0), 0);
  const totalBiayaProses = vendorParticipants.reduce((sum, p) => sum + sumCostComponents(p.costs), 0);
  const totalSetoran = vendorPayments.reduce((sum, p) => sum + (Number(p.nominal) || 0), 0);
  const selisih = totalTagihan - totalSetoran;

  return {
    totalPeserta: vendorParticipants.length,
    dalamProses: vendorParticipants.filter((p) => p.statusSim === 'dalam_proses').length,
    sudahDiambil: vendorParticipants.filter((p) => p.statusSim === 'sudah_diambil').length,
    sudahDiterima: vendorParticipants.filter((p) => p.statusSim === 'sudah_diterima').length,
    belumDicetak: vendorParticipants.filter((p) => p.statusKartu === 'Belum Dicetak').length,
    totalTagihan,
    totalBiayaProses,
    totalSetoran,
    kurangBayar: selisih > 0 ? selisih : 0,
    lebihBayar: selisih < 0 ? Math.abs(selisih) : 0,
    statusPiutang:
      totalTagihan === 0 && totalSetoran === 0
        ? 'Lunas'
        : selisih < 0
        ? 'Titipan'
        : selisih === 0
        ? 'Lunas'
        : totalSetoran > 0
        ? 'Sebagian'
        : 'Belum Bayar',
    progressPct:
      totalTagihan > 0 ? Math.min(100, Math.round((totalSetoran / totalTagihan) * 100)) : totalSetoran > 0 ? 100 : 0,
  };
}

export function getDueBadgeMeta(dueDate, status) {
  if (status === 'lunas') {
    return { code: 'lunas', label: 'Sudah Lunas', shortLabel: 'Lunas', tone: 'emerald' };
  }
  const diff = getDaysUntil(dueDate);
  if (diff === null) {
    return { code: 'jadwal', label: 'Terjadwal', shortLabel: 'Terjadwal', tone: 'slate' };
  }
  if (diff < 0) {
    return {
      code: 'terlambat',
      label: `Terlambat ${Math.abs(diff)} hari`,
      shortLabel: `Lewat ${Math.abs(diff)}h`,
      tone: 'red',
    };
  }
  if (diff === 0) {
    return { code: 'hari_ini', label: 'Jatuh Tempo Hari Ini', shortLabel: 'Hari Ini', tone: 'red' };
  }
  if (diff === 1) {
    return { code: 'h_minus_1', label: 'Besok Jatuh Tempo', shortLabel: 'Besok', tone: 'amber' };
  }
  return { code: 'mendatang', label: `${diff} hari lagi`, shortLabel: `${diff} hari lagi`, tone: 'blue' };
}

export function generatePaymentCode(existingPayments = []) {
  const today = getTodayISO().replace(/-/g, '');
  const prefix = `PAY-${today}-`;
  let maxNum = 0;
  for (const item of existingPayments) {
    if (item.noPembayaran && item.noPembayaran.startsWith(prefix)) {
      const tail = parseInt(item.noPembayaran.slice(prefix.length), 10);
      if (!Number.isNaN(tail) && tail > maxNum) maxNum = tail;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export function generateRegCode(existingParticipants = []) {
  let maxNum = 1000;
  for (const item of existingParticipants) {
    if (item.noReg && item.noReg.startsWith('SIM-')) {
      const tail = parseInt(item.noReg.slice(4), 10);
      if (!Number.isNaN(tail) && tail > maxNum) maxNum = tail;
    }
  }
  return `SIM-${maxNum + 1}`;
}

export function chunkArray(arr, size = 40) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out.length > 0 ? out : [[]];
}

export function downloadCSV(filename, headers, rows) {
  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
