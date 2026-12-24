import { money } from '@/components/format';
import { formatMessage, type Messages } from '@/messages';

/**
 * The two-part cost-and-profit bar (04-ui-plan.md, 8.1 series 3). The only second series in
 * the product, so there is no palette: cost in the series blue, gross profit in the link cyan
 * (dark foundation, 2026-12-25), both parts named in the bar's accessible name and both
 * figures given in the table in the same section.
 *
 * Server-rendered SVG with presentation attributes — no chart library and no inline style,
 * which the nonce-only CSP forbids.
 */
export function SplitBar({
  branchName,
  costAmount,
  profitAmount,
  scaleMaximum,
  messages,
}: {
  branchName: string;
  costAmount: number;
  profitAmount: number;
  /** The largest cost-plus-profit of the series, so the bars share one scale. */
  scaleMaximum: number;
  messages: Messages;
}) {
  const safeMaximum = Math.max(1, scaleMaximum);
  const costWidth = Math.max(0, Math.round((costAmount / safeMaximum) * 100));
  const profitWidth = Math.max(0, Math.round((Math.max(0, profitAmount) / safeMaximum) * 100));
  return (
    <svg
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      role="img"
      aria-label={formatMessage(messages.report.splitBarName, {
        branch: branchName,
        cost: money(costAmount),
        profit: money(profitAmount),
      })}
      className="block h-2 w-full"
    >
      <rect width="100" height="8" className="fill-bar-track" />
      <rect width={costWidth} height="8" className="fill-bar-cost" />
      <rect x={costWidth} width={profitWidth} height="8" className="fill-bar-profit" />
    </svg>
  );
}
