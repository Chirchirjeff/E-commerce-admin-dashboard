/*
 * UTM Tracking Page
 *
 * Shows the sales/marketing team a breakdown of all inbound traffic tagged
 * with UTM parameters: which sources, mediums, campaigns, content variants,
 * and devices are driving visitors to the platform.
 *
 * Data comes from three sources merged in the backend:
 *   - UtmVisit      (general storefront entry — utm_source present in URL)
 *   - ShopLinkVisit (branded shop-link token visits with UTM params)
 *   - ProductLinkVisit (product deep-link token visits with UTM params)
 */

'use client'

import * as React from 'react'
import { MainLayout } from '@/components/layout/main-layout'
import {
  ChartCard, RankedBars, Segmented, StatTile, formatCount,
} from '@/components/charts/chart-kit'
import {
  ChartBodySkeleton, ListRowsSkeleton, LoadingStatus, StatCardsSkeleton,
} from '@/components/shared/skeletons'
import { useUtmAnalytics, type UtmRow, type UtmSeriesDay } from '@/hooks/use-dashboard'
import {
  Globe, Layers, Megaphone, MousePointerClick, Smartphone, AlertCircle,
} from 'lucide-react'

// ─── Types ───────────────────────────────────────────────────────────────────

type Range = 7 | 14 | 30 | 60 | 90

const RANGES: { value: Range; label: string }[] = [
  { value: 7,  label: '7 days'  },
  { value: 14, label: '14 days' },
  { value: 30, label: '30 days' },
  { value: 60, label: '60 days' },
  { value: 90, label: '90 days' },
]

// ─── Mini sparkline-style daily series bar chart ──────────────────────────────

