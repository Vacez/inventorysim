import React, { useState } from 'react';
import { ShieldCheck, UserPlus, Store, UserCheck, Lock, User, ArrowRight, AlertCircle, CheckCircle2 } from 'lucide-react';
import { DUMMY_USERS, ROLE_META, ROLES } from '../data/mockData';

const ROLE_ICON = {
  [ROLES.SUPER_ADMIN]: ShieldCheck,
  [ROLES.ADMIN_INPUT]: UserPlus,
  [ROLES.VENDOR]: Store,
  [ROLES.PEGAWAI]: UserCheck,
};

export default function LoginPage({ users = DUMMY_USERS, systemSettings, onLogin }) {
  const [username, setUsername] = useState('superadmin');
  const [password, setPassword] = useState('123');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const matched = users.find(
      (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password
    );
    if (!matched) {
      setError('Username atau password tidak cocok. Gunakan salah satu akun demo di bawah.');
      return;
    }
    setError('');
    onLogin(matched);
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 rounded-xl bg-brand-600 text-white flex items-center justify-center font-extrabold text-lg">
                G70
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  {systemSettings?.namaPerusahaan || 'Gudang 70'}
                </h1>
                <p className="text-xs text-slate-500">Sistem Database Kolektif SIM &amp; Kas</p>
              </div>
            </div>

            <h2 className="text-lg font-bold text-slate-900 mb-1">Masuk ke Akun Anda</h2>
            <p className="text-sm text-slate-500 mb-6">
              Pilih akun demo di samping atau masukkan username &amp; password secara manual.
            </p>

            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5" htmlFor="login-username">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: superadmin"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-600 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5" htmlFor="login-password">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password demo: 123"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-brand-600 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>Masuk</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-1.5">
            <div className="flex items-center gap-2 text-slate-700 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Seluruh fitur sistem lama lengkap + tampilan ramah pemilik usaha</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Anti-duplikat nama+jenis SIM, status SIM 3 tahap &amp; pengingat tagihan</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-1">Masuk Cepat Pakai Akun Demo (4 Role)</h2>
            <p className="text-sm text-slate-500 mb-5">
              Klik salah satu kartu untuk mencoba peran <strong>Super Admin</strong>, <strong>Admin (Input User)</strong>, <strong>Vendor</strong>, atau <strong>Pegawai (Khusus Absen)</strong>.
            </p>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {users
                .filter((u) => u.role !== ROLES.PEGAWAI)
                .map((user) => {
                  const meta = ROLE_META[user.role];
                  const Icon = ROLE_ICON[user.role] || User;
                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => onLogin(user)}
                      className="group text-left rounded-xl border border-slate-200 hover:border-brand-500 hover:bg-brand-50/30 p-4 transition-all flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${meta.badgeClass}`}>
                            <Icon className="w-3.5 h-3.5" />
                            {meta.shortLabel}
                          </span>
                          <span className="text-xs font-semibold text-brand-600 group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                            Masuk <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <p className="font-bold text-slate-900 text-sm">{user.nama}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{user.jabatan}</p>
                      </div>
                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                        <span>User: <strong className="text-slate-700">{user.username}</strong></span>
                        <span>Pass: <strong className="text-slate-700">{user.password}</strong></span>
                      </div>
                    </button>
                  );
                })}
            </div>

            {users.some((u) => u.role === ROLES.PEGAWAI) && (
              <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/50 p-3.5 space-y-2">
                <div className="text-xs font-bold text-violet-900 flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-violet-600" />
                  <span>Login Cepat Pegawai (Khusus Absen — Password: 123)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {users
                    .filter((u) => u.role === ROLES.PEGAWAI)
                    .map((peg) => (
                      <button
                        key={peg.id}
                        type="button"
                        onClick={() => onLogin(peg)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-violet-200 hover:border-violet-500 hover:bg-violet-50 text-xs font-bold text-slate-800"
                      >
                        {peg.nama}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 rounded-xl bg-slate-50 border border-slate-200 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Perbedaan Hak Akses</h3>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li><strong className="text-slate-800">1. Super Admin (Pemilik):</strong> Akses penuh keuangan, vendor, peserta, pengeluaran, absensi &amp; laporan.</li>
              <li><strong className="text-slate-800">2. Admin (Input User):</strong> Akses penuh sama seperti Super Admin (keuangan, vendor, peserta, pengeluaran, absensi, pengaturan &amp; laporan).</li>
              <li><strong className="text-slate-800">3. Vendor:</strong> Otomatis terkunci hanya melihat data vendor miliknya sendiri.</li>
              <li><strong className="text-slate-800">4. Pegawai:</strong> Akses khusus absensi karyawan harian (batas maksimal jam 08:00 WIB).</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
