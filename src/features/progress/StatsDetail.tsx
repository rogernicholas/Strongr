import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatShortDate, weekStartKey } from '@/core/dates';
import { useDb } from '@/core/db';
import { formatSetCompact, formatVolume, formatWeight } from '@/core/format';
import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { useTheme } from '@/core/theme';
import { readyForMoreKg, sessionVolume, workingSets } from '@/core/training';
import { formatNumber, fromDisplayWeight, toDisplayWeight } from '@/core/units';
import {
  createBodyweightRepository,
  createExerciseRepository,
  createRoutineRepository,
  createWorkoutRepository,
  type Bodyweight,
  type ExerciseSession,
} from '@/data';
import {
  AppText,
  BodyweightDialog,
  Button,
  Icon,
  LineChart,
  ScreenHeader,
  SegmentedControl,
  useDialog,
} from '@/ui';

import {
  bodyweightPoints,
  changeOver,
  defaultMetric,
  exercisePoints,
  inRange,
  summarizeBodyweight,
  summarizeExercise,
  type Metric,
  type Point,
  type Range,
} from './stats';
import { DASH, RangeControl, StatTile, TileGrid } from './StatTiles';
import type { StatsTarget } from './types';

/** One step up for the next-time hint: 2.5 kg or 5 lb. */
const STEP = { kg: 2.5, lb: 5 } as const;

interface Props {
  target: StatsTarget;
  onBack(): void;
  /** "See all" on the last session opens that workout. */
  onOpenWorkout(workoutId: string): void;
}

