import { useState } from 'react';
import type { CurrencyCode, PayoutSplitBreakdown, SplitRules } from '../types';
import { formatForeign, formatPkr } from '../utils/finance';

interface CashFlowDiagramProps {
  sourceLabel: string;
  sourceRail: string;
  currency: CurrencyCode;
  split: PayoutSplitBreakdown;
  rules: SplitRules;
  compact?: boolean;
}

interface TargetNode {
  key: keyof SplitRules;
  label: string;
  shortLabel: string;
  sublabel: string;
  pct: number;
  amountPkr: number;
  foreignDisplay: string;
  color: string;
  softBg: string;
}

export function CashFlowDiagram({
  sourceLabel,
  sourceRail,
  currency,
  split,
  rules,
  compact = false,
}: CashFlowDiagramProps) {
  const [hoveredKey, setHoveredKey] = useState<keyof SplitRules | null>(null);

  const targets: TargetNode[] = [
    {
      key: 'taxReservePct',
      label: 'Tax Vault',
      shortLabel: 'Tax vault',
      sublabel: `Sec 154A · ${split.statutoryTaxPct.toFixed(2)}% due`,
      pct: rules.taxReservePct,
      amountPkr: split.taxReservePkr,
      foreignDisplay: formatForeign((split.grossForeign * rules.taxReservePct) / 100, currency),
      color: '#c26d10',
      softBg: '#fef3dc',
    },
    {
      key: 'familySupportPct',
      label: 'Family Remittances',
      shortLabel: 'Family',
      sublabel: 'Raast · JazzCash · Easypaisa',
      pct: rules.familySupportPct,
      amountPkr: split.familySupportPkr,
      foreignDisplay: formatForeign((split.grossForeign * rules.familySupportPct) / 100, currency),
      color: '#0b5d44',
      softBg: '#e6f2ed',
    },
    {
      key: 'personalPkrPct',
      label: 'Personal PKR',
      shortLabel: 'Personal',
      sublabel: 'Local expenses & savings',
      pct: rules.personalPkrPct,
      amountPkr: split.personalPkr,
      foreignDisplay: formatForeign((split.grossForeign * rules.personalPkrPct) / 100, currency),
      color: '#2d3d39',
      softBg: '#eef1f0',
    },
    {
      key: 'usdHoldPct',
      label: `Retained ${currency}`,
      shortLabel: `Hold ${currency}`,
      sublabel: 'Freelancer ESFCA hold',
      pct: rules.usdHoldPct,
      amountPkr: split.usdHoldPkr,
      foreignDisplay: formatForeign(split.usdHoldForeign, currency),
      color: '#164e73',
      softBg: '#e6f0f7',
    },
  ];

  // Pure connector SVG viewBox matching the 4 equal vertical row centers (12.5%, 37.5%, 62.5%, 87.5%)
  const svgW = 140;
  const svgH = 240;
  const centerY = svgH / 2;
  const rowCenters = [30, 90, 150, 210];
  const activeTarget = hoveredKey ? targets.find((t) => t.key === hoveredKey) : null;

  return (
    <div className="w-full">
      {/* Zero-overlap 3-column HTML + SVG Bezier Ribbon Routing Canvas */}
      <div
        className={`hidden sm:grid items-stretch ${
          compact
            ? 'grid-cols-[118px_46px_minmax(0,1fr)]'
            : 'grid-cols-[200px_minmax(88px,140px)_minmax(0,1fr)] lg:grid-cols-[220px_minmax(120px,180px)_minmax(0,1fr)]'
        }`}
        role="region"
        aria-label={`Cash flow routing from ${sourceLabel} into 4 split buckets`}
      >
        {/* Source Vault Node (HTML — never overlaps) */}
        <div className="flex items-center">
          <div className="relative w-full rounded-xl bg-[#0b1f1a] text-white p-4 shadow-[0_8px_24px_-12px_rgba(7,25,21,0.5)] border border-[#1f3b32]">
            <div className={compact ? 'text-[10.5px] text-[#8ebcb0]' : 'text-[11.5px] text-[#8ebcb0]'}>
              {sourceRail}
            </div>
            <div
              className={`mt-1 font-mono tabular font-semibold tracking-tight text-white ${
                compact ? 'text-[14px]' : 'text-[20px]'
              }`}
            >
              {formatForeign(split.grossForeign, currency)}
            </div>
            <div
              className={`mt-1 font-mono tabular text-[#cbd5d1] ${
                compact ? 'text-[10.5px]' : 'text-[12px]'
              }`}
            >
              {formatPkr(split.grossPkr)}
            </div>
            {!compact && (
              <div className="mt-2.5 pt-2 border-t border-white/10 text-[11px] text-[#9ec4b8] truncate">
                {sourceLabel}
              </div>
            )}
            <span
              className="absolute -right-[3px] top-1/2 -translate-y-1/2 h-3 w-[3px] rounded-sm bg-[#34d399]"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Center Proportional SVG Bezier Connectors */}
        <div className="flex items-center py-0">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            {targets.map((node, idx) => {
              const ty = rowCenters[idx];
              const isDimmed = hoveredKey !== null && hoveredKey !== node.key;
              const isActive = hoveredKey === node.key;
              const thickness = compact
                ? Math.max(2, Math.min(14, (node.pct / 100) * 26))
                : Math.max(3, Math.min(24, (node.pct / 100) * 40));
              const d = `M 0 ${centerY} C ${svgW * 0.45} ${centerY}, ${svgW * 0.55} ${ty}, ${svgW} ${ty}`;

              return (
                <g
                  key={node.key}
                  style={{ opacity: isDimmed ? 0.16 : 1 }}
                  className="transition-opacity duration-150"
                >
                  <path
                    d={d}
                    fill="none"
                    stroke={node.color}
                    strokeWidth={thickness}
                    strokeOpacity={isActive ? 0.36 : 0.16}
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={node.color}
                    strokeWidth={isActive ? 2.4 : 1.4}
                    strokeOpacity={isActive ? 1 : 0.8}
                    vectorEffect="non-scaling-stroke"
                    className="flow-stream"
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* 4 Destination Cards (HTML Flexbox Buttons — zero overlap & keyboard accessible) */}
        <div className="flex flex-col justify-between gap-2.5">
          {targets.map((node) => {
            const isDimmed = hoveredKey !== null && hoveredKey !== node.key;
            const isActive = hoveredKey === node.key;
            return (
              <button
                key={node.key}
                type="button"
                aria-pressed={isActive}
                onMouseEnter={() => setHoveredKey(node.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onFocus={() => setHoveredKey(node.key)}
                onBlur={() => setHoveredKey(null)}
                onClick={() => setHoveredKey((prev) => (prev === node.key ? null : node.key))}
                style={{
                  backgroundColor: isActive ? node.softBg : '#f7f9f8',
                  borderColor: isActive ? node.color : '#dfe5e2',
                  opacity: isDimmed ? 0.55 : 1,
                }}
                className={`relative flex w-full text-left items-center justify-between gap-3 rounded-lg border transition-all duration-150 cursor-pointer ${
                  compact ? 'px-3 py-2' : 'px-4 py-2.5'
                }`}
              >
                <span
                  className="absolute -left-[2px] top-1/2 -translate-y-1/2 h-3 w-[3px] rounded-sm"
                  style={{ backgroundColor: node.color }}
                  aria-hidden="true"
                />
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                    style={{ backgroundColor: node.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div
                      className={`font-semibold text-ink truncate ${
                        compact ? 'text-[12.5px]' : 'text-[13.5px]'
                      }`}
                    >
                      {compact ? node.shortLabel : node.label}
                    </div>
                    <div
                      className={`text-ink-muted truncate ${
                        compact ? 'text-[10.5px] font-mono tabular' : 'text-[11.5px]'
                      }`}
                    >
                      {compact ? `${node.pct.toFixed(1)}%` : node.sublabel}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className={`font-mono tabular font-semibold whitespace-nowrap ${
                      compact ? 'text-[12px]' : 'text-[13.5px]'
                    }`}
                    style={{ color: node.color }}
                  >
                    {formatPkr(node.amountPkr)}
                  </div>
                  <div
                    className={`font-mono tabular text-ink-muted whitespace-nowrap ${
                      compact ? 'text-[10.5px]' : 'text-[11.5px]'
                    }`}
                  >
                    {compact
                      ? node.foreignDisplay
                      : `${node.pct.toFixed(1)}% · ${node.foreignDisplay}`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {!compact && activeTarget && (
        <div className="hidden sm:flex mt-3 items-center justify-between text-[12px] text-ink-secondary px-1">
          <span>
            Routing to <strong className="text-ink">{activeTarget.label}</strong> ·{' '}
            {activeTarget.sublabel}
          </span>
          <span className="font-mono tabular font-medium text-ink">
            {activeTarget.pct.toFixed(2)}% = {formatPkr(activeTarget.amountPkr)} (
            {activeTarget.foreignDisplay})
          </span>
        </div>
      )}

      {/* Compact Mobile Fallback List */}
      <div className="sm:hidden space-y-2.5">
        <div className="rounded-lg bg-[#0b1f1a] p-3.5 text-white flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#8ebcb0]">{sourceRail}</div>
            <div className="font-mono tabular text-[15px] font-semibold">
              {formatForeign(split.grossForeign, currency)}
            </div>
          </div>
          <div className="font-mono tabular text-[12px] text-white/80">
            {formatPkr(split.grossPkr)}
          </div>
        </div>
        <div className="space-y-1.5">
          {targets.map((node) => (
            <div
              key={node.key}
              className="flex items-center justify-between rounded-lg border border-line bg-surface-subtle/60 px-3 py-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: node.color }}
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-ink truncate">{node.label}</div>
                  <div className="text-[11px] text-ink-muted font-mono tabular">
                    {node.pct.toFixed(1)}% · {node.foreignDisplay}
                  </div>
                </div>
              </div>
              <div className="font-mono tabular text-[13px] font-semibold text-ink shrink-0">
                {formatPkr(node.amountPkr)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
