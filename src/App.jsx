import React, { useEffect, useMemo, useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import {
  DUMMY_USERS,
  INITIAL_ATTENDANCE,
  INITIAL_AUDIT_LOGS,
  INITIAL_EXPENSES,
  INITIAL_INVOICES,
  INITIAL_PARTICIPANTS,
  INITIAL_PAYMENTS,
  INITIAL_PERORANGAN,
  INITIAL_SYSTEM_SETTINGS,
  INITIAL_TARIFS,
  INITIAL_VENDORS,
  ROLE_META,
  ROLES,
} from './data/mockData';
import {
  computeVendorSummary,
  generatePaymentCode,
  generateRegCode,
  getDueBadgeMeta,
} from './utils/formatters';
import LoginPage from './components/LoginPage';
import LayoutShell, { NAV_GROUPS } from './components/LayoutShell';
import DashboardView from './components/DashboardView';
import PesertaView from './components/PesertaView';
import PemasukanView from './components/PemasukanView';
import PembayaranView from './components/PembayaranView';
import PengeluaranView from './components/PengeluaranView';
import LaporanView from './components/LaporanView';
import PencarianView from './components/PencarianView';
import VendorView from './components/VendorView';
import AbsensiView from './components/AbsensiView';
import {
  AuditLogView,
  BackupView,
  ManajemenUserView,
  MasterTarifView,
  PanduanView,
  PengaturanSistemView,
} from './components/AdminSettingsViews';
import PaymentFormModal from './components/PaymentFormModal';
import KwitansiModal from './components/KwitansiModal';
import VendorDetailModal from './components/VendorDetailModal';

const STORAGE_PREFIX = 'g70_sim_v4_';

function usePersistentState(key, defaultValue) {
  const [state, setState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PREFIX + key);
      if (saved !== null) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return typeof defaultValue === 'function' ? defaultValue() : defaultValue;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [key, state]);

  return [state, setState];
}

