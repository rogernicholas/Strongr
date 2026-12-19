import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatShortDate } from '@/core/dates';
import { useDb } from '@/core/db';
import { formatClock } from '@/core/format';
import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { useTheme } from '@/core/theme';
import { formatNumber, toDisplayWeight } from '@/core/units';
import {
  createBodyweightRepository,
  createWorkoutRepository,
  type Bodyweight,
  type LoggedExercise,
  type Workout,
} from '@/data';
import { AppText, Sparkline } from '@/ui';

import {
  MIN_SESSIONS,
  MIN_WEEKS,
  sessionsByExercise,
  summarizeOverview,
  type ExerciseProgress,
} from './overview';
import { RangeControl, StatTile, TileGrid } from './StatTiles';
import {
  bodyweightPoints,
  changeOver,
  defaultMetric,
  exercisePoints,
  rangeStart,
  type Metric,
  type Range,
} from './stats';
import type { StatsTarget } from './types';

interface Props {
  onOpen(target: StatsTarget): void;
  /** Change this to reload, e.g. when the screen regains focus. */
  reloadToken?: number;
}

interface Trend {
  metric: Metric;
  values: number[];
}

/** Each exercise's chart values per session, oldest first. */
function trendsOf(workouts: readonly Workout[]): Map<string, Trend> {
  const trends = new Map<string, Trend>();
  for (const [id, { sessions }] of sessionsByExercise(workouts)) {
    const metric = defaultMetric(sessions);
    if (!metric) continue;
    trends.set(id, { metric, values: exercisePoints(sessions, metric).map((p) => p.value) });
  }
  return trends;
}

const signed = (text: string, value: number) => `${value > 0 ? '+' : ''}${text}`;
const percent = (p: ExerciseProgress) =>
  `${p.change > 0 ? '+' : ''}${formatNumber(p.change * 100, 1)}%`;

