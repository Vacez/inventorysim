import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Wallet,
  CreditCard,
  ArrowUpRight,
  Calendar,
  CalendarDays,
  CalendarRange,
  FileSpreadsheet,
  BellRing,
  Layers,
  Receipt,
  Search,
  Sliders,
  Store,
  UserCog,
  Activity,
  DatabaseBackup,
  Settings,
  BookOpen,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  AlertTriangle,
  ArrowRight,
  Lock,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { ROLE_META, ROLES } from '../data/mockData';
import { formatRupiah, formatTanggalPendek } from '../utils/formatters';

export const NAV_GROUPS = [
  {
    group: 'MENU UTAMA',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'peserta', label: 'Data Peserta', icon: Users, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'pemasukan', label: 'Pemasukan', icon: Wallet, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'riwayat_pembayaran', label: 'Pembayaran', icon: CreditCard, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'pembayaran', label: 'Piutang & Tagihan', icon: BellRing, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'pengeluaran', label: 'Pengeluaran', icon: ArrowUpRight, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR] },
      { id: 'absensi', label: 'Absensi Pegawai', icon: UserCheck, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.PEGAWAI] },
    ],
  },
  {
    group: 'LAPORAN & REKAP',
    items: [
      { id: 'laporan_harian', label: 'Laporan Harian', icon: CalendarDays, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'laporan_bulanan', label: 'Laporan Bulanan', icon: CalendarRange, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'laporan_tahunan', label: 'Laporan Tahunan', icon: Calendar, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'laporan_keuangan', label: 'Laporan Keuangan', icon: FileSpreadsheet, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
      { id: 'laporan_rincian_biaya', label: 'Rincian Biaya Proses', icon: Layers, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR] },
      { id: 'laporan_rincian_pengeluaran', label: 'Rincian Pengeluaran', icon: Receipt, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR] },
      { id: 'cari', label: 'Pencarian', icon: Search, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
    ],
  },
  {
    group: 'PENGATURAN',
    items: [
      { id: 'tarif', label: 'Master Tarif & Biaya', icon: Sliders, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT] },
      { id: 'vendor', label: 'Master Kode / Vendor', icon: Store, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT] },
      { id: 'user', label: 'Manajemen User', icon: UserCog, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT] },
      { id: 'audit', label: 'Log Aktivitas', icon: Activity, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT] },
      { id: 'backup', label: 'Backup Database', icon: DatabaseBackup, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT] },
      { id: 'pengaturan', label: 'Pengaturan Sistem', icon: Settings, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT] },
      { id: 'panduan', label: 'Panduan Penggunaan', icon: BookOpen, roles: [ROLES.SUPER_ADMIN, ROLES.ADMIN_INPUT, ROLES.OPERATOR, ROLES.VENDOR] },
    ],
  },
];

