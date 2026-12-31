import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  LogIn,
  LogOut as LogOutIcon,
  Award,
  Plus,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ATTENDANCE_CONFIG, ROLES } from '../data/mockData';
import {
  evaluateAttendance,
  formatTanggal,
  formatTanggalPendek,
  getCurrentTimeHHMM,
  getTodayISO,
} from '../utils/formatters';

const ATTENDANCE_STATUS_META = {
  tepat_waktu: {
    label: 'Tepat Waktu',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  terlambat: {
    label: 'Terlambat',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  belum_absen: {
    label: 'Belum Absen',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
};

export default function AbsensiView({
  currentUser,
  users = [],
  attendanceList = [],
  systemSettings,
  onClockIn,
  onClockOut,
  onDeleteAttendance,
  onAddPegawai,
  onDeletePegawai,
}) {
  const today = getTodayISO();
  const maxClockIn = systemSettings?.batasJamAbsen || ATTENDANCE_CONFIG.MAX_CLOCK_IN;
  const latePenalty = Number(systemSettings?.potonganPoinTelat ?? ATTENDANCE_CONFIG.LATE_PENALTY_POINTS);

  const [nowTime, setNowTime] = useState(() => getCurrentTimeHHMM());
  const [dateFilter, setDateFilter] = useState(today);
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | tepat_waktu | terlambat | belum_absen
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [clockOutModalTarget, setClockOutModalTarget] = useState(null);
  const [clockOutTime, setClockOutTime] = useState(() => getCurrentTimeHHMM());
  const [pegawaiModalOpen, setPegawaiModalOpen] = useState(false);
  const [pegawaiForm, setPegawaiForm] = useState({ nama: '', username: '', password: '123' });
  const [pegawaiError, setPegawaiError] = useState('');

  const isAdmin =
    currentUser.role === ROLES.SUPER_ADMIN ||
    currentUser.role === ROLES.ADMIN_INPUT ||
    currentUser.role === ROLES.OPERATOR;

  const employees = useMemo(
    () =>
      users.filter((u) => u.role === ROLES.PEGAWAI && (u.status || 'aktif') === 'aktif'),
    [users]
  );

  const [manualForm, setManualForm] = useState({
    userId: employees[0]?.id || '',
    tanggal: today,
    jamMasuk: '07:50',
    jamPulang: '',
    catatan: '',
  });

  useEffect(() => {
    if (!employees.some((e) => e.id === manualForm.userId) && employees[0]?.id) {
      setManualForm((prev) => ({ ...prev, userId: employees[0].id }));
    }
  }, [employees, manualForm.userId]);

  useEffect(() => {
    const timer = setInterval(() => setNowTime(getCurrentTimeHHMM()), 15000);
    return () => clearInterval(timer);
  }, []);

  const myTodayRecord = useMemo(
    () => attendanceList.find((a) => a.userId === currentUser.id && a.tanggal === today),
    [attendanceList, currentUser.id, today]
  );

  const liveEval = useMemo(
    () => evaluateAttendance(nowTime, maxClockIn, latePenalty),
    [nowTime, maxClockIn, latePenalty]
  );

  const targetEmployees = useMemo(
    () =>
      currentUser.role === ROLES.PEGAWAI
        ? employees.filter((e) => e.id === currentUser.id)
        : employees,
    [employees, currentUser]
  );

  const scopedAttendance = useMemo(() => {
    const existingRows = attendanceList
      .filter((a) => {
        if (currentUser.role === ROLES.PEGAWAI && a.userId !== currentUser.id) return false;
        if (dateFilter && a.tanggal !== dateFilter) return false;
        return true;
      })
      .map((a) => ({ ...a, isSynthetic: false }));

    const targetDateForPending = dateFilter || today;
    const presentIdsOnTargetDate = new Set(
      attendanceList
        .filter((a) => a.tanggal === targetDateForPending)
        .map((a) => a.userId)
    );

    const belumAbsenRows = targetEmployees
      .filter((emp) => !presentIdsOnTargetDate.has(emp.id))
      .map((emp) => ({
        id: `belum-${targetDateForPending}-${emp.id}`,
        userId: emp.id,
        nama: emp.nama,
        jabatan: 'Pegawai',
        tanggal: targetDateForPending,
        jamMasuk: '',
        jamPulang: '',
        status: 'belum_absen',
        potonganPoin: 0,
        isSynthetic: true,
      }));

    return [...existingRows, ...belumAbsenRows]
      .filter((row) => (statusFilter === 'ALL' ? true : row.status === statusFilter))
      .sort((a, b) => {
        if (a.tanggal !== b.tanggal) return a.tanggal < b.tanggal ? 1 : -1;
        if (a.isSynthetic !== b.isSynthetic) return a.isSynthetic ? 1 : -1;
        if (!a.isSynthetic && !b.isSynthetic && a.jamMasuk !== b.jamMasuk) {
          return a.jamMasuk.localeCompare(b.jamMasuk);
        }
        return a.nama.localeCompare(b.nama);
      });
  }, [attendanceList, targetEmployees, currentUser, dateFilter, statusFilter, today]);

  const employeePointSummary = useMemo(() => {
    return targetEmployees.map((emp) => {
      const records = attendanceList.filter((a) => a.userId === emp.id);
      const todayRecord = records.find((r) => r.tanggal === today);
      const hadir = records.length;
      const tepatWaktu = records.filter((r) => r.status === 'tepat_waktu').length;
      const terlambat = records.filter((r) => r.status === 'terlambat').length;
      const totalPotongan = records.reduce((s, r) => s + (Number(r.potonganPoin) || 0), 0);
      const sisaPoin = Math.max(0, ATTENDANCE_CONFIG.BASE_POINTS - totalPotongan);
      return {
        emp,
        todayRecordId: todayRecord?.id || '',
        todayStatus: todayRecord ? todayRecord.status : 'belum_absen',
        todayJamMasuk: todayRecord?.jamMasuk || '',
        todayJamPulang: todayRecord?.jamPulang || '',
        hadir,
        tepatWaktu,
        terlambat,
        totalPotongan,
        sisaPoin,
      };
    });
  }, [targetEmployees, attendanceList, today]);

  const todaySummaryCounts = useMemo(() => {
    const tepatWaktu = employeePointSummary.filter((r) => r.todayStatus === 'tepat_waktu').length;
    const terlambat = employeePointSummary.filter((r) => r.todayStatus === 'terlambat').length;
    const belumAbsen = employeePointSummary.filter((r) => r.todayStatus === 'belum_absen').length;
    return { tepatWaktu, terlambat, belumAbsen };
  }, [employeePointSummary]);

  const myPointRow = employeePointSummary.find((r) => r.emp.id === currentUser.id);

  const handleSelfClockIn = (customTime = null) => {
    const jam = customTime || getCurrentTimeHHMM();
    const evaluation = evaluateAttendance(jam, maxClockIn, latePenalty);
    onClockIn({
      userId: currentUser.id,
      nama: currentUser.nama,
      jabatan: 'Pegawai',
      tanggal: today,
      jamMasuk: jam,
      jamPulang: '',
      status: evaluation.status,
      potonganPoin: evaluation.potonganPoin,
      catatan: evaluation.isLate
        ? `Terlambat ${evaluation.lateMinutes} menit (batas ${maxClockIn})`
        : `Hadir tepat waktu sebelum ${maxClockIn}`,
    });
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const emp = employees.find((u) => u.id === manualForm.userId);
    if (!emp) return;
    const evaluation = evaluateAttendance(manualForm.jamMasuk, maxClockIn, latePenalty);
    onClockIn({
      userId: emp.id,
      nama: emp.nama,
      jabatan: 'Pegawai',
      tanggal: manualForm.tanggal,
      jamMasuk: manualForm.jamMasuk,
      jamPulang: manualForm.jamPulang || '',
      status: evaluation.status,
      potonganPoin: evaluation.potonganPoin,
      catatan:
        manualForm.catatan.trim() ||
        (evaluation.isLate
          ? `Terlambat ${evaluation.lateMinutes} menit (lewat ${maxClockIn})`
          : `Hadir tepat waktu`),
    });
    setManualForm((prev) => ({ ...prev, jamPulang: '', catatan: '' }));
    setManualModalOpen(false);
  };

  const openClockOutModal = (record) => {
    setClockOutModalTarget(record);
    setClockOutTime(record.jamPulang || getCurrentTimeHHMM());
  };

  const handleClockOutSubmit = (e) => {
    e.preventDefault();
    if (!clockOutModalTarget || !clockOutTime) return;
    onClockOut(clockOutModalTarget.id, clockOutTime);
    setClockOutModalTarget(null);
  };

  const handleAddPegawaiSubmit = (e) => {
    e.preventDefault();
    const nama = pegawaiForm.nama.trim();
    if (!nama) return;
    const uname =
      (pegawaiForm.username.trim() || nama.toLowerCase().replace(/[^a-z0-9]+/g, '_')).toLowerCase();
    if (users.some((u) => u.username.toLowerCase() === uname)) {
      setPegawaiError(`Username "${uname}" sudah dipakai. Silakan gunakan username lain.`);
      return;
    }
    setPegawaiError('');
    onAddPegawai?.({
      nama,
      username: uname,
      password: pegawaiForm.password.trim() || '123',
      jabatan: 'Pegawai',
      role: ROLES.PEGAWAI,
      vendorId: null,
      status: 'aktif',
    });
    setPegawaiForm({ nama: '', username: '', password: '123' });
    setPegawaiModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Top Clock-In Banner & Rule */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-800 text-xs font-bold">
              <Clock className="w-3.5 h-3.5" />
              <span>Batas Maksimal Jam Masuk: {maxClockIn} WIB (Lewat = Potongan -{latePenalty} Poin)</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Absensi Pegawai — {currentUser.nama}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Tanggal: <strong>{formatTanggal(today)}</strong> · Jam saat ini:{' '}
              <strong className="text-slate-900 tabular-nums">{nowTime} WIB</strong>
              {myPointRow && (
                <>
                  {' '}
                  · Sisa Poin Anda:{' '}
                  <strong className="text-brand-700 tabular-nums">
                    {myPointRow.sisaPoin} / {ATTENDANCE_CONFIG.BASE_POINTS}
                  </strong>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {currentUser.role === ROLES.PEGAWAI && (
              <>
                {!myTodayRecord ? (
                  <>
                    <span className="px-3 py-2 rounded-xl border bg-amber-50 text-amber-700 border-amber-200 text-xs font-bold">
                      Status Hari Ini: Belum Absen
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelfClockIn()}
                      className={`min-h-[44px] px-5 py-2.5 rounded-xl text-white text-sm font-bold flex items-center gap-2 ${
                        liveEval.isLate
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      <LogIn className="w-4 h-4" />
                      <span>
                        Absen Masuk Sekarang ({nowTime}){liveEval.isLate ? ` · Telat -${latePenalty} Poin` : ''}
                      </span>
                    </button>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                        myTodayRecord.status === 'terlambat'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {myTodayRecord.status === 'terlambat' ? (
                        <AlertTriangle className="w-4 h-4" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      <span>
                        Sudah Masuk {myTodayRecord.jamMasuk} WIB
                        {myTodayRecord.potonganPoin > 0 ? ` (-${myTodayRecord.potonganPoin} Poin)` : ' (Tepat Waktu)'}
                      </span>
                    </span>
                    {!myTodayRecord.jamPulang ? (
                      <button
                        type="button"
                        onClick={() => onClockOut(myTodayRecord.id, getCurrentTimeHHMM())}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <LogOutIcon className="w-4 h-4" />
                        <span>Absen Pulang ({nowTime})</span>
                      </button>
                    ) : (
                      <span className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold">
                        Sudah Pulang: {myTodayRecord.jamPulang} WIB
                      </span>
                    )}
                  </div>
                )}
              </>
            )}

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPegawaiError('');
                    setPegawaiForm({ nama: '', username: '', password: '123' });
                    setPegawaiModalOpen(true);
                  }}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold flex items-center gap-1.5"
                >
                  <UserPlus className="w-4 h-4 text-brand-600" />
                  <span>Tambah Pegawai</span>
                </button>
                <button
                  type="button"
                  onClick={() => setManualModalOpen(true)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Input Absen Pegawai</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Quick Demo Simulation Strip (if Pegawai hasn't clocked in today) */}
        {!myTodayRecord && currentUser.role === ROLES.PEGAWAI && (
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Simulasi Demo Jam Absen:</span>
            <button
              type="button"
              onClick={() => handleSelfClockIn('07:50')}
              className="px-3 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 font-semibold hover:bg-emerald-100"
            >
              Simulasi Masuk 07:50 (Tepat Waktu)
            </button>
            <button
              type="button"
              onClick={() => handleSelfClockIn('08:15')}
              className="px-3 py-1 rounded-lg border border-red-200 bg-red-50 text-red-700 font-semibold hover:bg-red-100"
            >
              Simulasi Masuk 08:15 (Lewat 08:00 · -{latePenalty} Poin)
            </button>
          </div>
        )}
      </section>

      {/* Daftar Pegawai & Rekap Poin */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-brand-600" />
              <span>Daftar Pegawai &amp; Rekap Poin ({employeePointSummary.length} Pegawai)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Poin dasar {ATTENDANCE_CONFIG.BASE_POINTS} · Setiap keterlambatan lewat pukul {maxClockIn} WIB
              dipotong {latePenalty} poin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Tepat Waktu: {todaySummaryCounts.tepatWaktu}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200">
              Terlambat: {todaySummaryCounts.terlambat}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              Belum Absen: {todaySummaryCounts.belumAbsen}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-2.5 px-3 w-10">No</th>
                <th className="py-2.5 px-3">Nama Pegawai</th>
                <th className="py-2.5 px-3">Keterangan</th>
                <th className="py-2.5 px-3">Status Hari Ini</th>
                <th className="py-2.5 px-3">Jam Masuk</th>
                <th className="py-2.5 px-3">Jam Pulang</th>
                <th className="py-2.5 px-3 text-right">Total Hadir</th>
                <th className="py-2.5 px-3 text-right">Tepat Waktu</th>
                <th className="py-2.5 px-3 text-right">Terlambat</th>
                <th className="py-2.5 px-3 text-right">Potongan Poin</th>
                <th className="py-2.5 px-3 text-right">Sisa Poin</th>
                {isAdmin && <th className="py-2.5 px-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employeePointSummary.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 12 : 11} className="py-8 text-center text-slate-500">
                    Belum ada data pegawai. Klik &ldquo;Tambah Pegawai&rdquo; untuk menambahkan.
                  </td>
                </tr>
              ) : (
                employeePointSummary.map((row, idx) => {
                  const statusMeta = ATTENDANCE_STATUS_META[row.todayStatus] || ATTENDANCE_STATUS_META.belum_absen;
                  return (
                  <tr key={row.emp.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{row.emp.nama}</div>
                      <div className="text-[11px] text-slate-400">User: {row.emp.username}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-800 border border-violet-200 text-[11px] font-bold">
                        Pegawai
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-semibold whitespace-nowrap">
                      {row.todayJamMasuk ? `${row.todayJamMasuk} WIB` : <span className="text-slate-400 font-normal">-</span>}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                      {row.todayJamPulang ? (
                        <span className="font-semibold text-slate-800">{row.todayJamPulang} WIB</span>
                      ) : row.todayJamMasuk ? (
                        <span className="inline-flex px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                          Belum Pulang
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{row.hadir}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-emerald-700 tabular-nums">
                      {row.tepatWaktu}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-red-600 tabular-nums">
                      {row.terlambat}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-red-600 tabular-nums">
                      {row.totalPotongan > 0 ? `-${row.totalPotongan}` : '0'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-brand-700 tabular-nums">
                      {row.sisaPoin}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Hapus pegawai "${row.emp.nama}"?`)) {
                              onDeletePegawai?.(row.emp.id);
                            }
                          }}
                          title="Hapus pegawai"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Riwayat Absensi */}
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>Daftar Kehadiran Pegawai</span>
            </h3>
            <p className="text-xs text-slate-500">
              Data kehadiran harian ini juga tampil di menu Pengeluaran untuk perhitungan Makan &amp; Gaji Karyawan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Semua Tanggal
              </button>
            )}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs sm:text-sm bg-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="tepat_waktu">Tepat Waktu</option>
              <option value="terlambat">Terlambat</option>
              <option value="belum_absen">Belum Absen</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-2.5 px-3">Tanggal</th>
                <th className="py-2.5 px-3">Nama</th>
                <th className="py-2.5 px-3">Jabatan</th>
                <th className="py-2.5 px-3">Jam Masuk</th>
                <th className="py-2.5 px-3">Jam Pulang</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Potongan Poin</th>
                {isAdmin && <th className="py-2.5 px-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedAttendance.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="py-8 text-center text-slate-500">
                    Belum ada catatan absensi pada filter ini.
                  </td>
                </tr>
              ) : (
                scopedAttendance.map((a) => {
                  const statusMeta = ATTENDANCE_STATUS_META[a.status] || ATTENDANCE_STATUS_META.belum_absen;
                  return (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 whitespace-nowrap">{formatTanggalPendek(a.tanggal)}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">{a.nama}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">Pegawai</td>
                    <td className="py-2.5 px-3 tabular-nums font-semibold whitespace-nowrap">
                      {a.isSynthetic ? (
                        <span className="text-slate-400 font-normal">-</span>
                      ) : (
                        `${a.jamMasuk} WIB`
                      )}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                      {a.isSynthetic ? (
                        <span className="text-slate-400">-</span>
                      ) : a.jamPulang ? (
                        <span className="font-semibold text-slate-800">{a.jamPulang} WIB</span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                          Belum Pulang
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold tabular-nums text-red-600">
                      {a.potonganPoin > 0 ? `-${a.potonganPoin}` : '0'}
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {a.isSynthetic ? (
                          <button
                            type="button"
                            onClick={() => {
                              setManualForm((prev) => ({
                                ...prev,
                                userId: a.userId,
                                tanggal: a.tanggal,
                                jamPulang: '',
                              }));
                              setManualModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 text-[11px] font-bold"
                          >
                            + Absen
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            {!a.jamPulang && (
                              <button
                                type="button"
                                onClick={() => openClockOutModal(a)}
                                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                              >
                                <LogOutIcon className="w-3 h-3" />
                                <span>Pulang</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onDeleteAttendance(a.id)}
                              title="Hapus catatan absen"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Tambah Pegawai (Admin Input & Super Admin) */}
      {pegawaiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Tambah Pegawai Baru</h3>
              <button type="button" onClick={() => setPegawaiModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddPegawaiSubmit} className="p-5 space-y-3.5">
              {pegawaiError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-semibold">
                  {pegawaiError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nama Pegawai <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={pegawaiForm.nama}
                  onChange={(e) => setPegawaiForm({ ...pegawaiForm, nama: e.target.value })}
                  placeholder="Contoh: Hendra"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Username Login (Opsional)
                  </label>
                  <input
                    type="text"
                    value={pegawaiForm.username}
                    onChange={(e) => setPegawaiForm({ ...pegawaiForm, username: e.target.value })}
                    placeholder="Otomatis dari nama"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
                  <input
                    type="text"
                    value={pegawaiForm.password}
                    onChange={(e) => setPegawaiForm({ ...pegawaiForm, password: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>
              <div className="rounded-xl bg-violet-50 border border-violet-200 px-3 py-2 text-xs text-violet-800">
                Role otomatis diset sebagai <strong>Pegawai</strong> (hanya akses menu Absensi).
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPegawaiModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
                  Simpan Pegawai
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Input Absensi Modal (Admin Input & Super Admin) */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Catat Absensi Pegawai</h3>
              <button type="button" onClick={() => setManualModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleManualSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Pegawai</label>
                <select
                  value={manualForm.userId}
                  onChange={(e) => setManualForm({ ...manualForm, userId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nama} (Pegawai)
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={manualForm.tanggal}
                    onChange={(e) => setManualForm({ ...manualForm, tanggal: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Jam Masuk</label>
                  <input
                    type="time"
                    value={manualForm.jamMasuk}
                    onChange={(e) => setManualForm({ ...manualForm, jamMasuk: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Jam Pulang</label>
                  <input
                    type="time"
                    value={manualForm.jamPulang}
                    onChange={(e) => setManualForm({ ...manualForm, jamPulang: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-600">
                Evaluasi otomatis:{' '}
                {evaluateAttendance(manualForm.jamMasuk, maxClockIn, latePenalty).isLate ? (
                  <strong className="text-red-600">Terlambat (Potongan -{latePenalty} Poin)</strong>
                ) : (
                  <strong className="text-emerald-700">Tepat Waktu (0 Potongan)</strong>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={manualForm.catatan}
                  onChange={(e) => setManualForm({ ...manualForm, catatan: e.target.value })}
                  placeholder="Keterangan kehadiran..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">
                  Simpan Absensi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Catat Jam Pulang Pegawai */}
      {clockOutModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Catat Absen Pulang</h3>
                <p className="text-[11px] text-slate-500">
                  {clockOutModalTarget.nama} · {formatTanggalPendek(clockOutModalTarget.tanggal)}
                </p>
              </div>
              <button type="button" onClick={() => setClockOutModalTarget(null)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleClockOutSubmit} className="p-5 space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600 flex justify-between">
                <span>Jam Masuk Tercatat:</span>
                <strong className="text-slate-900 tabular-nums">{clockOutModalTarget.jamMasuk} WIB</strong>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Jam Pulang</label>
                <input
                  type="time"
                  value={clockOutTime}
                  onChange={(e) => setClockOutTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-bold tabular-nums"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClockOutModalTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  Simpan Jam Pulang
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
