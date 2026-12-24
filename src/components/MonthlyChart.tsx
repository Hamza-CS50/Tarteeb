import { useMemo, useState } from 'react';
import type { PayoutRecord } from '../types';
import { formatPkr, roundPkr } from '../utils/finance';

interface MonthlyChartProps {
  payouts: PayoutRecord[];
  darkSurface?: boolean;
  onSelectPayout?: (payoutId: string) => void;
}

interface MonthDatum {
  key: string;
  label: string;
  grossPkr: number;
  taxPkr: number;
  familyPkr: number;
  personalPkr: number;
  holdPkr: number;
  latestPayoutId: string;
  count: number;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function MonthlyChart({ payouts, darkSurface = true, onSelectPayout }: MonthlyChartProps) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const months = useMemo<MonthDatum[]>(() => {
    const map = new Map<string, MonthDatum>();
    const sorted = [...payouts].sort((a, b) => a.date.localeCompare(b.date));

    for (const p of sorted) {
      const ym = p.date.slice(0, 7);
      const monthIdx = Math.max(0, Math.min(11, Number(p.date.slice(5, 7)) - 1));
      const grossPkr = roundPkr(p.grossForeign * p.fxRateToPkr);
      const taxPkr = roundPkr((grossPkr * p.splitSnapshot.taxReservePct) / 100);
      const familyPkr = roundPkr((grossPkr * p.splitSnapshot.familySupportPct) / 100);
      const holdPkr = roundPkr((grossPkr * p.splitSnapshot.usdHoldPct) / 100);
      const personalPkr = grossPkr - taxPkr - familyPkr - holdPkr;

      const existing = map.get(ym);
      if (existing) {
        existing.grossPkr += grossPkr;
        existing.taxPkr += taxPkr;
        existing.familyPkr += familyPkr;
        existing.personalPkr += personalPkr;
        existing.holdPkr += holdPkr;
        existing.count += 1;
        existing.latestPayoutId = p.id;
      } else {
        map.set(ym, {
          key: ym,
          label: MONTH_NAMES[monthIdx],
          grossPkr,
          taxPkr,
          familyPkr,
          personalPkr,
          holdPkr,
          latestPayoutId: p.id,
          count: 1,
        });
      }
    }

    return Array.from(map.values()).slice(-6);
  }, [payouts]);

  if (months.length === 0) return null;

  const maxGross = Math.max(...months.map((m) => m.grossPkr), 1);
  const active = hoveredKey ? months.find((m) => m.key === hoveredKey) : months[months.length - 1];

  return (
    <div className="w-full">
      {/* Compact active bar readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-[11.5px]">
        <div className={darkSurface ? 'text-[#9cb9b0]' : 'text-ink-muted'}>
          {active ? (
            <>
              <span className={`font-semibold ${darkSurface ? 'text-white' : 'text-ink'}`}>
                {active.label} {active.key.slice(0, 4)}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono tabular">{formatPkr(active.grossPkr)}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{active.count} {active.count === 1 ? 'payout' : 'payouts'}</span>
            </>
          ) : (
            'Monthly inflows'
          )}
        </div>
        {active && (
          <div className="flex items-center gap-3 font-mono tabular text-[11px]">
            <span className={darkSurface ? 'text-[#7dd3fc]' : 'text-esfca'}>
              Hold {formatPkr(active.holdPkr)}
            </span>
            <span className={darkSurface ? 'text-[#6ee7b7]' : 'text-pine'}>
              Family {formatPkr(active.familyPkr)}
            </span>
          </div>
        )}
      </div>

      {/* Stacked rounded bar columns */}
      <div className="flex items-end gap-2.5 sm:gap-3.5 h-28 pt-2">
        {months.map((m) => {
          const totalHeightPct = Math.max(14, (m.grossPkr / maxGross) * 100);
          const holdShare = (m.holdPkr / m.grossPkr) * 100;
          const personalShare = (m.personalPkr / m.grossPkr) * 100;
          const familyShare = (m.familyPkr / m.grossPkr) * 100;
          const taxShare = Math.max(2, 100 - holdShare - personalShare - familyShare);
          const isHovered = hoveredKey === m.key;

          return (
            <button
              key={m.key}
              type="button"
              onMouseEnter={() => setHoveredKey(m.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onFocus={() => setHoveredKey(m.key)}
              onClick={() => onSelectPayout?.(m.latestPayoutId)}
              aria-label={`${m.label}: ${formatPkr(m.grossPkr)} across ${m.count} payouts`}
              className="group flex-1 h-full flex flex-col justify-end items-center gap-1.5 cursor-pointer focus-visible:outline-offset-4"
            >
              <div
                className={`w-full max-w-[44px] flex flex-col-reverse overflow-hidden rounded-[5px] transition-transform duration-150 ${
                  isHovered ? 'scale-y-[1.04]' : 'opacity-90 group-hover:opacity-100'
                }`}
                style={{ height: `${totalHeightPct}%`, transformOrigin: 'bottom' }}
              >
                <div
                  style={{ height: `${familyShare}%` }}
                  className={darkSurface ? 'bg-[#10b981]' : 'bg-[#0b5d44]'}
                />
                <div
                  style={{ height: `${personalShare}%` }}
                  className={darkSurface ? 'bg-[#46635b]' : 'bg-[#33413d]'}
                />
                <div
                  style={{ height: `${holdShare}%` }}
                  className={darkSurface ? 'bg-[#38bdf8]' : 'bg-[#164e73]'}
                />
                <div
                  style={{ height: `${taxShare}%` }}
                  className={darkSurface ? 'bg-[#f59e0b]' : 'bg-[#c26d10]'}
                />
              </div>
              <span
                className={`text-[11px] font-mono transition-colors ${
                  isHovered
                    ? darkSurface
                      ? 'text-white font-semibold'
                      : 'text-ink font-semibold'
                    : darkSurface
                      ? 'text-[#8fb0a6]'
                      : 'text-ink-muted'
                }`}
              >
                {m.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
