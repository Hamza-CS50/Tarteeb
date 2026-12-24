import type { SplitRules } from '../types';

interface SplitBarProps {
  rules: SplitRules;
  compact?: boolean;
  onSegmentSelect?: (key: keyof SplitRules) => void;
}

export const SPLIT_SEGMENTS: Array<{
  key: keyof SplitRules;
  label: string;
  colorClass: string;
  swatchColor: string;
}> = [
  {
    key: 'taxReservePct',
    label: 'Tax reserve',
    colorClass: 'bg-[#b45309]',
    swatchColor: '#b45309',
  },
  {
    key: 'familySupportPct',
    label: 'Family support',
    colorClass: 'bg-[#0b4f3a]',
    swatchColor: '#0b4f3a',
  },
  {
    key: 'personalPkrPct',
    label: 'Personal PKR',
    colorClass: 'bg-[#2c3643]',
    swatchColor: '#2c3643',
  },
  {
    key: 'usdHoldPct',
    label: 'Held USD',
    colorClass: 'bg-[#1d4e6e]',
    swatchColor: '#1d4e6e',
  },
];

export function SplitBar({ rules, compact = false, onSegmentSelect }: SplitBarProps) {
  const total =
    rules.taxReservePct +
    rules.familySupportPct +
    rules.personalPkrPct +
    rules.usdHoldPct;
  const denom = total > 0 ? Math.max(total, 100) : 100;

  return (
    <div className="w-full">
      <div
        className={`flex w-full overflow-hidden bg-surface-subtle ${
          compact ? 'h-2 rounded-sm' : 'h-3.5 rounded'
        }`}
        role="img"
        aria-label={`Split allocation: Tax reserve ${rules.taxReservePct}%, Family support ${rules.familySupportPct}%, Personal PKR ${rules.personalPkrPct}%, Held USD ${rules.usdHoldPct}%`}
      >
        {SPLIT_SEGMENTS.map((seg) => {
          const val = Math.max(0, rules[seg.key]);
          if (val <= 0) return null;
          const widthPct = (val / denom) * 100;
          // Ensure tiny reserves like 1% remain visibly legible in the bar
          const minWidth = val > 0 ? '4px' : '0px';
          if (onSegmentSelect) {
            return (
              <button
                key={seg.key}
                type="button"
                onClick={() => onSegmentSelect(seg.key)}
                title={`${seg.label}: ${val}%`}
                aria-label={`${seg.label}: ${val}%`}
                className={`${seg.colorClass} h-full border-r border-white/80 last:border-r-0 transition-opacity hover:opacity-85 cursor-pointer`}
                style={{ width: `${widthPct}%`, minWidth }}
              />
            );
          }
          return (
            <div
              key={seg.key}
              title={`${seg.label}: ${val}%`}
              className={`${seg.colorClass} h-full border-r border-white/80 last:border-r-0`}
              style={{ width: `${widthPct}%`, minWidth }}
            />
          );
        })}
      </div>

      {!compact && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-secondary">
          {SPLIT_SEGMENTS.map((seg) => (
            <div key={seg.key} className="flex items-center gap-2 whitespace-nowrap">
              <span
                className="inline-block h-2.5 w-2.5 rounded-[2px] shrink-0"
                style={{ backgroundColor: seg.swatchColor }}
                aria-hidden="true"
              />
              <span>{seg.label}</span>
              <span className="font-mono tabular text-ink font-medium">
                {rules[seg.key].toFixed(rules[seg.key] % 1 === 0 ? 0 : 1)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
