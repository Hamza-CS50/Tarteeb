import { useMemo, useState } from 'react';
import type { FxRates, PayoutRecord, SplitRules } from '../types';
import {
  calculateFxSensitivity,
  formatPkr,
  formatUsdShort,
  roundPkr,
  SBP_ESFCA_RETENTION_LIMIT_PCT,
} from '../utils/finance';

interface FxStrategyViewProps {
  payouts: PayoutRecord[];
  fxRates: FxRates;
  rules: SplitRules;
  selectedFiscalYear: string;
}

export function FxStrategyView({
  payouts,
  fxRates,
  rules,
  selectedFiscalYear,
}: FxStrategyViewProps) {
  const fyPayouts = useMemo(
    () => payouts.filter((p) => p.fiscalYear === selectedFiscalYear),
    [payouts, selectedFiscalYear]
  );

  const accumulatedHeldUsd = useMemo(() => {
    return fyPayouts.reduce((sum, p) => {
      const heldPkr = (p.grossForeign * p.fxRateToPkr * p.splitSnapshot.usdHoldPct) / 100;
      return sum + heldPkr / fxRates.usdToPkr;
    }, 0);
  }, [fyPayouts, fxRates.usdToPkr]);

  const [holdPctSim, setHoldPctSim] = useState<number>(rules.usdHoldPct);
  const [annualProjectionUsd, setAnnualProjectionUsd] = useState<number>(60000);
  const [hoveredDelta, setHoveredDelta] = useState<number | null>(null);

  const projectedHeldUsd = (annualProjectionUsd * holdPctSim) / 100;
  const projectedConvertedUsd = annualProjectionUsd - projectedHeldUsd;

  const shocks = useMemo(
    () => calculateFxSensitivity(projectedHeldUsd, fxRates.usdToPkr, [-10, -5, 0, 5, 10, 20]),
    [projectedHeldUsd, fxRates.usdToPkr]
  );

  // Build crisp SVG line chart geometry
  const chartWidth = 640;
  const chartHeight = 224;
  const padX = 48;
  const padRight = 108;
  const padY = 34;
  const innerW = chartWidth - padX - padRight;
  const innerH = chartHeight - padY * 2;

  const minVal = Math.min(...shocks.map((s) => s.heldValuePkr));
  const maxVal = Math.max(...shocks.map((s) => s.heldValuePkr));
  const span = Math.max(1, maxVal - minVal);

  const points = shocks.map((s, idx) => {
    const x = padX + (idx / Math.max(1, shocks.length - 1)) * innerW;
    const y = padY + innerH - ((s.heldValuePkr - minVal) / span) * innerH;
    return { ...s, x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padY + innerH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

  const exceedsRetentionCap = holdPctSim > SBP_ESFCA_RETENTION_LIMIT_PCT;

  const baseHeldValue = roundPkr(projectedHeldUsd * fxRates.usdToPkr);
  const baseLineY = padY + innerH - ((baseHeldValue - minVal) / span) * innerH;
  const basePoint = points.find((pt) => pt.deltaPkrPerUsd === 0);

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Current ESFCA Position (Elevated Dark Banner) */}
      <section className="treasury-surface rounded-xl text-white relative overflow-hidden">
        <div className="obsidian-grid pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/12">
          <div className="p-6">
            <div className="text-[12px] text-[#9ec4b8]">Cumulative FY USD held</div>
            <div className="mt-1 font-mono tabular text-[26px] font-semibold text-white">
              {formatUsdShort(accumulatedHeldUsd)}
            </div>
            <div className="mt-1 text-[12px] font-mono tabular text-[#b4d1c7]">
              {formatPkr(roundPkr(accumulatedHeldUsd * fxRates.usdToPkr))} at reference rate
            </div>
          </div>

          <div className="p-6">
            <div className="text-[12px] text-[#9ec4b8]">Reference FX rates (sample)</div>
            <div className="mt-1 flex items-baseline gap-4 font-mono tabular text-[21px] font-semibold text-white">
              <span>USD {fxRates.usdToPkr.toFixed(2)}</span>
              <span className="text-[#9ec4b8] font-normal text-[14.5px]">
                EUR {fxRates.eurToPkr.toFixed(2)}
              </span>
            </div>
            <div className="mt-1 text-[12px] text-[#9ec4b8]">{fxRates.updatedLabel}</div>
          </div>

          <div className="p-6">
            <div className="text-[12px] text-[#9ec4b8]">SBP ESFCA retention cap</div>
            <div
              className={`mt-1 font-mono tabular text-[26px] font-semibold ${
                rules.usdHoldPct > SBP_ESFCA_RETENTION_LIMIT_PCT
                  ? 'text-[#fcd34d]'
                  : 'text-[#6ee7b7]'
              }`}
            >
              {rules.usdHoldPct.toFixed(0)}% / {SBP_ESFCA_RETENTION_LIMIT_PCT}%
            </div>
            <div className="mt-1 text-[12px] text-[#9ec4b8]">
              Active rule share kept in foreign currency
            </div>
          </div>
        </div>
      </section>

      {/* Scenario Builder + SVG Sensitivity Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-5 card-elevated rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">
              Convert now vs hold USD scenario
            </h2>
            <p className="mt-0.5 text-[12.5px] text-ink-muted">
              Stress-test how PKR exchange-rate movement affects your retained ESFCA balance.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between text-[13px] mb-1.5">
              <label htmlFor="fx-annual-usd" className="font-medium text-ink-secondary">
                Annual export income (USD)
              </label>
              <span className="font-mono tabular font-semibold text-ink">
                {formatUsdShort(annualProjectionUsd)}
              </span>
            </div>
            <input
              id="fx-annual-usd"
              type="range"
              className="ledger-slider"
              min="12000"
              max="180000"
              step="6000"
              value={annualProjectionUsd}
              onChange={(e) => setAnnualProjectionUsd(Number(e.target.value))}
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[13px] mb-1.5">
              <label htmlFor="fx-hold-pct" className="font-medium text-ink-secondary">
                Portion held in USD (%)
              </label>
              <span
                className={`font-mono tabular font-semibold ${
                  exceedsRetentionCap ? 'text-amber-ink' : 'text-esfca'
                }`}
              >
                {holdPctSim}%
              </span>
            </div>
            <input
              id="fx-hold-pct"
              type="range"
              className="ledger-slider"
              min="0"
              max="70"
              step="1"
              value={holdPctSim}
              onChange={(e) => setHoldPctSim(Number(e.target.value))}
            />
            {exceedsRetentionCap && (
              <p className="mt-2 rounded-md border border-amber-ink/25 bg-amber-soft/70 px-3 py-2 text-[12px] text-amber-ink">
                Above {SBP_ESFCA_RETENTION_LIMIT_PCT}% may require bank-level approval or alternate legal export treasury rules.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-line divide-y divide-line text-[13px]">
            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink-secondary">Converted to PKR immediately</span>
              <span className="font-mono tabular text-ink">
                {formatUsdShort(projectedConvertedUsd)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink-secondary">Held inside ESFCA (USD)</span>
              <span className="font-mono tabular font-medium text-esfca">
                {formatUsdShort(projectedHeldUsd)}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink-secondary">Gain if USD rises +PKR 10</span>
              <span className="font-mono tabular font-semibold text-pine">
                +{formatPkr(roundPkr(projectedHeldUsd * 10))}
              </span>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <span className="text-ink-secondary">Drawdown if USD drops -PKR 10</span>
              <span className="font-mono tabular font-medium text-danger">
                -{formatPkr(roundPkr(projectedHeldUsd * 10))}
              </span>
            </div>
          </div>
        </section>

        <section className="xl:col-span-7 card-elevated rounded-xl p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[15.5px] font-semibold tracking-tight text-ink">
                Held reserve PKR valuation curve
              </h2>
              <p className="mt-0.5 text-[12.5px] text-ink-muted">
                Mark-to-market PKR value of {formatUsdShort(projectedHeldUsd)} compared with converting today at {fxRates.usdToPkr.toFixed(2)}.
              </p>
            </div>
            <span className="text-[12px] text-ink-muted">
              Hover a row or point to compare
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full min-w-[460px] h-auto"
              role="img"
              aria-label="Line chart of held USD reserve value in PKR across exchange rate shocks from minus 10 to plus 20 PKR per USD"
            >
              <defs>
                <linearGradient id="esfcaAreaFade" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#164e73" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#164e73" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal subtle guide lines */}
              {[0, 0.5, 1].map((t) => {
                const y = padY + innerH - t * innerH;
                return (
                  <line
                    key={t}
                    x1={padX}
                    x2={chartWidth - padRight}
                    y1={y}
                    y2={y}
                    stroke="#e1e5e3"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Dashed convert-now baseline with direct end label */}
              <line
                x1={padX}
                x2={chartWidth - padRight}
                y1={baseLineY}
                y2={baseLineY}
                stroke="#0b5d44"
                strokeWidth="1.25"
                strokeDasharray="4 4"
                strokeOpacity="0.65"
              />
              <text
                x={chartWidth - padRight + 8}
                y={baseLineY + 3.5}
                fontSize="10.5"
                fontWeight="500"
                fill="#0b5d44"
                fontFamily="IBM Plex Mono, monospace"
              >
                Ref {(baseHeldValue / 1_000_000).toFixed(2)}M
              </text>

              {/* Emphasised series with fading vertical gradient */}
              <path d={areaPath} fill="url(#esfcaAreaFade)" />
              <path d={linePath} fill="none" stroke="#164e73" strokeWidth="2.5" strokeLinejoin="round" />

              {/* Direct end label for the curve */}
              {points[points.length - 1] && (
                <text
                  x={chartWidth - padRight + 8}
                  y={points[points.length - 1].y + 3.5}
                  fontSize="10.5"
                  fontWeight="600"
                  fill="#164e73"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  +20 {(points[points.length - 1].heldValuePkr / 1_000_000).toFixed(2)}M
                </text>
              )}

              {/* Subtle annotation leader on Current ref */}
              {basePoint && (
                <g aria-hidden="true">
                  <line
                    x1={basePoint.x}
                    y1={basePoint.y + 6}
                    x2={basePoint.x}
                    y2={padY + innerH}
                    stroke="#0b5d44"
                    strokeWidth="1"
                    strokeOpacity="0.28"
                    strokeDasharray="2 3"
                  />
                </g>
              )}

              {points.map((pt, idx) => {
                const isActive = hoveredDelta === pt.deltaPkrPerUsd;
                const isBase = pt.deltaPkrPerUsd === 0;
                const isLast = idx === points.length - 1;
                return (
                  <g
                    key={pt.deltaPkrPerUsd}
                    onMouseEnter={() => setHoveredDelta(pt.deltaPkrPerUsd)}
                    onMouseLeave={() => setHoveredDelta(null)}
                    className="cursor-pointer"
                  >
                    <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                    {isActive && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="8"
                        fill={isBase ? '#0b5d44' : '#164e73'}
                        fillOpacity="0.16"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5.5 : isBase ? 5 : 3.5}
                      fill={isBase ? '#0b5d44' : '#164e73'}
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pt.x}
                      y={chartHeight - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={isActive || isBase ? '600' : '400'}
                      fill={isActive || isBase ? '#0f1614' : '#62706b'}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {pt.rate.toFixed(1)}
                    </text>
                    {!isLast && (
                      <text
                        x={pt.x}
                        y={pt.y - 12}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight={isActive || isBase ? '600' : '500'}
                        fill={isBase ? '#0b5d44' : '#0f1614'}
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {(pt.heldValuePkr / 1_000_000).toFixed(2)}M
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Exact Shock Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[12px] font-medium text-ink-muted">
                  <th className="py-2 pr-3 font-medium">FX shock</th>
                  <th className="py-2 px-3 font-medium text-right">USD/PKR rate</th>
                  <th className="py-2 px-3 font-medium text-right">Held reserve value</th>
                  <th className="py-2 pl-3 font-medium text-right">vs base rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line font-mono tabular">
                {shocks.map((row) => {
                  const isActive = hoveredDelta === row.deltaPkrPerUsd;
                  return (
                    <tr
                      key={row.deltaPkrPerUsd}
                      onMouseEnter={() => setHoveredDelta(row.deltaPkrPerUsd)}
                      onMouseLeave={() => setHoveredDelta(null)}
                      className={`transition-colors ${
                        isActive
                          ? 'bg-esfca-soft/65 font-medium'
                          : row.deltaPkrPerUsd === 0
                            ? 'bg-pine-soft/45 font-medium'
                            : 'hover:bg-surface-subtle/60'
                      }`}
                    >
                      <td className="py-2 pr-3 text-ink-secondary">
                        {row.deltaPkrPerUsd === 0
                          ? 'Current ref'
                          : `${row.deltaPkrPerUsd > 0 ? '+' : ''}${row.deltaPkrPerUsd} PKR`}
                      </td>
                      <td className="py-2 px-3 text-right text-ink">{row.rate.toFixed(2)}</td>
                      <td className="py-2 px-3 text-right text-ink">
                        {formatPkr(row.heldValuePkr)}
                      </td>
                      <td
                        className={`py-2 pl-3 text-right ${
                          row.diffVsBasePkr > 0
                            ? 'text-pine'
                            : row.diffVsBasePkr < 0
                              ? 'text-danger'
                              : 'text-ink-muted'
                        }`}
                      >
                        {row.diffVsBasePkr > 0
                          ? `+${formatPkr(row.diffVsBasePkr)}`
                          : row.diffVsBasePkr === 0
                            ? '—'
                            : formatPkr(row.diffVsBasePkr)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