export default function LayoutShell({
  currentUser,
  activePage,
  onNavigate,
  vendors,
  globalVendorId,
  onChangeGlobalVendor,
  alerts,
  systemSettings,
  onOpenTagihan,
  onQuickPayInvoice,
  onLogout,
  onSwitchAccount,
  children,
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => i.roles.includes(currentUser.role)),
  })).filter((g) => g.items.length > 0);

  const allVisibleItems = visibleGroups.flatMap((g) => g.items);
  const activeItem = allVisibleItems.find((i) => i.id === activePage) || allVisibleItems[0];

  const currentMeta = ROLE_META[currentUser.role];
  const isVendorLocked = currentUser.role === ROLES.VENDOR;
  const isPegawai = currentUser.role === ROLES.PEGAWAI;
  const activeVendorObj = vendors.find((v) => v.id === globalVendorId);

  const hMinus1Alerts = alerts.filter((a) => a.meta.code === 'h_minus_1');
  const urgentAlerts = alerts.filter((a) => ['h_minus_1', 'hari_ini', 'terlambat'].includes(a.meta.code));

  const handleSelectNav = (id) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-slate-800 pb-20 lg:pb-0">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex fixed inset-y-0 left-0 z-30 flex-col bg-white border-r border-slate-200 no-print ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-brand-600 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
              G70
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-bold text-slate-900 text-sm truncate">gudang 70</div>
                <div className="text-[11px] text-slate-500 truncate">Sistem Kolektif SIM</div>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
          {visibleGroups.map((group) => (
            <div key={group.group} className="space-y-1">
              {!sidebarCollapsed && (
                <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group.group}
                </div>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                const showBadge = item.id === 'pembayaran' && urgentAlerts.length > 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 border border-brand-200/70'
                        : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand-600' : 'text-slate-400'}`} />
                      {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {showBadge && !sidebarCollapsed && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                        {urgentAlerts.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          {!sidebarCollapsed && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5">
              <div className="text-xs font-bold text-slate-900 truncate">{currentUser.nama}</div>
              <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${currentMeta.badgeClass}`}>
                {currentMeta.shortLabel}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 border border-slate-200"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Ganti Akun / Keluar</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className={sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'}>
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 no-print">
          <div className="px-4 lg:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 hover:bg-slate-100"
                aria-label="Buka menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {activeItem?.label}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500 truncate">
                  {systemSettings?.namaPerusahaan || 'Gudang 70'} ·{' '}
                  {isVendorLocked
                    ? `Portal Vendor ${activeVendorObj?.kode || ''}`
                    : activeVendorObj
                    ? `Filter Vendor: ${activeVendorObj.kode} — ${activeVendorObj.nama}`
                    : 'Keseluruhan Data (Semua Vendor)'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Notification Bell (Auto H-1 & Due Dates) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setAccountMenuOpen(false);
                  }}
                  className="relative p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                  aria-label="Notifikasi Tagihan"
                >
                  <BellRing className="w-4 h-4" />
                  {urgentAlerts.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {urgentAlerts.length}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setNotifOpen(false)} />
                    <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-12 sm:w-96 z-40 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                        <div>
                          <div className="text-sm font-bold text-slate-900">Pengingat Tagihan Otomatis</div>
                          <div className="text-[11px] text-slate-500">Otomatis muncul 1 hari sebelum jatuh tempo</div>
                        </div>
                        <button type="button" onClick={() => setNotifOpen(false)} className="p-1 text-slate-400">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {urgentAlerts.length === 0 ? (
                          <div className="p-6 text-center text-sm text-slate-500">Tidak ada tagihan mendesak saat ini.</div>
                        ) : (
                          urgentAlerts.map((item) => (
                            <div key={item.id} className="p-3.5 hover:bg-slate-50 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span
                                    className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border mb-1 ${
                                      item.meta.tone === 'amber'
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-red-50 text-red-700 border-red-200'
                                    }`}
                                  >
                                    {item.meta.label}
                                  </span>
                                  <div className="text-xs font-bold text-slate-900">
                                    {item.vendorKode} — {item.vendorNama}
                                  </div>
                                  <div className="text-xs text-slate-600">{item.judul}</div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-xs font-bold text-slate-900 tabular-nums">
                                    {formatRupiah(item.nominalTagihan)}
                                  </div>
                                  <div className="text-[11px] text-slate-400">{formatTanggalPendek(item.dueDate)}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {currentUser.role !== ROLES.VENDOR && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNotifOpen(false);
                                      onQuickPayInvoice(item);
                                    }}
                                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-brand-600 text-white text-xs font-semibold"
                                  >
                                    Catat Pembayaran
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotifOpen(false);
                                    onOpenTagihan();
                                  }}
                                  className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold"
                                >
                                  Lihat Detail
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Account Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50"
                >
                  <div className="w-7 h-7 rounded-full bg-brand-600 text-white text-xs font-bold flex items-center justify-center">
                    {currentUser.nama.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:block text-left">
                    <div className="text-xs font-bold text-slate-900 leading-tight max-w-[130px] truncate">
                      {currentUser.nama}
                    </div>
                    <div className="text-[10px] text-slate-500 leading-tight">{currentMeta.shortLabel}</div>
                  </div>
                </button>

                {accountMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setAccountMenuOpen(false)} />
                    <div className="absolute right-0 top-12 w-64 z-40 rounded-2xl bg-white border border-slate-200 shadow-xl p-2">
                      <div className="px-3 py-2 border-b border-slate-100 mb-1">
                        <div className="text-xs font-bold text-slate-900">{currentUser.nama}</div>
                        <div className="text-[11px] text-slate-500">{currentMeta.label}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onSwitchAccount();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                        <span>Ganti Role / Akun Demo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Global Vendor Filter Bar (Hidden for Pegawai role since Pegawai is attendance-only) */}
          {!isPegawai && (
          <div className="px-4 lg:px-6 py-2.5 bg-slate-50/90 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Filter className="w-3.5 h-3.5 text-brand-600" />
                <span>Filter Vendor Global:</span>
              </span>

              {isVendorLocked ? (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                  <Lock className="w-3.5 h-3.5" />
                  <span>
                    Khusus Vendor: {activeVendorObj?.kode} — {activeVendorObj?.nama}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                  <select
                    aria-label="Filter Vendor Global"
                    value={globalVendorId}
                    onChange={(e) => onChangeGlobalVendor(e.target.value)}
                    className="w-full sm:w-64 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-800"
                  >
                    <option value="ALL">Semua Vendor (Keseluruhan)</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.kode} — {v.nama}
                      </option>
                    ))}
                  </select>
                  {globalVendorId !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => onChangeGlobalVendor('ALL')}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 shrink-0"
                    >
                      Lihat Semua
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="text-[11px] text-slate-500 hidden md:block">
              Sinkron otomatis di seluruh fitur &amp; laporan.
            </div>
          </div>
          )}
        </header>

        {/* Automatic H-1 Alert Banner (not for Pegawai) */}
        {!isPegawai && hMinus1Alerts.length > 0 && !bannerDismissed && (
          <div className="px-4 lg:px-6 pt-4 no-print">
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-amber-900">
                    Pengingat Otomatis Tagihan: {hMinus1Alerts.length} tagihan jatuh tempo besok!
                  </div>
                  <p className="text-xs text-amber-800 mt-0.5">
                    {hMinus1Alerts.map((a) => `${a.vendorKode} (${formatRupiah(a.nominalTagihan)})`).join(' · ')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenTagihan}
                  className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <span>Cek Tagihan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  className="p-2 rounded-xl text-amber-700 hover:bg-amber-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="p-4 lg:p-6 max-w-[1440px] mx-auto">{children}</main>
      </div>

      {/* Mobile Full Drawer (all 20 menus) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col justify-between p-4 shadow-xl overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-brand-600 text-white font-extrabold text-sm flex items-center justify-center">
                    G70
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-sm">gudang 70</div>
                    <div className="text-[11px] text-slate-500">Kolektif SIM</div>
                  </div>
                </div>
                <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-2 text-slate-500">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                {visibleGroups.map((group) => (
                  <div key={group.group} className="space-y-1">
                    <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {group.group}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectNav(item.id)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold ${
                            isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className="w-4 h-4" />
                            <span>{item.label}</span>
                          </span>
                          {item.id === 'pembayaran' && urgentAlerts.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                              {urgentAlerts.length}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-slate-200 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLogout();
                }}
                className="w-full py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Ganti Akun / Keluar</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-slate-200 px-1 py-1.5 flex items-center justify-around no-print">
        {(isPegawai
          ? [{ id: 'absensi', label: 'Absensi', icon: UserCheck }]
          : [
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'peserta', label: 'Peserta', icon: Users },
              { id: 'pembayaran', label: 'Piutang', icon: BellRing, badge: urgentAlerts.length },
              { id: 'laporan_keuangan', label: 'Laporan', icon: FileSpreadsheet },
            ]
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleSelectNav(tab.id)}
              className={`relative flex-1 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl min-h-[48px] text-[11px] font-semibold ${
                isActive ? 'text-brand-700 bg-brand-50/70' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="mt-0.5 truncate">{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex-1 flex flex-col items-center justify-center py-1.5 px-1 rounded-xl min-h-[48px] text-[11px] font-semibold text-slate-500"
        >
          <Menu className="w-5 h-5" />
          <span className="mt-0.5">Menu</span>
        </button>
      </nav>
    </div>
  );
}
