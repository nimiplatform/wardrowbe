import {
  Activity,
  Droplets,
  Layers,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  calculateEffectiveCpw,
  calculateExactCpw,
  formatCurrency,
  type WardrobeAnalytics,
} from '@/domain/analytics';
import type { WardrobeItem } from '@/domain/types';
import {
  CATEGORY_BUCKETS,
  colorLabel,
  colorSwatch,
  formatSlug,
} from '@/domain/vocabulary';

interface AnalyticsViewProps {
  analytics: WardrobeAnalytics;
  currency: string;
  onInspectItem: (item: WardrobeItem) => void;
  onLaunchCpwAudit: (focusPrompt?: string) => void;
}

const BUCKET_LABELS = new Map(CATEGORY_BUCKETS.map((b) => [b.id, b.label]));

export function AnalyticsView({
  analytics,
  currency,
  onInspectItem,
  onLaunchCpwAudit,
}: AnalyticsViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-semibold tracking-tight">
            Cost-Per-Wear &amp; Insights
          </h1>
          <p className="text-sm wb-muted">
            Measure true wardrobe value, wear distribution, and palette balance locally.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onLaunchCpwAudit()}
          className="inline-flex items-center gap-1.5 rounded-lg border wb-surface px-3.5 py-2 text-sm font-medium hover:wb-surface-alt cursor-pointer"
        >
          <Sparkles className="h-4 w-4" />
          Run AI CPW Audit
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-xl border wb-surface p-4">
          <div className="flex items-center justify-between text-xs wb-muted">
            <span>Wardrobe Value</span>
            <Wallet className="h-4 w-4" />
          </div>
          <p className="mt-2 font-editorial text-2xl font-semibold tabular-nums" data-testid="analytics-total-value">
            {formatCurrency(analytics.totalValue, currency)}
          </p>
          <p className="mt-0.5 text-xs wb-muted">{analytics.totalItems} active garments</p>
        </div>

        <div className="rounded-xl border wb-surface p-4">
          <div className="flex items-center justify-between text-xs wb-muted">
            <span>Average CPW</span>
            <TrendingDown className="h-4 w-4" />
          </div>
          <p className="mt-2 font-editorial text-2xl font-semibold tabular-nums" data-testid="analytics-avg-cpw">
            {analytics.averageCpw !== null ? formatCurrency(analytics.averageCpw, currency) : '—'}
          </p>
          <p className="mt-0.5 text-xs wb-muted">{analytics.totalWears} total wears logged</p>
        </div>

        <div className="rounded-xl border wb-surface p-4">
          <div className="flex items-center justify-between text-xs wb-muted">
            <span>Closet Utilization</span>
            <Activity className="h-4 w-4" />
          </div>
          <p className="mt-2 font-editorial text-2xl font-semibold tabular-nums">
            {analytics.utilizationRate}%
          </p>
          <p className="mt-0.5 text-xs wb-muted">
            {analytics.unwornCount === 0 ? 'Every piece worn at least once' : `${analytics.unwornCount} unworn pieces`}
          </p>
        </div>

        <div className="rounded-xl border wb-surface p-4">
          <div className="flex items-center justify-between text-xs wb-muted">
            <span>Laundry Queue</span>
            <Droplets className="h-4 w-4" />
          </div>
          <p className="mt-2 font-editorial text-2xl font-semibold tabular-nums">
            {analytics.laundryCount}
          </p>
          <p className="mt-0.5 text-xs wb-muted">{analytics.favoriteCount} starred favorites</p>
        </div>
      </div>

      {/* Leaderboards */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border wb-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-editorial text-lg font-semibold">Workhorse Staples</h2>
              <p className="text-xs wb-muted">Lowest cost-per-wear garments earning their keep</p>
            </div>
            <TrendingDown className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>

          <div className="divide-y">
            {analytics.workhorseItems.map((item) => {
              const cpw = calculateExactCpw(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onInspectItem(item)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:opacity-80 cursor-pointer"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border"
                      style={{ backgroundColor: colorSwatch(item.primaryColor) }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="text-xs wb-muted">
                        {item.wearCount} wears · {formatSlug(item.type)}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md wb-surface-alt px-2 py-1 text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {cpw !== null ? `${formatCurrency(cpw, currency)}/wear` : `${item.wearCount}×`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border wb-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-editorial text-lg font-semibold">Underutilized Pieces</h2>
              <p className="text-xs wb-muted">Highest cost-per-wear pieces ready for fresh styling</p>
            </div>
            <TrendingUp className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>

          <div className="divide-y">
            {analytics.underutilizedItems.map((item) => {
              const effCpw = calculateEffectiveCpw(item);
              return (
                <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-80 cursor-pointer"
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border"
                      style={{ backgroundColor: colorSwatch(item.primaryColor) }}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="text-xs wb-muted">
                        {item.wearCount} {item.wearCount === 1 ? 'wear' : 'wears'}
                        {item.purchasePrice ? ` · Paid ${formatCurrency(item.purchasePrice, currency)}` : ''}
                      </p>
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-md wb-surface-alt px-2 py-1 text-xs font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                      {effCpw !== null ? `${formatCurrency(effCpw, currency)}/wear` : 'Unpriced'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onLaunchCpwAudit(`Build an effortless wearable outfit around "${item.name}" (${item.id}) to lower its cost per wear.`)
                      }
                      className="rounded-md border wb-surface px-2 py-1 text-[11px] font-medium hover:wb-surface-alt cursor-pointer"
                    >
                      Style
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Palette & Category Breakdown */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border wb-surface p-4 space-y-3">
          <h2 className="font-editorial text-lg font-semibold">Color Palette Distribution</h2>
          <div className="space-y-2.5">
            {analytics.colorBreakdown.slice(0, 8).map((entry) => (
              <div key={entry.color} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span
                      className="h-3 w-3 rounded-full border"
                      style={{ backgroundColor: colorSwatch(entry.color) }}
                    />
                    {colorLabel(entry.color)}
                  </span>
                  <span className="tabular-nums wb-muted">
                    {entry.count} ({entry.percentage}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full wb-surface-alt">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(4, entry.percentage)}%`,
                      backgroundColor: colorSwatch(entry.color),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border wb-surface p-4 space-y-4">
          <div>
            <h2 className="font-editorial text-lg font-semibold">Category &amp; Season Balance</h2>
            <p className="text-xs wb-muted">Garment count, total investment, and wear volume</p>
          </div>

          <div className="space-y-2">
            {analytics.categoryBreakdown.map((entry) => (
              <div
                key={entry.bucket}
                className="flex items-center justify-between rounded-lg wb-surface-alt px-3 py-2 text-xs tabular-nums"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <Layers className="h-3.5 w-3.5 wb-muted" />
                  {BUCKET_LABELS.get(entry.bucket) ?? formatSlug(entry.bucket)}
                </span>
                <span className="wb-muted">
                  {entry.count} pcs · {entry.totalWears} wears · {formatCurrency(entry.totalValue, currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide wb-muted">Season Coverage</p>
            <div className="grid grid-cols-5 gap-2 text-center">
              {analytics.seasonCoverage.map((entry) => (
                <div key={entry.season} className="rounded-lg border wb-surface p-2">
                  <p className="font-editorial text-lg font-semibold tabular-nums">{entry.count}</p>
                  <p className="text-[10px] wb-muted">{formatSlug(entry.season)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
