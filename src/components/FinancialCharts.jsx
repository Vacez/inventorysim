import React, { useMemo, useState } from 'react';
import { formatRupiah, getTodayISO, sumCostComponents } from '../utils/formatters';

const MONTH_OPTIONS = [
  ['01', 'Januari', 'Jan'],
  ['02', 'Februari', 'Feb'],
  ['03', 'Maret', 'Mar'],
  ['04', 'April', 'Apr'],
  ['05', 'Mei', 'Mei'],
  ['06', 'Juni', 'Jun'],
  ['07', 'Juli', 'Jul'],
  ['08', 'Agustus', 'Agu'],
  ['09', 'September', 'Sep'],
  ['10', 'Oktober', 'Okt'],
  ['11', 'November', 'Nov'],
  ['12', 'Desember', 'Des'],
];

const YEAR_OPTIONS = ['2024', '2025', '2026', '2027'];

function formatAxisTick(val) {
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) {
    const num = val / 1_000_000_000;
    return `${Number.isInteger(num) ? num : num.toFixed(1).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    const num = val / 1_000_000;
    return `${Number.isInteger(num) ? num : num.toFixed(1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${Math.round(val / 1_000)} rb`;
  }
  return String(val);
}

function getNiceAxis(rawMax) {
  if (rawMax <= 0) return { max: 10_000_000, step: 2_000_000, ticks: [0, 2_000_000, 4_000_000, 6_000_000, 8_000_000, 10_000_000] };
  const targetSteps = 5;
  const roughStep = rawMax / targetSteps;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const max = Math.ceil(rawMax / step) * step;
  const ticks = [];
  for (let v = 0; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v));
  }
  return { max: ticks[ticks.length - 1], step, ticks };
}

function topRoundedRectPath(x, y, w, h, r) {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

function getWeekRange(yearStr, monthStr, weekNum) {
  const y = Number(yearStr);
  const m = Number(monthStr);
  const lastDay = new Date(y, m, 0).getDate();
  const startDay = (weekNum - 1) * 7 + 1;
  const endDay = weekNum === 4 ? lastDay : Math.min(lastDay, weekNum * 7);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    startDay,
    endDay,
    startISO: `${yearStr}-${monthStr}-${pad(startDay)}`,
    endISO: `${yearStr}-${monthStr}-${pad(endDay)}`,
  };
}

export default function FinancialCharts({
  isVendor,
  participants = [],
  payments = [],
  expenses = [],
}) {
  const today = getTodayISO();
  const [mode, setMode] = useState('6BULAN'); // 6BULAN | MINGGUAN | BULANAN
  const [selectedBulan, setSelectedBulan] = useState(today.slice(5, 7));
  const [selectedTahun, setSelectedTahun] = useState(today.slice(0, 4));
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const primaryLabel = isVendor ? 'Total Tagihan' : 'Pemasukan Bersih';
  const secondaryLabel = isVendor ? 'Sudah Disetor' : 'Pengeluaran';
  const primaryColor = '#1d4ed8';
  const secondaryColor = '#f59e0b';

  const selectedMonthInfo =
    MONTH_OPTIONS.find(([val]) => val === selectedBulan) || MONTH_OPTIONS[0];

  const series = useMemo(() => {
    const computePair = (pList, payList, eList) => {
      if (isVendor) {
        return {
          primary: pList.reduce((s, p) => s + (Number(p.tarif) || 0), 0),
          secondary: payList.reduce((s, p) => s + (Number(p.nominal) || 0), 0),
        };
      }
      return {
        primary: pList.reduce(
          (s, p) => s + ((Number(p.tarif) || 0) - sumCostComponents(p.costs)),
          0
        ),
        secondary: eList.reduce((s, e) => s + (Number(e.nominal) || 0), 0),
      };
    };

    if (mode === 'MINGGUAN') {
      return [1, 2, 3, 4].map((w) => {
        const wr = getWeekRange(selectedTahun, selectedBulan, w);
        const pList = participants.filter(
          (p) => p.tanggalDaftar >= wr.startISO && p.tanggalDaftar <= wr.endISO
        );
        const payList = payments.filter(
          (p) => p.tanggal >= wr.startISO && p.tanggal <= wr.endISO
        );
        const eList = expenses.filter(
          (e) => e.tanggal >= wr.startISO && e.tanggal <= wr.endISO
        );
        const vals = computePair(pList, payList, eList);
        return {
          key: `W${w}`,
          label: `Minggu ${w}`,
          subLabel: `Tgl ${wr.startDay}–${wr.endDay} ${selectedMonthInfo[2]} ${selectedTahun}`,
          ...vals,
        };
      });
    }

    if (mode === 'BULANAN') {
      return MONTH_OPTIONS.map(([mm, fullName, shortName]) => {
        const prefix = `${selectedTahun}-${mm}`;
        const pList = participants.filter((p) => p.tanggalDaftar?.startsWith(prefix));
        const payList = payments.filter((p) => p.tanggal?.startsWith(prefix));
        const eList = expenses.filter((e) => e.tanggal?.startsWith(prefix));
        const vals = computePair(pList, payList, eList);
        return {
          key: prefix,
          label: shortName,
          subLabel: `${fullName} ${selectedTahun}`,
          ...vals,
        };
      });
    }

    // Default: 6 Bulan Terakhir (matching screenshot: e.g. Jul 26, Agu 26, Sep 26, Okt 26, Nov 26, Des 26)
    const nowY = Number(today.slice(0, 4));
    const nowM = Number(today.slice(5, 7));
    const months = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(nowY, nowM - 1 - offset, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const yy = String(y).slice(-2);
      const info = MONTH_OPTIONS[d.getMonth()];
      const prefix = `${y}-${m}`;
      const pList = participants.filter((p) => p.tanggalDaftar?.startsWith(prefix));
      const payList = payments.filter((p) => p.tanggal?.startsWith(prefix));
      const eList = expenses.filter((e) => e.tanggal?.startsWith(prefix));
      const vals = computePair(pList, payList, eList);
      months.push({
        key: prefix,
        label: `${info[2]} ${yy}`,
        subLabel: `${info[1]} ${y}`,
        ...vals,
      });
    }
    return months;
  }, [mode, selectedBulan, selectedTahun, selectedMonthInfo, today, participants, payments, expenses, isVendor]);

  const axis = useMemo(() => {
    const rawMax = Math.max(
      ...series.flatMap((d) => [Math.max(0, d.primary), Math.max(0, d.secondary)]),
      0
    );
    return getNiceAxis(rawMax * 1.08);
  }, [series]);

  const titleSuffix =
    mode === 'MINGGUAN'
      ? `(Minggu 1–4 · ${selectedMonthInfo[1]} ${selectedTahun})`
      : mode === 'BULANAN'
      ? `(Jan–Des ${selectedTahun})`
      : '(6 Bulan)';

  const svgW = 860;
  const svgH = 260;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 38;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const slotW = plotW / Math.max(series.length, 1);
  const barW = Math.min(mode === 'BULANAN' ? 22 : 42, slotW * 0.3);
  const barGap = Math.min(8, slotW * 0.06);

  const activeItem = hoveredIdx !== null ? series[hoveredIdx] : null;
  const tooltipLeftPct =
    hoveredIdx !== null
      ? Math.min(78, Math.max(12, ((padL + (hoveredIdx + 0.5) * slotW) / svgW) * 100))
      : 50;

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h3 className="text-base sm:text-lg font-bold text-slate-900">
          {primaryLabel} vs {secondaryLabel}{' '}
          <span className="font-semibold text-slate-700">{titleSuffix}</span>
        </h3>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih Periode Grafik"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-brand-600 focus:outline-none"
          >
            <option value="6BULAN">Bulanan (6 Bulan)</option>
            <option value="MINGGUAN">Mingguan (Minggu 1–4)</option>
            <option value="BULANAN">Bulanan (Jan–Des)</option>
          </select>

          {mode === 'MINGGUAN' && (
            <select
              aria-label="Pilih Bulan"
              value={selectedBulan}
              onChange={(e) => setSelectedBulan(e.target.value)}
              className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-bold text-brand-800 focus:border-brand-600 focus:outline-none"
            >
              {MONTH_OPTIONS.map(([val, fullName]) => (
                <option key={val} value={val}>
                  {fullName}
                </option>
              ))}
            </select>
          )}

          {(mode === 'MINGGUAN' || mode === 'BULANAN') && (
            <select
              aria-label="Pilih Tahun"
              value={selectedTahun}
              onChange={(e) => setSelectedTahun(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 focus:border-brand-600 focus:outline-none"
            >
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Chart Area */}
      <div className="w-full overflow-x-auto">
        <div className="relative min-w-[540px]">
          {/* Floating Hover Tooltip */}
          {activeItem && (
            <div
              className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-xl bg-white/95 backdrop-blur border border-slate-200 shadow-lg px-3.5 py-2.5 text-xs min-w-[200px]"
              style={{ left: `${tooltipLeftPct}%` }}
            >
              <div className="font-bold text-slate-900 mb-1.5">{activeItem.subLabel}</div>
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: primaryColor }}
                  />
                  {primaryLabel}
                </span>
                <strong className="tabular-nums text-slate-900">
                  {formatRupiah(activeItem.primary)}
                </strong>
              </div>
              <div className="flex items-center justify-between gap-4 mt-1">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: secondaryColor }}
                  />
                  {secondaryLabel}
                </span>
                <strong className="tabular-nums text-slate-900">
                  {formatRupiah(activeItem.secondary)}
                </strong>
              </div>
              {!isVendor && (
                <div className="flex items-center justify-between gap-4 mt-1.5 pt-1.5 border-t border-slate-100">
                  <span className="text-slate-500">Selisih Bersih</span>
                  <strong
                    className={`tabular-nums ${
                      activeItem.primary - activeItem.secondary >= 0
                        ? 'text-emerald-700'
                        : 'text-red-600'
                    }`}
                  >
                    {formatRupiah(activeItem.primary - activeItem.secondary)}
                  </strong>
                </div>
              )}
            </div>
          )}

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto select-none"
            role="img"
            aria-label={`${primaryLabel} vs ${secondaryLabel} ${titleSuffix}`}
          >
            {/* Horizontal grid lines & Y-axis ticks */}
            {axis.ticks.map((val) => {
              const ratio = axis.max > 0 ? val / axis.max : 0;
              const y = padT + plotH - ratio * plotH;
              return (
                <g key={val}>
                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={y}
                    y2={y}
                    stroke={val === 0 ? '#cbd5e1' : '#eef2f6'}
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 10}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="12"
                    fill="#64748b"
                    fontWeight="500"
                  >
                    {formatAxisTick(val)}
                  </text>
                </g>
              );
            })}

            {/* Subtle Y-axis line */}
            <line
              x1={padL}
              x2={padL}
              y1={padT}
              y2={padT + plotH}
              stroke="#e2e8f0"
              strokeWidth="1"
            />

            {/* Grouped Bars */}
            {series.map((item, idx) => {
              const slotX = padL + idx * slotW;
              const centerX = slotX + slotW / 2;
              const totalGroupW = barW * 2 + barGap;
              const x1 = centerX - totalGroupW / 2;
              const x2 = x1 + barW + barGap;

              const h1 = Math.max(
                item.primary > 0 ? 3 : 0,
                (Math.max(0, item.primary) / axis.max) * plotH
              );
              const h2 = Math.max(
                item.secondary > 0 ? 3 : 0,
                (Math.max(0, item.secondary) / axis.max) * plotH
              );
              const y1 = padT + plotH - h1;
              const y2 = padT + plotH - h2;
              const isHover = hoveredIdx === idx;

              return (
                <g
                  key={item.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  {/* Hover column highlight */}
                  <rect
                    x={slotX + 2}
                    y={padT}
                    width={slotW - 4}
                    height={plotH}
                    rx="6"
                    fill={isHover ? '#f8fafc' : 'transparent'}
                  />
                  {/* Primary bar (blue) */}
                  {h1 > 0 && (
                    <path
                      d={topRoundedRectPath(x1, y1, barW, h1, 6)}
                      fill={primaryColor}
                      opacity={hoveredIdx !== null && !isHover ? 0.5 : 1}
                      className="transition-opacity duration-150"
                    />
                  )}
                  {/* Secondary bar (orange) */}
                  {h2 > 0 && (
                    <path
                      d={topRoundedRectPath(x2, y2, barW, h2, 6)}
                      fill={secondaryColor}
                      opacity={hoveredIdx !== null && !isHover ? 0.5 : 1}
                      className="transition-opacity duration-150"
                    />
                  )}
                  {/* X-axis label */}
                  <text
                    x={centerX}
                    y={padT + plotH + 24}
                    textAnchor="middle"
                    fontSize={mode === 'BULANAN' ? '11.5' : '12.5'}
                    fontWeight={isHover ? '700' : '500'}
                    fill={isHover ? '#0f172a' : '#475569'}
                  >
                    {item.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Centered Legend */}
      <div className="mt-3 flex items-center justify-center gap-6 text-xs sm:text-sm text-slate-600">
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-[2px] inline-block"
            style={{ backgroundColor: primaryColor }}
          />
          <span>{primaryLabel}</span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-[2px] inline-block"
            style={{ backgroundColor: secondaryColor }}
          />
          <span>{secondaryLabel}</span>
        </div>
      </div>
    </section>
  );
}