/** A graph plus stats for one exercise or for bodyweight. */
export function StatsDetail({ target, onBack, onOpenWorkout }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const db = useDb();
  const dialog = useDialog();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const [sessions, setSessions] = useState<ExerciseSession[] | null>(null);
  const [bodyweights, setBodyweights] = useState<Bodyweight[] | null>(null);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [range, setRange] = useState<Range>('all');
  const [metric, setMetric] = useState<Metric | null>(null);
  const [now] = useState(() => Date.now());
  const [version, setVersion] = useState(0);
  // The week being logged; null hides the dialog. Bumping the key remounts it with fresh text.
  const [editingWeek, setEditingWeek] = useState<string | null>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const exerciseId = target.kind === 'exercise' ? target.exerciseId : null;

  useEffect(() => {
    let active = true;
    if (exerciseId) {
      void Promise.all([
        createWorkoutRepository(db).exerciseSessions(exerciseId),
        createExerciseRepository(db).list(),
        createRoutineRepository(db).list(),
      ]).then(([s, exercises, routines]) => {
        if (!active) return;
        setSessions(s);
        setMetric(defaultMetric(s));
        const group = exercises.find((e) => e.id === exerciseId)?.muscleGroup;
        const inRoutines = routines.filter((r) => r.exerciseIds.includes(exerciseId));
        setSubtitle(
          [
            group ? t(`muscleGroups.${group}`) : null,
            ...inRoutines.map((r) => t('stats.inRoutine', { name: r.name })),
          ]
            .filter(Boolean)
            .join(' · ') || null,
        );
      });
    } else {
      void createBodyweightRepository(db)
        .list()
        .then((b) => active && setBodyweights(b));
    }
    return () => {
      active = false;
    };
  }, [db, exerciseId, version, t]);

  const allPoints = useMemo<Point[]>(() => {
    if (exerciseId) return sessions && metric ? exercisePoints(sessions, metric) : [];
    return bodyweights ? bodyweightPoints(bodyweights) : [];
  }, [exerciseId, sessions, metric, bodyweights]);

  const title = target.kind === 'exercise' ? target.name : t('stats.bodyweight');
  const header = (
    <ScreenHeader
      title={title}
      subtitle={exerciseId ? subtitle : t('stats.bodyweightSub')}
      onBack={onBack}
      backLabel={t('common.back')}
    />
  );
  const loaded = exerciseId ? sessions !== null : bodyweights !== null;

  async function changeBodyweight(change: (week: string) => Promise<unknown>) {
    if (!editingWeek) return;
    try {
      await change(editingWeek);
      setEditingWeek(null);
      setVersion((v) => v + 1);
    } catch {
      await dialog({ title: t('common.saveFailed'), confirmLabel: t('common.ok') });
    }
  }

  const points = inRange(allPoints, range, now);
  const isReps = metric === 'reps';
  const display = (kg: number) => formatNumber(toDisplayWeight(kg, unit), 1);
  const axis = (v: number) =>
    isReps
      ? formatNumber(v, 0)
      : metric === 'volume'
        ? formatNumber(toDisplayWeight(v, unit), 0)
        : display(v);
  const valueText = (v: number) =>
    isReps
      ? t('common.repCount', { count: Math.round(v) })
      : metric === 'volume'
        ? formatVolume(v, unit)
        : formatWeight(v, unit);
  const change = changeOver(allPoints, 28);
  const latest = allPoints.at(-1)?.value ?? null;
  const metricLabel = !exerciseId
    ? t('stats.current')
    : {
        topSet: t('stats.topSet'),
        allSets: t('stats.e1rm'),
        volume: t('stats.volume'),
        reps: t('stats.mostReps'),
      }[metric ?? 'allSets'];
  const repsText = (count: number) => t('common.repCount', { count });

  // Hero: big latest number, its unit, and the 4-week change in a pill.
  let heroNumber = DASH;
  let heroUnit = '';
  if (latest !== null) {
    if (isReps) heroNumber = formatNumber(latest, 0);
    else if (metric === 'volume') {
      [heroNumber, heroUnit] = formatVolume(latest, unit).split(' ') as [string, string];
    } else {
      heroNumber = display(latest);
      heroUnit = unit;
    }
  }
  const changeLabel =
    change === null
      ? null
      : t('stats.changeIn4w', {
          change: `${change > 0 ? '+' : ''}${isReps ? formatNumber(change, 0) : `${display(change)} ${unit}`}`,
        });

  const s = exerciseId ? summarizeExercise(sessions ?? []) : null;
  const bestSession =
    s?.bestSet && sessions ? sessions.find((x) => x.sets.includes(s.bestSet!)) : undefined;
  const lastSession = sessions?.at(-1);
  const lastWorking = lastSession ? workingSets(lastSession.sets) : [];
  const lastVolume = lastSession ? sessionVolume(lastSession.sets) : null;
  const nextKg =
    settings.weightSuggestions && lastSession
      ? readyForMoreKg(lastSession.sets, settings.suggestAtReps)
      : null;
  const bw = !exerciseId ? summarizeBodyweight(allPoints) : null;

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={{ flex: 1 }}>
      {header}
      {loaded ? (
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 14 }}>
          <View>
            <AppText variant="label">{metricLabel.toUpperCase()}</AppText>
            <View
              style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}
            >
              <AppText style={{ fontSize: 64, lineHeight: 76, fontWeight: '700' }}>
                {heroNumber}
              </AppText>
              {heroUnit ? (
                <AppText variant="muted" style={{ fontSize: 22 }}>
                  {heroUnit}
                </AppText>
              ) : null}
              {changeLabel ? (
                <View
                  style={{
                    alignSelf: 'center',
                    paddingHorizontal: 12,
                    paddingVertical: 5,
                    borderRadius: theme.radius.pill,
                    backgroundColor:
                      change! < 0 ? theme.colors.primaryTint : theme.colors.accentTint,
                  }}
                >
                  <AppText
                    style={{
                      fontWeight: '700',
                      color: change! < 0 ? theme.colors.danger : theme.colors.accent,
                    }}
                  >
                    {changeLabel}
                  </AppText>
                </View>
              ) : null}
            </View>
          </View>

          {metric && metric !== 'reps' ? (
            <SegmentedControl<Metric>
              accessibilityLabel={t('stats.metric')}
              value={metric}
              onChange={setMetric}
              options={[
                { value: 'topSet', label: t('stats.topSet') },
                { value: 'allSets', label: t('stats.e1rm') },
                { value: 'volume', label: t('stats.volume') },
              ]}
            />
          ) : null}

          <View
            style={{
              padding: 16,
              paddingTop: 20,
              borderRadius: theme.radius.lg,
              backgroundColor: theme.colors.surface,
            }}
          >
            {points.length === 0 ? (
              <AppText variant="muted" style={{ paddingVertical: 64, textAlign: 'center' }}>
                {t('stats.noChartData')}
              </AppText>
            ) : (
              <LineChart
                points={points.map((p) => ({ x: p.t, y: p.value }))}
                formatX={(x) => formatShortDate(new Date(x), i18n.language)}
                formatY={axis}
                accessibilityLabel={t('stats.chartLabel', {
                  count: points.length,
                  latest: valueText(points[points.length - 1]!.value),
                })}
              />
            )}
          </View>

          <RangeControl quiet value={range} onChange={setRange} />

          {s ? (
            <TileGrid>
              <StatTile
                columns={3}
                label={t('stats.bestSet')}
                value={s.bestSet ? formatSetCompact(s.bestSet, unit, repsText) : null}
                sub={
                  bestSession
                    ? formatShortDate(new Date(bestSession.startedAt), i18n.language)
                    : null
                }
              />
              <StatTile
                columns={3}
                label={t('stats.sessions')}
                value={String(s.sessions)}
                sub={
                  s.lastAt === null
                    ? null
                    : t('stats.lastOn', {
                        date: formatShortDate(new Date(s.lastAt), i18n.language),
                      })
                }
              />
              <StatTile
                columns={3}
                label={t('stats.volume')}
                value={lastVolume === null ? null : formatVolume(lastVolume, unit)}
                sub={lastVolume === null ? null : t('stats.lastSessionLower')}
              />
            </TileGrid>
          ) : null}

          {lastSession && lastWorking.length > 0 ? (
            <View
              style={{
                padding: 16,
                gap: 12,
                borderRadius: theme.radius.lg,
                backgroundColor: theme.colors.surface,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <AppText variant="label" style={{ flex: 1 }}>
                  {t('stats.lastSessionOn', {
                    date: formatShortDate(new Date(lastSession.startedAt), i18n.language),
                  }).toUpperCase()}
                </AppText>
                <AppText
                  accessibilityRole="button"
                  onPress={() => onOpenWorkout(lastSession.workoutId)}
                  suppressHighlighting
                  style={{ color: theme.colors.accent, fontWeight: '700', paddingVertical: 4 }}
                >
                  {t('stats.seeAll')}
                </AppText>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {lastWorking.map((set) => (
                  <View
                    key={set.id}
                    style={{
                      flexGrow: 1,
                      flexBasis: '30%',
                      minHeight: 44,
                      paddingHorizontal: 8,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: theme.radius.md - 4,
                      backgroundColor: theme.colors.raised,
                    }}
                  >
                    <AppText style={{ fontWeight: '700', fontSize: 16 }}>
                      {formatSetCompact(set, unit, repsText)}
                    </AppText>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {nextKg !== null ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                padding: 16,
                paddingHorizontal: 18,
                borderRadius: theme.radius.lg,
                borderWidth: 1,
                borderColor: theme.colors.primaryDim,
                backgroundColor: theme.colors.primaryTint,
              }}
            >
              <Icon name="arrowUp" size={24} color={theme.colors.primary} strokeWidth={2.4} />
              <View style={{ flex: 1 }}>
                <AppText style={{ fontWeight: '700', fontSize: 18 }}>
                  {t('stats.nextTime', {
                    weight: `${formatNumber(toDisplayWeight(nextKg, unit) + STEP[unit], 2)} ${unit}`,
                    reps: settings.suggestAtReps,
                  })}
                </AppText>
                <AppText variant="muted">
                  {t('stats.nextTimeWhy', { count: settings.suggestAtReps })}
                </AppText>
              </View>
            </View>
          ) : null}

          {bw ? (
            <>
              <TileGrid>
                <StatTile
                  label={t('stats.lowest')}
                  value={bw.lowest === null ? null : `${display(bw.lowest)} ${unit}`}
                />
                <StatTile
                  label={t('stats.highest')}
                  value={bw.highest === null ? null : `${display(bw.highest)} ${unit}`}
                />
              </TileGrid>
              <Button
                icon="plus"
                variant="secondary"
                label={t('stats.logBodyweight')}
                onPress={() => {
                  setDialogKey((k) => k + 1);
                  setEditingWeek(weekStartKey(new Date()));
                }}
              />
            </>
          ) : null}
        </ScrollView>
      ) : null}
      <BodyweightDialog
        key={dialogKey}
        weekStart={editingWeek}
        currentKg={
          editingWeek
            ? (bodyweights?.find((b) => b.weekStart === editingWeek)?.weightKg ?? null)
            : null
        }
        unit={unit}
        onSave={(value) =>
          void changeBodyweight((week) =>
            createBodyweightRepository(db).set(week, fromDisplayWeight(value, unit)),
          )
        }
        onRemove={() =>
          void changeBodyweight((week) => createBodyweightRepository(db).remove(week))
        }
        onCancel={() => setEditingWeek(null)}
      />
    </SafeAreaView>
  );
}