export default function App() {
  const [currentUser, setCurrentUser] = usePersistentState('user', null);
  const [users, setUsers] = usePersistentState('users', DUMMY_USERS);
  const [vendors, setVendors] = usePersistentState('vendors', INITIAL_VENDORS);
  const [peroranganList, setPeroranganList] = usePersistentState('perorangan', INITIAL_PERORANGAN);
  const [simTarifs, setSimTarifs] = usePersistentState('tarifs', INITIAL_TARIFS);
  const [participants, setParticipants] = usePersistentState('participants', INITIAL_PARTICIPANTS);
  const [payments, setPayments] = usePersistentState('payments', INITIAL_PAYMENTS);
  const [expenses, setExpenses] = usePersistentState('expenses', INITIAL_EXPENSES);
  const [invoices, setInvoices] = usePersistentState('invoices', INITIAL_INVOICES);
  const [attendanceList, setAttendanceList] = usePersistentState('attendance', INITIAL_ATTENDANCE);
  const [systemSettings, setSystemSettings] = usePersistentState('settings', INITIAL_SYSTEM_SETTINGS);
  const [logs, setLogs] = usePersistentState('logs', INITIAL_AUDIT_LOGS);

  const [activePage, setActivePage] = useState(() =>
    currentUser?.role === ROLES.PEGAWAI ? 'absensi' : 'dashboard'
  );
  const [pesertaFilters, setPesertaFilters] = useState({});
  const [pembayaranTab, setPembayaranTab] = useState('piutang');
  const [globalVendorId, setGlobalVendorId] = useState('ALL');

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [paymentPrefill, setPaymentPrefill] = useState(null);
  const [kwitansiPayment, setKwitansiPayment] = useState(null);
  const [detailVendorId, setDetailVendorId] = useState(null);
  const [switchModalOpen, setSwitchModalOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const addLog = (aksi, deskripsi, actor = currentUser) => {
    const entry = {
      id: `log-${Date.now()}`,
      waktu: new Date().toISOString(),
      pengguna: actor?.nama || 'Sistem',
      role: actor ? ROLE_META[actor.role]?.shortLabel : 'Sistem',
      aksi,
      deskripsi,
      ip: '127.0.0.1',
    };
    setLogs((prev) => [entry, ...prev].slice(0, 200));
  };

  const effectiveVendorId =
    currentUser?.role === ROLES.VENDOR && currentUser?.vendorId ? currentUser.vendorId : globalVendorId;

  const allowedPages = useMemo(() => {
    if (!currentUser) return [];
    return NAV_GROUPS.flatMap((g) => g.items)
      .filter((i) => i.roles.includes(currentUser.role))
      .map((i) => i.id);
  }, [currentUser]);

  const handleLogin = (user) => {
    setCurrentUser(user);
    setActivePage(user.role === ROLES.PEGAWAI ? 'absensi' : 'dashboard');
    setGlobalVendorId(user.role === ROLES.VENDOR && user.vendorId ? user.vendorId : 'ALL');
    setSwitchModalOpen(false);
    addLog('LOGIN', `Masuk ke sistem sebagai ${ROLE_META[user.role]?.shortLabel}`, user);
  };

  const handleLogout = () => {
    addLog('LOGOUT', 'Keluar dari sesi');
    setCurrentUser(null);
    setGlobalVendorId('ALL');
    setActivePage('dashboard');
  };

  const handleNavigate = (page, opts = {}) => {
    if (page === 'piutang') {
      if (allowedPages.length > 0 && !allowedPages.includes('pembayaran')) return;
      setPembayaranTab('piutang');
      setActivePage('pembayaran');
      return;
    }
    if (page === 'laporan_tagihan') {
      if (allowedPages.length > 0 && !allowedPages.includes('pembayaran')) return;
      setPembayaranTab('tagihan');
      setActivePage('pembayaran');
      return;
    }
    if (allowedPages.length > 0 && !allowedPages.includes(page)) return;
    if (page === 'peserta') {
      setPesertaFilters(opts);
    }
    if (page === 'pembayaran') {
      setPembayaranTab(opts?.tab === 'tagihan' ? 'tagihan' : 'piutang');
    }
    setActivePage(page);
  };

  const alerts = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== 'lunas')
      .filter((inv) => effectiveVendorId === 'ALL' || inv.vendorId === effectiveVendorId)
      .map((inv) => {
        const v = vendors.find((ven) => ven.id === inv.vendorId);
        return {
          ...inv,
          vendorKode: v?.kode || inv.vendorId,
          vendorNama: v?.nama || '',
          meta: getDueBadgeMeta(inv.dueDate, inv.status),
        };
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [invoices, vendors, effectiveVendorId]);

  // CRUD Participants
  const handleAddParticipant = (payload) => {
    const newId = `p-${Date.now()}`;
    const tarifNum = Number(payload.tarif) || 0;
    const isDirectLunas = payload.statusBayar === 'Lunas' && tarifNum > 0;
    const newItem = {
      ...payload,
      id: newId,
      noReg: generateRegCode(participants),
      tarif: tarifNum,
      statusBayar: isDirectLunas ? 'Lunas' : 'Belum Bayar',
      jumlahBayar: isDirectLunas ? tarifNum : 0,
    };
    setParticipants((prev) => [newItem, ...prev]);

    if (isDirectLunas) {
      const noPembayaran = generatePaymentCode(payments);
      const newPay = {
        id: `pay-${Date.now() + 1}`,
        noPembayaran,
        vendorId: newItem.vendorId,
        peroranganId: newItem.peroranganId || '',
        pesertaId: newId,
        tanggal: newItem.tanggalDaftar || getTodayISO(),
        jenis: 'Pelunasan',
        metode: 'Tunai',
        nominal: tarifNum,
        keterangan: `Pelunasan langsung saat registrasi ${newItem.nama} (${newItem.jenisSim})`,
        dicatatOleh: currentUser?.nama || 'Admin',
      };
      setPayments((prev) => [newPay, ...prev]);
      addLog('PEMBAYARAN', `Pelunasan langsung ${noPembayaran} (${newItem.nama}) Rp ${tarifNum}`);
    }

    addLog('PESERTA_SIM', `Input peserta ${newItem.nama} (${newItem.jenisSim} · ${newItem.vendorId})`);
    showToast(
      `Peserta ${newItem.nama} (${newItem.jenisSim}) berhasil ditambahkan${
        isDirectLunas ? ' (Lunas)' : ''
      }.`
    );
  };

  const handleUpdateParticipant = (id, payload) => {
    setParticipants((prev) => prev.map((p) => (p.id === id ? { ...p, ...payload } : p)));
    addLog('PESERTA_SIM', `Memperbarui data peserta ${payload.nama || id}`);
    showToast('Data peserta SIM diperbarui.');
  };

  const handleUpdateSimStatus = (id, nextStatus) => {
    const target = participants.find((p) => p.id === id);
    setParticipants((prev) => prev.map((p) => (p.id === id ? { ...p, statusSim: nextStatus } : p)));
    addLog('STATUS_SIM', `Status SIM ${target?.nama || id} diubah ke ${nextStatus}`);
    showToast('Status SIM diperbarui.');
  };

  const handleBulkUpdateParticipants = (ids, patch) => {
    setParticipants((prev) => prev.map((p) => (ids.includes(p.id) ? { ...p, ...patch } : p)));
    addLog('BULK_PESERTA', `Pembaruan masal pada ${ids.length} peserta`);
    showToast(`${ids.length} peserta diperbarui.`);
  };

  const handleBulkDeleteParticipants = (ids) => {
    setParticipants((prev) => prev.filter((p) => !ids.includes(p.id)));
    addLog('BULK_HAPUS', `Menghapus masal ${ids.length} peserta`);
    showToast(`${ids.length} peserta dihapus.`);
  };

  const handleDeleteParticipant = (id) => {
    const target = participants.find((p) => p.id === id);
    setParticipants((prev) => prev.filter((p) => p.id !== id));
    addLog('HAPUS_PESERTA', `Menghapus peserta ${target?.nama || id}`);
    showToast('Data peserta dihapus.');
  };

  // CRUD Payments
  const handleOpenQuickPay = (prefill = null) => {
    setEditingPayment(null);
    setPaymentPrefill(prefill);
    setPaymentModalOpen(true);
  };

  const recalcPesertaPayStatus = (tarif, jumlahBayar) => {
    const t = Number(tarif) || 0;
    const paid = Math.max(0, Number(jumlahBayar) || 0);
    if (t > 0 && paid >= t) return 'Lunas';
    if (paid > 0) return 'DP';
    return 'Belum Bayar';
  };

  const handleSavePayment = (payload) => {
    if (editingPayment) {
      const oldPesertaId = editingPayment.pesertaId || '';
      const newPesertaId = payload.pesertaId || '';
      const oldNominal = Number(editingPayment.nominal) || 0;
      const newNominal = Number(payload.nominal) || 0;

      setPayments((prev) =>
        prev.map((p) =>
          p.id === editingPayment.id
            ? {
                ...p,
                vendorId: payload.vendorId,
                peroranganId: payload.peroranganId || '',
                pesertaId: newPesertaId,
                tanggal: payload.tanggal,
                jenis: payload.jenis,
                metode: payload.metode,
                nominal: newNominal,
                keterangan: payload.keterangan,
              }
            : p
        )
      );

      if (oldPesertaId || newPesertaId) {
        setParticipants((prev) =>
          prev.map((ps) => {
            let nextPaid = Math.max(0, Number(ps.jumlahBayar) || 0);
            let changed = false;
            if (oldPesertaId && ps.id === oldPesertaId) {
              nextPaid = Math.max(0, nextPaid - oldNominal);
              changed = true;
            }
            if (newPesertaId && ps.id === newPesertaId) {
              nextPaid = Math.max(0, nextPaid + newNominal);
              changed = true;
            }
            if (!changed) return ps;
            return {
              ...ps,
              jumlahBayar: nextPaid,
              statusBayar: recalcPesertaPayStatus(ps.tarif, nextPaid),
            };
          })
        );
      }

      addLog('PEMBAYARAN', `Mengubah pembayaran ${editingPayment.noPembayaran}`);
      showToast(`Pembayaran ${editingPayment.noPembayaran} diperbarui.`);
    } else {
      const noPembayaran = generatePaymentCode(payments);
      const newPesertaId = payload.pesertaId || '';
      const nominalNum = Number(payload.nominal) || 0;
      const newPay = {
        id: `pay-${Date.now()}`,
        noPembayaran,
        vendorId: payload.vendorId,
        peroranganId: payload.peroranganId || '',
        pesertaId: newPesertaId,
        tanggal: payload.tanggal,
        jenis: payload.jenis,
        metode: payload.metode,
        nominal: nominalNum,
        keterangan: payload.keterangan,
        dicatatOleh: currentUser?.nama || 'Admin',
      };
      setPayments((prev) => [newPay, ...prev]);

      if (newPesertaId) {
        setParticipants((prev) =>
          prev.map((ps) => {
            if (ps.id !== newPesertaId) return ps;
            const nextPaid = Math.max(0, (Number(ps.jumlahBayar) || 0) + nominalNum);
            return {
              ...ps,
              jumlahBayar: nextPaid,
              statusBayar: recalcPesertaPayStatus(ps.tarif, nextPaid),
            };
          })
        );
      }

      if (payload.invoiceId) {
        setInvoices((prev) => prev.map((inv) => (inv.id === payload.invoiceId ? { ...inv, status: 'lunas' } : inv)));
      }
      const targetPeserta = newPesertaId ? participants.find((ps) => ps.id === newPesertaId) : null;
      addLog(
        'PEMBAYARAN',
        `Mencatat setoran ${noPembayaran} (${payload.vendorId}${targetPeserta ? ` · ${targetPeserta.nama}` : ''}) sebesar Rp ${nominalNum}`
      );
      showToast(
        `Setoran ${noPembayaran}${targetPeserta ? ` untuk ${targetPeserta.nama}` : ''} berhasil dicatat.`
      );
    }
    setPaymentModalOpen(false);
    setEditingPayment(null);
    setPaymentPrefill(null);
  };

  const handleDeletePayment = (id) => {
    const target = payments.find((p) => p.id === id);
    setPayments((prev) => prev.filter((p) => p.id !== id));
    if (target?.pesertaId) {
      const delNominal = Number(target.nominal) || 0;
      setParticipants((prev) =>
        prev.map((ps) => {
          if (ps.id !== target.pesertaId) return ps;
          const nextPaid = Math.max(0, (Number(ps.jumlahBayar) || 0) - delNominal);
          return {
            ...ps,
            jumlahBayar: nextPaid,
            statusBayar: recalcPesertaPayStatus(ps.tarif, nextPaid),
          };
        })
      );
    }
    addLog('HAPUS_PEMBAYARAN', `Menghapus pembayaran ${target?.noPembayaran || id}`);
    showToast('Data pembayaran dihapus.');
  };

  // CRUD Expenses
  const handleAddExpense = (payload) => {
    setExpenses((prev) => [{ id: `exp-${Date.now()}`, ...payload }, ...prev]);
    addLog('PENGELUARAN', `Catat pengeluaran ${payload.kategori} sebesar Rp ${payload.nominal}`);
    showToast('Catatan pengeluaran disimpan.');
  };

  const handleUpdateExpense = (id, payload) => {
    setExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, ...payload } : e)));
    addLog('PENGELUARAN', `Memperbarui pengeluaran ${payload.kategori}`);
    showToast('Pengeluaran diperbarui.');
  };

  const handleDeleteExpense = (id) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    addLog('HAPUS_PENGELUARAN', `Menghapus catatan pengeluaran ${id}`);
    showToast('Catatan pengeluaran dihapus.');
  };

  // CRUD Invoices (H-1)
  const handleAddInvoice = (payload) => {
    const nextCode = `TGH-2026-${String(invoices.length + 1).padStart(3, '0')}`;
    setInvoices((prev) => [{ id: `inv-${Date.now()}`, kodeTagihan: nextCode, status: 'belum_lunas', ...payload }, ...prev]);
    addLog('TAGIHAN', `Membuat jadwal tagihan ${nextCode} (${payload.vendorId})`);
    showToast(`Jadwal tagihan ${nextCode} ditambahkan.`);
  };

  const handleMarkInvoicePaid = (id) => {
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status: 'lunas' } : inv)));
    addLog('TAGIHAN', `Menandai tagihan ${id} lunas`);
    showToast('Tagihan ditandai sudah lunas.');
  };

  const handleDeleteInvoice = (id) => {
    setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    showToast('Jadwal tagihan dihapus.');
  };

  // Admin Settings Handlers
  const handleAddTarif = (payload) => {
    setSimTarifs((prev) => [...prev, { id: `trf-${Date.now()}`, ...payload }]);
    addLog('MASTER_TARIF', `Menambah tarif ${payload.jenisSim} (${payload.tipeProses})`);
    showToast('Tarif baru ditambahkan.');
  };
  const handleUpdateTarif = (id, payload) => {
    setSimTarifs((prev) => prev.map((t) => (t.id === id ? { ...t, ...payload } : t)));
    addLog('MASTER_TARIF', `Memperbarui tarif ${payload.jenisSim}`);
    showToast('Tarif diperbarui.');
  };
  const handleDeleteTarif = (id) => {
    setSimTarifs((prev) => prev.filter((t) => t.id !== id));
    showToast('Tarif dihapus.');
  };

  const handleAddPerorangan = (payload) => {
    const newOrg = { id: `org-${Date.now()}`, ...payload };
    setPeroranganList((prev) => [...prev, newOrg]);
    addLog('SUBVENDOR', `Menambah subvendor ${newOrg.nama} (${newOrg.vendorId})`);
    showToast(`Subvendor "${newOrg.nama}" ditambahkan.`);
    return newOrg;
  };
  const handleUpdatePerorangan = (id, payload) => {
    setPeroranganList((prev) => prev.map((o) => (o.id === id ? { ...o, ...payload } : o)));
    showToast(`Data subvendor "${payload.nama}" diperbarui.`);
  };
  const handleDeletePerorangan = (id) => {
    setPeroranganList((prev) => prev.filter((o) => o.id !== id));
    setParticipants((prev) => prev.map((p) => (p.peroranganId === id ? { ...p, peroranganId: '' } : p)));
    showToast('Subvendor dihapus.');
  };

  const handleClockIn = (record) => {
    setAttendanceList((prev) => {
      const exists = prev.find((a) => a.userId === record.userId && a.tanggal === record.tanggal);
      if (exists) {
        return prev.map((a) => (a.id === exists.id ? { ...a, ...record } : a));
      }
      return [{ id: `abs-${Date.now()}`, ...record }, ...prev];
    });
    addLog('ABSENSI', `${record.nama} absen masuk jam ${record.jamMasuk} (${record.status})`);
    showToast(
      record.potonganPoin > 0
        ? `Absen masuk tercatat jam ${record.jamMasuk} (Terlambat: -${record.potonganPoin} poin).`
        : `Absen masuk tercatat jam ${record.jamMasuk} (Tepat Waktu).`
    );
  };
  const handleClockOut = (id, jamPulang) => {
    const target = attendanceList.find((a) => a.id === id);
    setAttendanceList((prev) => prev.map((a) => (a.id === id ? { ...a, jamPulang } : a)));
    addLog('ABSENSI', `${target?.nama || 'Pegawai'} absen pulang jam ${jamPulang}`);
    showToast(`Absen pulang tercatat jam ${jamPulang}.`);
  };
  const handleDeleteAttendance = (id) => {
    setAttendanceList((prev) => prev.filter((a) => a.id !== id));
    showToast('Catatan absensi dihapus.');
  };

  const handleAddVendor = (newVendor) => {
    if (vendors.some((v) => v.kode.toUpperCase() === newVendor.kode.toUpperCase())) {
      showToast(`Kode vendor ${newVendor.kode} sudah terdaftar.`);
      return;
    }
    setVendors((prev) => [...prev, newVendor]);
    addLog('MASTER_VENDOR', `Menambah vendor ${newVendor.kode} — ${newVendor.nama}`);
    showToast(`Vendor ${newVendor.kode} ditambahkan.`);
  };
  const handleUpdateVendor = (id, payload) => {
    setVendors((prev) => prev.map((v) => (v.id === id ? { ...v, ...payload } : v)));
    showToast('Data vendor diperbarui.');
  };
  const handleDeleteVendor = (id) => {
    setVendors((prev) => prev.filter((v) => v.id !== id));
    showToast('Vendor dihapus.');
  };

  const handleAddUser = (payload) => {
    setUsers((prev) => [...prev, { id: `usr-${Date.now()}`, ...payload }]);
    addLog('MANAJEMEN_USER', `Menambah akun ${payload.username}`);
    showToast(`User ${payload.username} ditambahkan.`);
  };
  const handleUpdateUser = (id, payload) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...payload } : u)));
    showToast('Data user diperbarui.');
  };
  const handleResetPassword = (id) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, password: '123' } : u)));
    showToast('Password user direset ke "123".');
  };
  const handleDeleteUser = (id) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
    showToast('User dihapus.');
  };

  const handleResetDemoData = () => {
    setVendors(INITIAL_VENDORS);
    setPeroranganList(INITIAL_PERORANGAN);
    setSimTarifs(INITIAL_TARIFS);
    setParticipants(INITIAL_PARTICIPANTS);
    setPayments(INITIAL_PAYMENTS);
    setExpenses(INITIAL_EXPENSES);
    setInvoices(INITIAL_INVOICES);
    setAttendanceList(INITIAL_ATTENDANCE);
    setUsers(DUMMY_USERS);
    setSystemSettings(INITIAL_SYSTEM_SETTINGS);
    setGlobalVendorId('ALL');
    addLog('RESET_DATA', 'Mengembalikan seluruh data ke kondisi demo awal');
    showToast('Seluruh data demo dikembalikan ke kondisi awal.');
  };

  const handleClearOperationalData = () => {
    setParticipants([]);
    setPayments([]);
    setExpenses([]);
    setInvoices([]);
    addLog('CLEAR_DATA', 'Mengosongkan data transaksi operasional');
    showToast('Data transaksi dikosongkan.');
  };

  const handleRestoreJSON = (bundle) => {
    if (bundle.vendors) setVendors(bundle.vendors);
    if (bundle.simTarifs) setSimTarifs(bundle.simTarifs);
    if (bundle.participants) setParticipants(bundle.participants);
    if (bundle.payments) setPayments(bundle.payments);
    if (bundle.expenses) setExpenses(bundle.expenses);
    if (bundle.invoices) setInvoices(bundle.invoices);
    if (bundle.users) setUsers(bundle.users);
    if (bundle.systemSettings) setSystemSettings(bundle.systemSettings);
    addLog('RESTORE_BACKUP', 'Memulihkan database dari file JSON');
    showToast('Data berhasil dipulihkan dari file backup!');
  };

  if (!currentUser) {
    return <LoginPage users={users} systemSettings={systemSettings} onLogin={handleLogin} />;
  }

  const kwitansiVendor = kwitansiPayment ? vendors.find((v) => v.id === kwitansiPayment.vendorId) : null;
  const kwitansiSummary = kwitansiPayment
    ? computeVendorSummary(kwitansiPayment.vendorId, participants, payments)
    : null;

  return (
    <>
      <LayoutShell
        currentUser={currentUser}
        activePage={activePage}
        onNavigate={handleNavigate}
        vendors={vendors}
        globalVendorId={effectiveVendorId}
        onChangeGlobalVendor={setGlobalVendorId}
        alerts={alerts}
        systemSettings={systemSettings}
        onOpenTagihan={() => handleNavigate('laporan_tagihan')}
        onQuickPayInvoice={(inv) =>
          handleOpenQuickPay({
            vendorId: inv.vendorId,
            peroranganId: inv.peroranganId || '',
            nominal: inv.nominalTagihan,
            jenis: 'Pelunasan',
            keterangan: `Pembayaran ${inv.kodeTagihan} — ${inv.judul}`,
            invoiceId: inv.id,
          })
        }
        onLogout={handleLogout}
        onSwitchAccount={() => setSwitchModalOpen(true)}
      >
        {activePage === 'dashboard' && (
          <DashboardView
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            payments={payments}
            expenses={expenses}
            alerts={alerts}
            globalVendorId={effectiveVendorId}
            onNavigate={handleNavigate}
            onOpenQuickPay={handleOpenQuickPay}
            onOpenVendorDetail={setDetailVendorId}
          />
        )}

        {activePage === 'peserta' && (
          <PesertaView
            key={JSON.stringify(pesertaFilters)}
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            simTarifs={simTarifs}
            participants={participants}
            globalVendorId={effectiveVendorId}
            systemSettings={systemSettings}
            initialFilters={pesertaFilters}
            onAddParticipant={handleAddParticipant}
            onUpdateParticipant={handleUpdateParticipant}
            onUpdateStatus={handleUpdateSimStatus}
            onBulkUpdateParticipants={handleBulkUpdateParticipants}
            onBulkDeleteParticipants={handleBulkDeleteParticipants}
            onDeleteParticipant={handleDeleteParticipant}
            onAddQuickVendor={handleAddVendor}
            onAddPerorangan={handleAddPerorangan}
          />
        )}

        {activePage === 'pemasukan' && (
          <PemasukanView
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            globalVendorId={effectiveVendorId}
            onNavigate={handleNavigate}
          />
        )}

        {activePage === 'riwayat_pembayaran' && (
          <PembayaranView
            mode="riwayat"
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            payments={payments}
            invoices={invoices}
            globalVendorId={effectiveVendorId}
            initialTab="pembayaran"
            onOpenAddPayment={() => handleOpenQuickPay(null)}
            onOpenQuickPay={handleOpenQuickPay}
            onOpenVendorDetail={setDetailVendorId}
            onOpenEditPayment={(pay) => {
              setEditingPayment(pay);
              setPaymentPrefill(null);
              setPaymentModalOpen(true);
            }}
            onDeletePayment={handleDeletePayment}
            onOpenKwitansi={setKwitansiPayment}
            onAddInvoice={handleAddInvoice}
            onMarkInvoicePaid={handleMarkInvoicePaid}
            onDeleteInvoice={handleDeleteInvoice}
          />
        )}

        {activePage === 'pembayaran' && (
          <PembayaranView
            mode="piutang_tagihan"
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            payments={payments}
            invoices={invoices}
            globalVendorId={effectiveVendorId}
            initialTab={pembayaranTab}
            onOpenAddPayment={() => handleOpenQuickPay(null)}
            onOpenQuickPay={handleOpenQuickPay}
            onOpenVendorDetail={setDetailVendorId}
            onOpenEditPayment={(pay) => {
              setEditingPayment(pay);
              setPaymentPrefill(null);
              setPaymentModalOpen(true);
            }}
            onDeletePayment={handleDeletePayment}
            onOpenKwitansi={setKwitansiPayment}
            onAddInvoice={handleAddInvoice}
            onMarkInvoicePaid={handleMarkInvoicePaid}
            onDeleteInvoice={handleDeleteInvoice}
          />
        )}

        {activePage === 'pengeluaran' && currentUser.role !== ROLES.VENDOR && (
          <PengeluaranView
            currentUser={currentUser}
            vendors={vendors}
            expenses={expenses}
            attendanceList={attendanceList}
            globalVendorId={effectiveVendorId}
            onAddExpense={handleAddExpense}
            onUpdateExpense={handleUpdateExpense}
            onDeleteExpense={handleDeleteExpense}
            onGoToRekap={() => handleNavigate('laporan_rincian_pengeluaran')}
            onGoToAbsensi={() => handleNavigate('absensi')}
          />
        )}

        {activePage === 'absensi' && currentUser.role !== ROLES.VENDOR && (
          <AbsensiView
            currentUser={currentUser}
            users={users}
            attendanceList={attendanceList}
            systemSettings={systemSettings}
            onClockIn={handleClockIn}
            onClockOut={handleClockOut}
            onDeleteAttendance={handleDeleteAttendance}
            onAddPegawai={(payload) => {
              handleAddUser(payload);
            }}
            onDeletePegawai={(id) => {
              const target = users.find((u) => u.id === id);
              handleDeleteUser(id);
              setAttendanceList((prev) => prev.filter((a) => a.userId !== id));
              if (target) showToast(`Pegawai "${target.nama}" dihapus.`);
            }}
          />
        )}

        {activePage.startsWith('laporan_') && (
          <LaporanView
            activeTab={activePage}
            onSelectTab={handleNavigate}
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            payments={payments}
            expenses={expenses}
            globalVendorId={effectiveVendorId}
            systemSettings={systemSettings}
          />
        )}

        {activePage === 'cari' && (
          <PencarianView
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            payments={payments}
            expenses={expenses}
            invoices={invoices}
            globalVendorId={effectiveVendorId}
            onNavigate={handleNavigate}
            onOpenVendorDetail={setDetailVendorId}
          />
        )}

        {activePage === 'tarif' &&
          (currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT) && (
          <MasterTarifView
            simTarifs={simTarifs}
            onAddTarif={handleAddTarif}
            onUpdateTarif={handleUpdateTarif}
            onDeleteTarif={handleDeleteTarif}
          />
        )}

        {activePage === 'vendor' &&
          (currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT) && (
          <VendorView
            currentUser={currentUser}
            vendors={vendors}
            peroranganList={peroranganList}
            participants={participants}
            globalVendorId={effectiveVendorId}
            onAddVendor={handleAddVendor}
            onUpdateVendor={handleUpdateVendor}
            onDeleteVendor={handleDeleteVendor}
            onAddPerorangan={handleAddPerorangan}
            onUpdatePerorangan={handleUpdatePerorangan}
            onDeletePerorangan={handleDeletePerorangan}
            onQuickAddPeserta={(vendorId) => {
              setGlobalVendorId(vendorId);
              handleNavigate('peserta', { openAdd: true });
            }}
          />
        )}

        {activePage === 'user' &&
          (currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT) && (
          <ManajemenUserView
            users={users}
            vendors={vendors}
            onAddUser={handleAddUser}
            onUpdateUser={handleUpdateUser}
            onResetPassword={handleResetPassword}
            onDeleteUser={handleDeleteUser}
          />
        )}

        {activePage === 'audit' &&
          (currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT) && (
          <AuditLogView logs={logs} />
        )}

        {activePage === 'backup' &&
          (currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT) && (
          <BackupView
            stateBundle={{ vendors, simTarifs, participants, payments, expenses, invoices, users, systemSettings, logs }}
            onRestoreJSON={handleRestoreJSON}
          />
        )}

        {activePage === 'pengaturan' &&
          (currentUser.role === ROLES.SUPER_ADMIN || currentUser.role === ROLES.ADMIN_INPUT) && (
          <PengaturanSistemView
            systemSettings={systemSettings}
            onSaveSettings={(next) => {
              setSystemSettings(next);
              addLog('PENGATURAN', 'Memperbarui identitas perusahaan');
              showToast('Pengaturan sistem disimpan.');
            }}
            onResetDemoData={handleResetDemoData}
            onClearOperationalData={handleClearOperationalData}
          />
        )}

        {activePage === 'panduan' && <PanduanView currentUser={currentUser} onNavigate={handleNavigate} />}
      </LayoutShell>

      <PaymentFormModal
        isOpen={paymentModalOpen}
        editingPayment={editingPayment}
        prefill={paymentPrefill}
        vendors={vendors}
        peroranganList={peroranganList}
        participants={participants}
        payments={payments}
        globalVendorId={effectiveVendorId}
        onClose={() => {
          setPaymentModalOpen(false);
          setEditingPayment(null);
          setPaymentPrefill(null);
        }}
        onSwitchToAddCicilan={(nextPrefill) => {
          setEditingPayment(null);
          setPaymentPrefill(nextPrefill);
        }}
        onSubmit={handleSavePayment}
      />

      <KwitansiModal
        payment={kwitansiPayment}
        vendor={kwitansiVendor}
        peroranganList={peroranganList}
        participants={participants}
        payments={payments}
        vendorSummary={kwitansiSummary}
        systemSettings={systemSettings}
        onClose={() => setKwitansiPayment(null)}
      />

      <VendorDetailModal
        vendorId={detailVendorId}
        vendors={vendors}
        peroranganList={peroranganList}
        participants={participants}
        payments={payments}
        invoices={invoices}
        onClose={() => setDetailVendorId(null)}
        onOpenQuickPay={currentUser.role !== ROLES.VENDOR ? handleOpenQuickPay : null}
      />

      {switchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Ganti Akun Demo (3 Role)</h3>
              <button type="button" onClick={() => setSwitchModalOpen(false)} className="p-1 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 max-h-[75vh] overflow-y-auto">
              {users.map((u) => {
                const meta = ROLE_META[u.role];
                const isCurrent = u.id === currentUser.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleLogin(u)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                      isCurrent ? 'border-brand-600 bg-brand-50/50' : 'border-slate-200 hover:border-brand-500 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border mb-1 ${meta.badgeClass}`}>
                        {meta.shortLabel}
                      </span>
                      <div className="text-sm font-bold text-slate-900">{u.nama}</div>
                      <div className="text-xs text-slate-500">{u.jabatan}</div>
                    </div>
                    <span className="text-xs font-bold text-brand-600 flex items-center gap-1 shrink-0">
                      {isCurrent ? 'Aktif' : 'Pilih'}
                      {!isCurrent && <ArrowRight className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 z-50 rounded-xl bg-slate-900 text-white px-4 py-3 text-xs sm:text-sm font-semibold shadow-lg no-print">
          {toastMsg}
        </div>
      )}
    </>
  );
}
