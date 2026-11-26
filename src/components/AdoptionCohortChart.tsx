'use client';

import { useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ReferenceArea, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import type { LeaderboardEntry } from '@/lib/github-client';

const BANDS = ['76-100%', '51-75%', '26-50%', '1-25%', '0%'] as const;
type Band = (typeof BANDS)[number];

const BAND_COLORS: Record<Band, string> = {
  '0%': 'hsl(var(--muted-foreground))',
  '1-25%': 'hsl(var(--chart-5))',
  '26-50%': 'hsl(var(--chart-4))',
  '51-75%': 'hsl(var(--chart-2))',
  '76-100%': 'hsl(var(--chart-1))',
};

// Render order: bottom to top (0% at bottom, 76-100% at top)
const RENDER_ORDER: Band[] = ['0%', '1-25%', '26-50%', '51-75%', '76-100%'];

interface BandMember {
  username: string;
  avatar: string;
  aiCommits: number;
  totalCommits: number;
  pct: number;
}

type DayMembers = Record<Band, BandMember[]>;

interface RangeDev extends BandMember {
  dayBands: Record<Band, number>;
  activeDays: number;
}

function bandFor(pct: number): Band {
  if (pct === 0) return '0%';
  if (pct <= 25) return '1-25%';
  if (pct <= 50) return '26-50%';
  if (pct <= 75) return '51-75%';
  return '76-100%';
}

const fmtDate = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString(undefined, { timeZone: 'UTC' });

interface AdoptionCohortChartProps {
  leaderboard: LeaderboardEntry[];
}

export function AdoptionCohortChart({ leaderboard }: AdoptionCohortChartProps) {
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [dragStart, setDragStart] = useState<string | null>(null);
  const [dragEnd, setDragEnd] = useState<string | null>(null);
  const [selectedBand, setSelectedBand] = useState<Band | null>(null);

  const { chartData, membersByDay, userDayAll, userDayAi } = useMemo(() => {
    const membersByDay = new Map<string, DayMembers>();
    const userDayAll = new Map<number, Map<string, number>>();
    const userDayAi = new Map<number, Map<string, number>>();
    if (leaderboard.length === 0) return { chartData: [], membersByDay, userDayAll, userDayAi };

    // Build per-user per-day commit counts
    const daySet = new Set<string>();

    leaderboard.forEach((entry, u) => {
      const allMap = new Map<string, number>();
      for (const d of entry.allCommitDates) {
        const day = new Date(d).toISOString().split('T')[0];
        allMap.set(day, (allMap.get(day) || 0) + 1);
        daySet.add(day);
      }
      userDayAll.set(u, allMap);

      const aiMap = new Map<string, number>();
      for (const c of entry.commitDetails) {
        const day = new Date(c.date).toISOString().split('T')[0];
        aiMap.set(day, (aiMap.get(day) || 0) + 1);
      }
      userDayAi.set(u, aiMap);
    });

    const sortedDays = Array.from(daySet).sort();
    if (sortedDays.length === 0) return { chartData: [], membersByDay, userDayAll, userDayAi };

    // Fill gaps between first and last day
    const allDays: string[] = [];
    const start = new Date(sortedDays[0]);
    const end = new Date(sortedDays[sortedDays.length - 1]);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      allDays.push(d.toISOString().split('T')[0]);
    }

    // Use a rolling window: for each day, look at commits in the last 7 days per user
    const WINDOW = 7;
    const result: Record<string, string | number>[] = [];

    for (let di = 0; di < allDays.length; di++) {
      const bands: Record<Band, number> = { '0%': 0, '1-25%': 0, '26-50%': 0, '51-75%': 0, '76-100%': 0 };
      const members: DayMembers = { '0%': [], '1-25%': [], '26-50%': [], '51-75%': [], '76-100%': [] };
      const windowStart = Math.max(0, di - WINDOW + 1);

      for (let u = 0; u < leaderboard.length; u++) {
        let windowAll = 0;
        let windowAi = 0;
        const allMap = userDayAll.get(u)!;
        const aiMap = userDayAi.get(u)!;

        for (let wi = windowStart; wi <= di; wi++) {
          const wd = allDays[wi];
          windowAll += allMap.get(wd) || 0;
          windowAi += aiMap.get(wd) || 0;
        }

        if (windowAll === 0) continue; // user not active in window
        const pct = (windowAi / windowAll) * 100;
        const band = bandFor(pct);
        bands[band]++;
        members[band].push({
          username: leaderboard[u].username,
          avatar: leaderboard[u].avatar,
          aiCommits: windowAi,
          totalCommits: windowAll,
          pct,
        });
      }

      for (const b of BANDS) members[b].sort((a, c) => c.totalCommits - a.totalCommits);
      membersByDay.set(allDays[di], members);
      result.push({ date: allDays[di], ...bands });
    }

    return { chartData: result, membersByDay, userDayAll, userDayAi };
  }, [leaderboard]);

  const rangeStats = useMemo(() => {
    if (!range) return null;
    const days = chartData.map((d) => d.date as string).filter((d) => d >= range.start && d <= range.end);
    if (days.length === 0) return null;

    const devs: RangeDev[] = [];
    leaderboard.forEach((entry, u) => {
      let ai = 0;
      let total = 0;
      for (const d of days) {
        ai += userDayAi.get(u)?.get(d) || 0;
        total += userDayAll.get(u)?.get(d) || 0;
      }
      if (total === 0) return;

      const dayBands: Record<Band, number> = { '0%': 0, '1-25%': 0, '26-50%': 0, '51-75%': 0, '76-100%': 0 };
      let activeDays = 0;
      for (const d of days) {
        const members = membersByDay.get(d);
        const band = members && BANDS.find((b) => members[b].some((m) => m.username === entry.username));
        if (band) {
          dayBands[band]++;
          activeDays++;
        }
      }
      devs.push({
        username: entry.username,
        avatar: entry.avatar,
        aiCommits: ai,
        totalCommits: total,
        pct: (ai / total) * 100,
        dayBands,
        activeDays,
      });
    });

    const byBand: Record<Band, RangeDev[]> = { '0%': [], '1-25%': [], '26-50%': [], '51-75%': [], '76-100%': [] };
    for (const dev of devs) byBand[bandFor(dev.pct)].push(dev);
    for (const b of BANDS) byBand[b].sort((a, c) => c.pct - a.pct || c.totalCommits - a.totalCommits);

    const totalDevDays = devs.reduce((n, d) => n + d.activeDays, 0);
    const devDaysByBand = Object.fromEntries(
      BANDS.map((b) => [b, devs.reduce((n, d) => n + d.dayBands[b], 0)])
    ) as Record<Band, number>;

    return { dayCount: days.length, byBand, totalDevDays, devDaysByBand, devCount: devs.length };
  }, [range, chartData, leaderboard, membersByDay, userDayAll, userDayAi]);

  const finishDrag = () => {
    if (dragStart && dragEnd) {
      const [a, b] = dragStart <= dragEnd ? [dragStart, dragEnd] : [dragEnd, dragStart];
      setRange({ start: a, end: b });
      setSelectedBand(null);
    }
    setDragStart(null);
    setDragEnd(null);
  };

  if (chartData.length <= 1) {
    return (
      <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
        Not enough data for cohort analysis
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-sm font-medium mb-3">Adoption Cohort Bands</h3>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
            style={{ cursor: 'col-resize', userSelect: 'none' }}
            onMouseDown={(state) => {
              const label = state?.activeLabel;
              if (typeof label === 'string') {
                setDragStart(label);
                setDragEnd(label);
              }
            }}
            onMouseMove={(state) => {
              const label = state?.activeLabel;
              if (dragStart && typeof label === 'string') setDragEnd(label);
            }}
            onMouseUp={finishDrag}
            onMouseLeave={() => {
              if (dragStart) finishDrag();
            }}
          >
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10 }}
              tickFormatter={(v: string) => {
                const d = new Date(v);
                return `${d.getMonth() + 1}/${d.getDate()}`;
              }}
            />
            <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
            <RechartsTooltip
              active={dragStart ? false : undefined}
              labelFormatter={(v) => typeof v === 'string' ? new Date(v).toLocaleDateString() : String(v)}
              formatter={(value, name) => [typeof value === 'number' ? `${value} developers` : '-', name]}
            />
            {(dragStart && dragEnd) || range ? (
              <ReferenceArea
                x1={dragStart && dragEnd ? dragStart : range!.start}
                x2={dragStart && dragEnd ? dragEnd : range!.end}
                strokeOpacity={0.3}
                fill="currentColor"
                fillOpacity={0.15}
              />
            ) : null}
            {RENDER_ORDER.map((band) => (
              <Area
                key={band}
                type="monotone"
                dataKey={band}
                stackId="cohort"
                stroke={BAND_COLORS[band]}
                fill={BAND_COLORS[band]}
                fillOpacity={0.7}
                strokeWidth={1}
                isAnimationActive={false}
                dot={false}
                activeDot={!dragStart}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground mt-1">
        Click or drag across the chart to select a day or date range and see who is in each cohort.
      </p>
      {range && rangeStats && (
        <div className="mt-3 rounded-lg border p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm font-medium">
              {range.start === range.end
                ? fmtDate(range.start)
                : `${fmtDate(range.start)} – ${fmtDate(range.end)} (${rangeStats.dayCount} days)`}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {rangeStats.devCount} active developers
              </span>
            </div>
            <button
              className="text-xs text-muted-foreground hover:text-foreground"
              onClick={() => { setRange(null); setSelectedBand(null); }}
            >
              Close
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {[...BANDS].reverse().map((band) => {
              const share = rangeStats.totalDevDays
                ? Math.round((rangeStats.devDaysByBand[band] / rangeStats.totalDevDays) * 100)
                : 0;
              return (
                <button
                  key={band}
                  onClick={() => setSelectedBand(selectedBand === band ? null : band)}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${
                    selectedBand === band ? 'bg-foreground text-background' : 'hover:bg-muted'
                  }`}
                  title="Developers by AI % over the whole range · share of developer-days spent in this band"
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: BAND_COLORS[band] }} />
                  {band}: {rangeStats.byBand[band].length} devs · {share}% of days
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-muted-foreground mb-2">
            Developers are grouped by AI % over the whole range. The bar shows the share of each developer&apos;s
            active days spent in each band (7-day rolling).
          </p>
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {[...BANDS].reverse()
              .filter((band) => !selectedBand || band === selectedBand)
              .map((band) => (
                <div key={band}>
                  <div className="text-xs font-medium mb-1" style={{ color: BAND_COLORS[band] }}>
                    {band} AI · {rangeStats.byBand[band].length} developers
                  </div>
                  {rangeStats.byBand[band].length === 0 ? (
                    <div className="text-xs text-muted-foreground">None</div>
                  ) : (
                    <ul className="space-y-1.5">
                      {rangeStats.byBand[band].map((m) => (
                        <li key={m.username} className="flex items-center gap-2 text-xs">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={m.avatar} alt="" className="w-5 h-5 rounded-full" />
                          <span className="font-medium truncate w-32 flex-shrink-0">{m.username}</span>
                          <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-muted">
                            {[...BANDS].reverse().map((b) => (
                              <div
                                key={b}
                                title={`${b}: ${Math.round((m.dayBands[b] / m.activeDays) * 100)}% of ${m.activeDays} active days`}
                                style={{
                                  width: `${(m.dayBands[b] / m.activeDays) * 100}%`,
                                  backgroundColor: BAND_COLORS[b],
                                }}
                              />
                            ))}
                          </div>
                          <span className="w-40 text-right text-muted-foreground whitespace-nowrap">
                            {m.aiCommits}/{m.totalCommits} commits ({Math.round(m.pct)}%)
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}
      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-muted-foreground">
        {[...BANDS].reverse().map((band) => (
          <div key={band} className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: BAND_COLORS[band] }} />
            <span>{band} AI</span>
          </div>
        ))}
      </div>
    </div>
  );
}
