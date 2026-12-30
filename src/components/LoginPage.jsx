import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Info,
  Loader2,
  Check,
} from 'lucide-react';
import { DUMMY_USERS } from '../data/mockData';

const REMEMBER_KEY = 'g70_remembered_username';

const LOGIN_ANIMATIONS_CSS = `
@keyframes g70FloatSlow {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-9px); }
}
@keyframes g70FloatAlt {
  0%, 100% { transform: translate(8px, 176px) rotate(-4deg); }
  50% { transform: translate(8px, 169px) rotate(-2.5deg); }
}
@keyframes g70FloatBadge {
  0%, 100% { transform: translate(154px, 78px) rotate(5deg); }
  50% { transform: translate(154px, 70px) rotate(3deg); }
}
@keyframes g70CheckDraw {
  0% { stroke-dashoffset: 22; opacity: 0.2; }
  12%, 72% { stroke-dashoffset: 0; opacity: 1; }
  88%, 100% { stroke-dashoffset: 22; opacity: 0.2; }
}
@keyframes g70ProgressRun {
  0% { width: 0px; }
  55%, 80% { width: 92px; }
  100% { width: 0px; }
}
@keyframes g70StarWave {
  0%, 60%, 100% { transform: scale(1); opacity: 0.72; }
  25% { transform: scale(1.28); opacity: 1; }
}
@keyframes g70DotPulse {
  0%, 100% { opacity: 0.35; transform: scale(0.92); }
  50% { opacity: 0.9; transform: scale(1.12); }
}
@keyframes g70BgStripes {
  0% { background-position: 0 0, 0 0; }
  100% { background-position: 56px 56px, 0 0; }
}
@keyframes g70BtnSheen {
  0% { transform: translateX(-120%) skewX(-18deg); }
  100% { transform: translateX(220%) skewX(-18deg); }
}
@keyframes g70Shake {
  0%, 100% { transform: translateX(0); }
  20%, 60% { transform: translateX(-6px); }
  40%, 80% { transform: translateX(6px); }
}
@keyframes g70FadeUp {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes g70WaveDrift {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-6px); }
}

.g70-bg-animated {
  background-image:
    repeating-linear-gradient(-45deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 28px),
    linear-gradient(135deg, #1b44c9 0%, #2450dc 48%, #1534a3 100%);
  background-size: 56px 56px, 100% 100%;
  animation: g70BgStripes 14s linear infinite;
}
.g70-float-board {
  animation: g70FloatSlow 5.2s ease-in-out infinite;
}
.g70-float-sim {
  animation: g70FloatAlt 4.4s ease-in-out infinite;
}
.g70-float-badge {
  animation: g70FloatBadge 3.8s ease-in-out infinite;
}
.g70-check-1 {
  stroke-dasharray: 22;
  stroke-dashoffset: 22;
  animation: g70CheckDraw 4.2s ease-in-out infinite;
  animation-delay: 0s;
}
.g70-check-2 {
  stroke-dasharray: 22;
  stroke-dashoffset: 22;
  animation: g70CheckDraw 4.2s ease-in-out infinite;
  animation-delay: 0.45s;
}
.g70-check-3 {
  stroke-dasharray: 22;
  stroke-dashoffset: 22;
  animation: g70CheckDraw 4.2s ease-in-out infinite;
  animation-delay: 0.9s;
}
.g70-progress-bar {
  animation: g70ProgressRun 4.2s ease-in-out infinite;
}
.g70-star {
  transform-origin: 7px 7px;
  transform-box: fill-box;
  animation: g70StarWave 2.1s ease-in-out infinite;
}
.g70-dot {
  transform-box: fill-box;
  transform-origin: center;
  animation: g70DotPulse 3s ease-in-out infinite;
}
.g70-enter {
  animation: g70FadeUp 0.6s cubic-bezier(0.22, 1, 0.36, 1) both;
}
.g70-enter-delay {
  animation: g70FadeUp 0.65s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both;
}
.g70-shake {
  animation: g70Shake 0.4s ease-in-out;
}
.g70-wave-drift {
  animation: g70WaveDrift 6s ease-in-out infinite;
}
.g70-btn-sheen {
  position: relative;
  overflow: hidden;
}
.g70-btn-sheen::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 45%;
  background: linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent);
  transform: translateX(-120%) skewX(-18deg);
  pointer-events: none;
}
.g70-btn-sheen:hover::after,
.g70-btn-sheen.is-loading::after {
  animation: g70BtnSheen 1.1s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .g70-bg-animated,
  .g70-float-board,
  .g70-float-sim,
  .g70-float-badge,
  .g70-check-1,
  .g70-check-2,
  .g70-check-3,
  .g70-progress-bar,
  .g70-star,
  .g70-dot,
  .g70-enter,
  .g70-enter-delay,
  .g70-shake,
  .g70-wave-drift,
  .g70-btn-sheen::after {
    animation: none !important;
  }
  .g70-check-1,
  .g70-check-2,
  .g70-check-3 {
    stroke-dashoffset: 0 !important;
    opacity: 1 !important;
  }
  .g70-progress-bar {
    width: 84px !important;
  }
}
`;