function VisitSeries({ data }: { data: UtmSeriesDay[] }) {
  if (!data.length) return <p className="py-8 text-center text-sm text-muted-foreground">No visit data for this period.</p>
  const max = Math.max(...data.map((d) => d.visits), 1)
  return (
    <div className="flex h-40 items-end gap-px overflow-x-auto" aria-label="Daily UTM visits chart">
      {data.map((d) => {
        const pct = (d.visits / max) * 100
        return (
          <div
            key={d.date}
            className="group relative flex flex-1 flex-col items-center justify-end"
            style={{ minWidth: data.length > 60 ? 4 : data.length > 30 ? 6 : 10 }}
          >
            <div
              className="w-full rounded-t-sm transition-opacity group-hover:opacity-80"
              style={{ height: `${Math.max(pct, 2)}%`, backgroundColor: 'var(--viz-1)' }}
            />
            {/* Tooltip on hover */}
            <div className="pointer-events-none absolute bottom-full mb-1 hidden rounded bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md group-hover:block whitespace-nowrap z-10">
              {d.date}: {formatCount(d.visits)} visit{d.visits === 1 ? '' : 's'}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── Helper: convert UtmRow[] → RankedBars items ─────────────────────────────

function toRanked(rows: UtmRow[]) {
  return rows.map((r) => ({
    key: r.name,
    label: r.name,
    value: r.visits,
    detail: `${formatCount(r.visits)} visit${r.visits === 1 ? '' : 's'}`,
  }))
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UtmTrackingPage() {
  const [range, setRange] = React.useState<Range>(30)
  const { data, isLoading, isFetching, error } = useUtmAnalytics(range)

  return (
    <MainLayout>
      {/* ── Header ── */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">UTM Tracking</h1>
          <p className="text-sm text-muted-foreground">
            Inbound traffic tagged with UTM parameters — source, medium, campaign, content, and device breakdown.
          </p>
        </div>
        <Segmented label="Date range" value={range} onChange={setRange} options={RANGES} />
      </div>

      {/* ── Error banner ── */}
      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/5 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          Could not load UTM data. Check your connection and permissions, then refresh.
        </div>
      )}

      {/* ── Stat tiles ── */}
      {isLoading ? (
        <LoadingStatus label="Loading UTM overview…">
          <StatCardsSkeleton className="mb-6" />
        </LoadingStatus>
      ) : (
        <div className={`mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4 transition-opacity ${isFetching ? 'opacity-60' : ''}`}>
          <StatTile
            label="Total tracked visits"
            icon={MousePointerClick}
            value={formatCount(data?.totalVisits ?? 0)}
            hint={`Last ${range} days`}
          />
          <StatTile
            label="Traffic sources"
            icon={Globe}
            value={formatCount(data?.bySource.filter((r) => r.name !== '(none)').length ?? 0)}
            hint="Unique utm_source values"
          />
          <StatTile
            label="Active campaigns"
            icon={Megaphone}
            value={formatCount(data?.byCampaign.filter((r) => r.name !== '(none)').length ?? 0)}
            hint="Unique utm_campaign values"
          />
          <StatTile
            label="Top source"
            icon={Layers}
            value={data?.bySource[0]?.name ?? '—'}
            hint={data?.bySource[0] ? `${formatCount(data.bySource[0].visits)} visits` : 'No data yet'}
          />
        </div>
      )}

      {/* ── Daily series ── */}
      <div className={`mb-6 transition-opacity ${isFetching && !isLoading ? 'opacity-60' : ''}`}>
        <ChartCard
          title="Visits over time"
          subtitle={`Daily UTM-tagged visits, last ${range} days`}
        >
          {isLoading ? (
            <LoadingStatus label="Loading visit series…" className="h-40">
              <ChartBodySkeleton variant="bar" />
            </LoadingStatus>
          ) : (
            <VisitSeries data={data?.series ?? []} />
          )}
        </ChartCard>
      </div>

      {/* ── Breakdown charts ── */}
      <div className={`grid gap-6 md:grid-cols-2 xl:grid-cols-3 transition-opacity ${isFetching && !isLoading ? 'opacity-60' : ''}`}>

        {/* Source */}
        <ChartCard title="By source" subtitle="utm_source — where visitors come from">
          {isLoading ? <ListRowsSkeleton rows={5} /> : (
            <RankedBars
              items={toRanked(data?.bySource ?? [])}
              format={(v) => formatCount(v)}
              emptyText="No utm_source data yet."
              max={8}
            />
          )}
        </ChartCard>

        {/* Medium */}
        <ChartCard title="By medium" subtitle="utm_medium — channel type (social, email, cpc…)">
          {isLoading ? <ListRowsSkeleton rows={5} /> : (
            <RankedBars
              items={toRanked(data?.byMedium ?? [])}
              format={(v) => formatCount(v)}
              emptyText="No utm_medium data yet."
              max={8}
            />
          )}
        </ChartCard>

        {/* Device */}
        <ChartCard title="By device" subtitle="Device type detected from user-agent">
          {isLoading ? <ListRowsSkeleton rows={3} /> : (
            <RankedBars
              items={toRanked(data?.byDevice ?? [])}
              format={(v) => formatCount(v)}
              emptyText="No device data yet."
              max={5}
            />
          )}
        </ChartCard>

        {/* Campaign */}
        <ChartCard
          title="By campaign"
          subtitle="utm_campaign — your campaign names"
          className="md:col-span-2"
        >
          {isLoading ? <ListRowsSkeleton rows={6} /> : (
            <RankedBars
              className="lg:columns-2 lg:gap-10"
              items={toRanked(data?.byCampaign ?? [])}
              format={(v) => formatCount(v)}
              emptyText="No utm_campaign data yet. Add utm_campaign to your links to track individual campaigns."
              max={12}
            />
          )}
        </ChartCard>

        {/* Content */}
        <ChartCard title="By content" subtitle="utm_content — A/B variant or link differentiator">
          {isLoading ? <ListRowsSkeleton rows={4} /> : (
            <RankedBars
              items={toRanked(data?.byContent ?? [])}
              format={(v) => formatCount(v)}
              emptyText="No utm_content data yet."
              max={8}
            />
          )}
        </ChartCard>

      </div>

      {/* ── Explainer for the sales team ── */}
      <div className="mt-8 rounded-xl border bg-muted/40 px-5 py-4 text-sm text-muted-foreground space-y-1.5">
        <p className="font-medium text-foreground">How UTM tracking works</p>
        <p>
          Append parameters to any link you share — e.g.{' '}
          <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
            ?utm_source=instagram&amp;utm_medium=social&amp;utm_campaign=summer_sale
          </code>
        </p>
        <p>
          When a buyer clicks that link and visits a storefront, the platform records the visit here.
          The five standard parameters are <strong>source</strong>, <strong>medium</strong>,{' '}
          <strong>campaign</strong>, <strong>term</strong> (paid keywords), and{' '}
          <strong>content</strong> (A/B variant). Only <strong>source</strong> is required.
        </p>
        <p>
          Visits via branded shop-link tokens and product deep-link tokens are also captured if
          their URLs include UTM params.
        </p>
      </div>
    </MainLayout>
  )
}