/** The Stats page: workout-wide tiles for a time range, bodyweight, then every exercise. */
export function StatsList({ onOpen, reloadToken }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const db = useDb();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const [exercises, setExercises] = useState<LoggedExercise[]>([]);
  const [bodyweights, setBodyweights] = useState<Bodyweight[]>([]);
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [range, setRange] = useState<Range>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    void Promise.all([
      createWorkoutRepository(db).loggedExercises(),
      createBodyweightRepository(db).list(),
      createWorkoutRepository(db).listFinished(),
    ]).then(([e, b, w]) => {
      if (!active) return;
      setExercises(e);
      setBodyweights(b);
      setWorkouts(w);
      setNow(Date.now());
    });
    return () => {
      active = false;
    };
  }, [db, reloadToken]);

  const from = rangeStart(range, now);
  const o = useMemo(
    () => (workouts ? summarizeOverview(workouts, bodyweights, from, now) : null),
    [workouts, bodyweights, from, now],
  );
  const trends = useMemo(
    () => trendsOf((workouts ?? []).filter((w) => w.startedAt >= from)),
    [workouts, from],
  );

  const weight = (kg: number) => `${formatNumber(toDisplayWeight(kg, unit), 1)} ${unit}`;
  // Latest change in the row's chart metric: kg (or lb) for weighted lifts, reps otherwise.
  const changeText = (trend: Trend | undefined) => {
    if (!trend || trend.values.length < 2) return null;
    const diff = trend.values.at(-1)! - trend.values.at(-2)!;
    return trend.metric === 'reps'
      ? signed(t('common.repCount', { count: diff }), diff)
      : signed(weight(diff), diff);
  };
  const count = (n: number) => new Intl.NumberFormat(i18n.language).format(Math.round(n));

  const bwPoints = bodyweightPoints(bodyweights);
  const latestBw = bwPoints.at(-1)?.value ?? null;
  const bwChange = changeOver(bwPoints, 28);
  const bwLine =
    latestBw === null
      ? t('stats.noBodyweight')
      : [
          weight(latestBw),
          bwChange === null
            ? null
            : t('stats.per4w', { change: signed(weight(bwChange), bwChange) }),
        ]
          .filter(Boolean)
          .join(' · ');

  // With no workouts in range every tile is empty for the same reason, so just a dash.
  const why = (reason: string) => (o && o.workouts > 0 ? reason : undefined);
  const stalledName = o?.smallest?.name ?? null;

  return (
    <View style={{ gap: 12 }}>
      <RangeControl value={range} onChange={setRange} />
      {o ? (
        <TileGrid>
          <StatTile
            columns={3}
            label={t('stats.workouts')}
            value={String(o.workouts)}
            sub={
              o.perWeek === null
                ? why(t('stats.needsWeeks', { count: MIN_WEEKS }))
                : t('stats.perWeekShort', { value: formatNumber(o.perWeek, 1) })
            }
          />
          <StatTile
            columns={3}
            label={t('stats.avgLength')}
            value={
              o.avgDurationMs === null
                ? null
                : t('done.minutes', { count: Math.round(o.avgDurationMs / 60_000) })
            }
            sub={[
              o.avgWorkingSets === null
                ? null
                : t('logging.setCount', { count: Math.round(o.avgWorkingSets) }),
              o.avgRestS === null ? null : t('stats.restShort', { time: formatClock(o.avgRestS) }),
            ]
              .filter(Boolean)
              .join(' · ')}
          />
          <StatTile
            columns={3}
            label={t('stats.calories')}
            value={o.totalCalories === null ? null : count(o.totalCalories)}
            reason={why(t('stats.needsBodyweight'))}
            sub={
              o.avgCalories === null
                ? null
                : t('stats.kcalAvg', { value: Math.round(o.avgCalories) })
            }
          />
          <StatTile
            label={t('stats.biggestGain')}
            value={o.biggest ? percent(o.biggest) : null}
            valueColor={theme.colors.accent}
            sub={o.biggest?.name}
            reason={why(t('stats.needsSessions', { count: MIN_SESSIONS }))}
          />
          <StatTile
            label={t('stats.stalled')}
            small
            value={o.smallest?.name ?? null}
            valueColor={theme.colors.primary}
            sub={o.smallest ? t('stats.overall', { change: percent(o.smallest) }) : null}
            reason={why(
              o.biggest
                ? t('stats.needsTwoExercises', { count: MIN_SESSIONS })
                : t('stats.needsSessions', { count: MIN_SESSIONS }),
            )}
          />
        </TileGrid>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('stats.bodyweight')}
        onPress={() => onOpen({ kind: 'bodyweight' })}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          padding: 16,
          paddingHorizontal: 18,
          borderRadius: theme.radius.lg,
          backgroundColor: pressed ? theme.colors.raised : theme.colors.surface,
        })}
      >
        <View style={{ flex: 1 }}>
          <AppText style={{ fontSize: 17, fontWeight: '700' }}>{t('stats.bodyweight')}</AppText>
          <AppText variant="muted" style={{ fontSize: 15 }}>
            {bwLine}
          </AppText>
        </View>
        <Sparkline
          values={bwPoints.filter((p) => p.t >= from).map((p) => p.value)}
          width={110}
          height={36}
          color={theme.colors.textMuted}
        />
      </Pressable>

      <AppText variant="label" style={{ marginTop: 8 }}>
        {t('stats.exercisesByRecent').toUpperCase()}
      </AppText>
      {exercises.length === 0 ? (
        <AppText variant="muted">{t('stats.noExercises')}</AppText>
      ) : (
        <View
          style={{
            paddingHorizontal: 18,
            borderRadius: theme.radius.lg,
            backgroundColor: theme.colors.surface,
          }}
        >
          {exercises.map((e, i) => {
            const trend = trends.get(e.exerciseId);
            const stalled = e.name === stalledName;
            return (
              <Pressable
                key={e.exerciseId}
                accessibilityRole="button"
                accessibilityLabel={e.name}
                onPress={() => onOpen({ kind: 'exercise', exerciseId: e.exerciseId, name: e.name })}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 14,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderColor: theme.colors.subtle,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <View style={{ flex: 1 }}>
                  <AppText numberOfLines={1} style={{ fontSize: 17, fontWeight: '700' }}>
                    {e.name}
                  </AppText>
                  <AppText variant="muted" style={{ fontSize: 15 }}>
                    {t('stats.sessionsDate', {
                      count: e.sessions,
                      date: formatShortDate(new Date(e.lastAt), i18n.language),
                    })}
                  </AppText>
                </View>
                <Sparkline
                  values={trend?.values ?? []}
                  width={80}
                  height={32}
                  color={stalled ? theme.colors.primary : undefined}
                />
                <AppText
                  style={{
                    minWidth: 56,
                    textAlign: 'right',
                    fontWeight: '700',
                    color: stalled ? theme.colors.primary : theme.colors.text,
                  }}
                >
                  {changeText(trend) ?? ''}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