function ChecklistIllustration() {
  return (
    <svg
      viewBox="0 0 280 270"
      className="w-full max-w-[270px] h-auto drop-shadow-[0_24px_38px_rgba(7,22,82,0.38)] select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="boardGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#eef4ff" />
        </linearGradient>
        <linearGradient id="frameGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6b8df6" />
          <stop offset="100%" stopColor="#355ce0" />
        </linearGradient>
        <linearGradient id="clipGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#102463" />
        </linearGradient>
        <linearGradient id="badgeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#f5f8ff" />
        </linearGradient>
      </defs>

      {/* Main floating group */}
      <g className="g70-float-board">
        {/* Soft back paper layer */}
        <g transform="rotate(-11 130 140)">
          <rect
            x="36"
            y="42"
            width="148"
            height="194"
            rx="16"
            fill="#2d56d8"
            opacity="0.45"
          />
        </g>

        {/* Main tilted clipboard */}
        <g transform="rotate(-6 125 142)">
          {/* Clipboard outer board */}
          <rect
            x="46"
            y="34"
            width="156"
            height="206"
            rx="18"
            fill="url(#frameGrad)"
          />
          {/* Inner paper */}
          <rect
            x="56"
            y="48"
            width="136"
            height="182"
            rx="12"
            fill="url(#boardGrad)"
          />
          {/* Top metal clip */}
          <rect
            x="94"
            y="22"
            width="60"
            height="24"
            rx="8"
            fill="url(#clipGrad)"
          />
          <circle cx="124" cy="30" r="3.5" fill="#93b4ff" />

          {/* Row 1 - animated check */}
          <rect x="70" y="72" width="24" height="24" rx="6" fill="#2563eb" />
          <path
            className="g70-check-1"
            d="M76.5 84.5l4 4 7.5-8.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="104" y="76" width="72" height="6" rx="3" fill="#cbd5e1" />
          <rect x="104" y="87" width="48" height="5" rx="2.5" fill="#e2e8f0" />

          {/* Row 2 - animated check */}
          <rect x="70" y="114" width="24" height="24" rx="6" fill="#2563eb" />
          <path
            className="g70-check-2"
            d="M76.5 126.5l4 4 7.5-8.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="104" y="118" width="66" height="6" rx="3" fill="#cbd5e1" />
          <rect x="104" y="129" width="54" height="5" rx="2.5" fill="#e2e8f0" />

          {/* Row 3 - animated check */}
          <rect x="70" y="156" width="24" height="24" rx="6" fill="#1d4ed8" />
          <path
            className="g70-check-3"
            d="M76.5 168.5l4 4 7.5-8.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="104" y="160" width="70" height="6" rx="3" fill="#cbd5e1" />
          <rect x="104" y="171" width="40" height="5" rx="2.5" fill="#e2e8f0" />

          {/* Animated progress bar */}
          <rect x="70" y="198" width="106" height="8" rx="4" fill="#e2e8f0" />
          <rect
            className="g70-progress-bar"
            x="70"
            y="198"
            width="84"
            height="8"
            rx="4"
            fill="#3b82f6"
          />
        </g>
      </g>

      {/* Floating SIM card mini element bottom-left */}
      <g className="g70-float-sim">
        <rect
          x="0"
          y="0"
          width="86"
          height="54"
          rx="10"
          fill="#ffffff"
          stroke="#dbeafe"
          strokeWidth="1.5"
        />
        <rect x="0" y="0" width="86" height="14" rx="10" fill="#1e40af" />
        <rect x="0" y="8" width="86" height="6" fill="#1e40af" />
        <rect x="9" y="21" width="22" height="24" rx="4" fill="#dbeafe" />
        <circle cx="20" cy="29.5" r="4.5" fill="#60a5fa" />
        <path d="M12.5 42c1.2-4 13.8-4 15 0" fill="#60a5fa" />
        <rect x="38" y="23" width="38" height="4.5" rx="2" fill="#94a3b8" />
        <rect x="38" y="31" width="28" height="4" rx="2" fill="#cbd5e1" />
        <rect x="38" y="39" width="20" height="4" rx="2" fill="#22c55e" />
      </g>

      {/* Floating verification pill with sequential animated stars */}
      <g className="g70-float-badge">
        <rect
          x="0"
          y="0"
          width="112"
          height="36"
          rx="18"
          fill="url(#badgeGrad)"
        />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(${14 + i * 18}, 11)`}>
            <path
              className="g70-star"
              style={{ animationDelay: `${i * 0.22}s` }}
              d="M7 0l2.1 4.3 4.7.7-3.4 3.3.8 4.7L7 10.7 2.8 13l.8-4.7L.2 5l4.7-.7L7 0z"
              fill="#f59e0b"
            />
          </g>
        ))}
      </g>

      {/* Subtle pulsing decorative accents */}
      <circle
        className="g70-dot"
        style={{ animationDelay: '0s' }}
        cx="236"
        cy="170"
        r="8"
        fill="#60a5fa"
      />
      <circle
        className="g70-dot"
        style={{ animationDelay: '0.8s' }}
        cx="250"
        cy="154"
        r="4"
        fill="#ffffff"
      />
      <circle
        className="g70-dot"
        style={{ animationDelay: '1.5s' }}
        cx="38"
        cy="70"
        r="5"
        fill="#93c5fd"
      />
      <circle
        className="g70-dot"
        style={{ animationDelay: '2.2s' }}
        cx="222"
        cy="44"
        r="4"
        fill="#ffffff"
      />
    </svg>
  );
}

export default function LoginPage({ users = DUMMY_USERS, systemSettings, onLogin }) {
  const [username, setUsername] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_KEY));
    } catch {
      return false;
    }
  });
  const [error, setError] = useState('');
  const [errorKey, setErrorKey] = useState(0);
  const [showForgotNote, setShowForgotNote] = useState(false);
  const [loginStage, setLoginStage] = useState('idle'); // idle | loading | success

  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const companyName = (systemSettings?.namaPerusahaan || 'Gudang 70').toUpperCase();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (loginStage !== 'idle') return;

    const trimmedUser = username.trim();
    const matched = users.find(
      (u) => u.username.toLowerCase() === trimmedUser.toLowerCase() && u.password === password
    );

    if (!matched) {
      setError('Username atau password tidak sesuai. Silakan periksa kembali.');
      setErrorKey((k) => k + 1);
      return;
    }

    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_KEY, trimmedUser);
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }

    setError('');
    setLoginStage('loading');

    const t1 = window.setTimeout(() => {
      setLoginStage('success');
      const t2 = window.setTimeout(() => {
        onLogin(matched);
      }, 420);
      timersRef.current.push(t2);
    }, 680);
    timersRef.current.push(t1);
  };

  const isBusy = loginStage !== 'idle';

  return (
    <div className="min-h-screen w-full bg-white flex flex-col lg:flex-row overflow-x-hidden">
      <style>{LOGIN_ANIMATIONS_CSS}</style>

      {/* Left Hero Panel */}
      <div className="relative lg:w-[59%] text-white flex flex-col justify-between px-6 py-7 sm:px-10 sm:py-9 lg:px-12 lg:py-10 shrink-0 g70-bg-animated overflow-hidden">
        {/* Top Brand Row */}
        <header className="relative z-10 flex items-center justify-between gap-4 lg:pr-12">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white text-[#1d4ed8] flex items-center justify-center font-extrabold text-sm shadow-md">
              G70
            </div>
            <span className="text-sm font-bold tracking-[0.12em] text-white">
              {companyName}
            </span>
          </div>
          <span className="text-[11px] font-semibold tracking-[0.2em] text-white/65 hidden sm:inline">
            DOKUMEN KENDARAAN
          </span>
        </header>

        {/* Center Hero Content */}
        <div className="relative z-10 my-10 lg:my-auto lg:pr-14 flex flex-col xl:flex-row xl:items-center justify-between gap-8">
          <div className="max-w-md space-y-5 g70-enter">
            <div className="text-[11px] font-semibold tracking-[0.24em] text-white/75 uppercase">
              Portal Manajemen · 2026
            </div>

            <div className="space-y-0.5">
              <h1 className="text-4xl sm:text-5xl xl:text-[56px] font-extrabold tracking-tight text-white leading-[1.06]">
                Halo,
              </h1>
              <p
                className="text-4xl sm:text-5xl xl:text-[50px] italic font-semibold text-[#e6eeff] leading-[1.12]"
                style={{ fontFamily: "Georgia, Cambria, 'Times New Roman', serif" }}
              >
                selamat datang.
              </p>
            </div>

            <p className="text-sm sm:text-[15px] text-white/80 leading-relaxed max-w-sm">
              Kelola layanan SIM, proses kolektif, harian &amp; pembayaran vendor dalam satu
              sistem terintegrasi.
            </p>
          </div>

          {/* Animated Vector Illustration */}
          <div className="hidden md:flex justify-center xl:justify-end shrink-0 g70-enter-delay">
            <ChecklistIllustration />
          </div>
        </div>

        {/* Bottom Stats Strip */}
        <footer className="relative z-10 pt-5 border-t border-white/15 flex flex-wrap items-end gap-x-10 gap-y-4 lg:pr-12">
          <div>
            <div className="text-2xl font-extrabold tracking-tight text-white leading-none">
              100%
            </div>
            <div className="text-[10px] font-semibold tracking-[0.18em] text-white/60 uppercase mt-1.5">
              Digital
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold tracking-tight text-white leading-none">
              24/7
            </div>
            <div className="text-[10px] font-semibold tracking-[0.18em] text-white/60 uppercase mt-1.5">
              Akses
            </div>
          </div>
          <div>
            <div className="text-2xl font-extrabold tracking-tight text-white leading-none">
              Aman
            </div>
            <div className="text-[10px] font-semibold tracking-[0.18em] text-white/60 uppercase mt-1.5">
              Data
            </div>
          </div>
        </footer>

        {/* Vertical Wavy Scallop Divider (Desktop) */}
        <svg
          className="hidden lg:block absolute -top-2 -right-px h-[calc(100%+16px)] w-14 text-white pointer-events-none g70-wave-drift"
          viewBox="0 0 60 800"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M34,0 C12,25 56,50 34,75 C12,100 56,125 34,150 C12,175 56,200 34,225 C12,250 56,275 34,300 C12,325 56,350 34,375 C12,400 56,425 34,450 C12,475 56,500 34,525 C12,550 56,575 34,600 C12,625 56,650 34,675 C12,700 56,725 34,750 C12,775 56,790 34,800 L60,800 L60,0 Z"
          />
        </svg>

        {/* Horizontal Wave Divider (Mobile / Tablet) */}
        <svg
          className="lg:hidden absolute -bottom-px left-0 w-full h-7 text-white pointer-events-none"
          viewBox="0 0 800 40"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M0,22 C50,4 100,40 150,22 C200,4 250,40 300,22 C350,4 400,40 450,22 C500,4 550,40 600,22 C650,4 700,40 750,22 C775,13 790,18 800,22 L800,40 L0,40 Z"
          />
        </svg>
      </div>

      {/* Right White Login Panel */}
      <div className="flex-1 bg-white flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-14">
        <div className="w-full max-w-[390px] mx-auto g70-enter">
          <div className="mb-7">
            <span className="text-[11px] font-extrabold tracking-[0.22em] text-[#1d4ed8] uppercase">
              Login
            </span>
            <h2 className="text-2xl sm:text-[30px] font-extrabold tracking-tight text-slate-900 mt-1.5 leading-tight">
              Masuk ke akun Anda
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              Gunakan akun Anda untuk melanjutkan.
            </p>
          </div>

          {error && (
            <div
              key={errorKey}
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs sm:text-sm text-red-700 flex items-start gap-2.5 g70-shake"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username */}
            <div>
              <label
                htmlFor="login-username"
                className="block text-[11px] font-bold tracking-[0.12em] text-slate-500 uppercase mb-2"
              >
                Username
              </label>
              <div className="relative group">
                <User className="w-4 h-4 text-slate-400 group-focus-within:text-[#1d4ed8] absolute left-4 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  autoComplete="username"
                  disabled={isBusy}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Masukkan username"
                  className="w-full rounded-2xl border border-slate-200 bg-[#f6f8fc] pl-11 pr-4 py-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:border-[#1d4ed8] focus:ring-4 focus:ring-blue-100 focus:outline-none disabled:opacity-65"
                  required
                />
              </div>
            </div>

            {/* Password with Show / Hide Toggle */}
            <div>
              <label
                htmlFor="login-password"
                className="block text-[11px] font-bold tracking-[0.12em] text-slate-500 uppercase mb-2"
              >
                Password
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-[#1d4ed8] absolute left-4 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  disabled={isBusy}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Masukkan password"
                  className="w-full rounded-2xl border border-slate-200 bg-[#f6f8fc] pl-11 pr-12 py-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:bg-white focus:border-[#1d4ed8] focus:ring-4 focus:ring-blue-100 focus:outline-none disabled:opacity-65"
                  required
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-[#1d4ed8] hover:bg-blue-50/70 transition-colors disabled:opacity-50"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Utility Row */}
            <div className="flex items-center justify-between gap-3 pt-0.5 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={isBusy}
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#1d4ed8] focus:ring-[#1d4ed8]/30 cursor-pointer"
                />
                <span>Ingat saya</span>
              </label>

              <button
                type="button"
                onClick={() => setShowForgotNote((v) => !v)}
                className="text-slate-400 hover:text-[#1d4ed8] transition-colors font-medium"
              >
                Lupa sandi? Hubungi admin
              </button>
            </div>

            {showForgotNote && (
              <div className="rounded-xl bg-blue-50/70 border border-blue-200 px-3.5 py-2.5 text-xs text-slate-700 flex items-start gap-2 g70-enter">
                <Info className="w-4 h-4 text-[#1d4ed8] mt-0.5 shrink-0" />
                <span>
                  Silakan hubungi administrator perusahaan untuk melakukan reset password akun Anda.
                </span>
              </div>
            )}

            {/* Submit Button with Loading & Success Animation */}
            <button
              type="submit"
              disabled={isBusy}
              className={`g70-btn-sheen ${
                loginStage === 'loading' ? 'is-loading' : ''
              } w-full h-12 rounded-2xl text-white font-bold text-sm tracking-[0.06em] uppercase flex items-center justify-center gap-2 transition-all duration-300 cursor-pointer disabled:cursor-wait ${
                loginStage === 'success'
                  ? 'shadow-[0_12px_24px_-8px_rgba(16,185,129,0.55)] scale-[0.99]'
                  : 'shadow-[0_12px_24px_-8px_rgba(29,78,216,0.55)] hover:shadow-[0_16px_28px_-8px_rgba(29,78,216,0.65)] hover:-translate-y-0.5 active:translate-y-0'
              }`}
              style={{
                backgroundImage:
                  loginStage === 'success'
                    ? 'linear-gradient(90deg, #059669 0%, #10b981 100%)'
                    : 'linear-gradient(90deg, #1d4ed8 0%, #254edb 55%, #1e40af 100%)',
              }}
            >
              {loginStage === 'loading' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memverifikasi...</span>
                </>
              ) : loginStage === 'success' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Berhasil Masuk</span>
                </>
              ) : (
                <>
                  <span>Masuk</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>
          </form>

          <p className="text-center text-xs text-slate-400 mt-8">
            © 2026 Sistem Database Kolektif SIM
          </p>
        </div>
      </div>
    </div>
  );
}
