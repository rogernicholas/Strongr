import type { NavigationProp } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  calendarDaysBetween,
  formatDayDate,
  localDateKey,
  parseDateKey,
  weekStartKey,
} from '@/core/dates';
import { useDb, type Db } from '@/core/db';
import { formatSetShort, formatWeight } from '@/core/format';
import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { useTheme } from '@/core/theme';
import { workoutLengthMs } from '@/core/training';
import {
  createExerciseRepository,
  createRoutineRepository,
  createWorkoutRepository,
  type Routine,
} from '@/data';
import { BackupReminder } from '@/features/backup';
import { estimateMinutes, lastSession, nextRoutine, type LastSession } from '@/features/templates';
import { AppText, Button, Card, DayDot, LinkButton } from '@/ui';

import type { RootStackParamList } from './navigation';

interface Props {
  navigation: NavigationProp<RootStackParamList>;
  /** Changes whenever the main screen regains focus. */
  reloadToken: number;
  /** Shows the Calendar page (tap on This week). */
  onOpenCalendar(): void;
}

interface NextExercise {
  id: string;
  name: string;
  last: LastSession | null;
}

interface HomeData {
  activeWorkoutId: string | null;
  /** The workout in progress: its routine name (if any) and sets logged so far. */
  activeName: string | null;
  activeSets: number;
  lastTrainedAt: number | null;
  next: Routine | null;
  /** 1-based place of the next routine in the routine list, and how many there are. */
  day: number;
  routineCount: number;
  nextExercises: NextExercise[];
  /** Average length of the next routine's latest sessions. */
  minutes: number | null;
  /** Days this week (local "YYYY-MM-DD") with a finished workout. */
  trainedDays: Set<string>;
}

const DAY = 24 * 60 * 60 * 1000;
/** How far back the time estimate looks for sessions of the next routine. */
const ESTIMATE_DAYS = 120;

async function loadHome(db: Db, now: Date): Promise<HomeData> {
  const workouts = createWorkoutRepository(db);
  const monday = parseDateKey(weekStartKey(now));
  const [activeWorkoutId, latest, routines, exercises, recent] = await Promise.all([
    workouts.findActive(),
    workouts.latestFinished(),
    createRoutineRepository(db).list(),
    createExerciseRepository(db).list(),
    workouts.listFinished(Math.min(monday.getTime(), now.getTime() - ESTIMATE_DAYS * DAY)),
  ]);
  const active = activeWorkoutId ? await workouts.get(activeWorkoutId) : null;
  const next = nextRoutine(routines, latest?.templateId ?? null);
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const nextExercises = await Promise.all(
    (next?.exerciseIds ?? []).flatMap((id) => {
      const name = names.get(id);
      if (name === undefined) return [];
      // No workout has an empty id, so this finds the latest session of the exercise.
      return [
        workouts.previousSets(id, '').then((sets) => ({ id, name, last: lastSession(sets) })),
      ];
    }),
  );
  const lengths = recent
    .filter((w) => next && w.templateId === next.id)
    .flatMap(
      (w) =>
        workoutLengthMs(
          w,
          w.exercises.flatMap((e) => e.sets),
        ) ?? [],
    );
  const trainedDays = new Set(
    recent
      .filter((w) => w.startedAt >= monday.getTime() && w.exercises.some((e) => e.sets.length))
      .map((w) => localDateKey(new Date(w.startedAt))),
  );
  return {
    activeWorkoutId,
    activeName: active?.name ?? null,
    activeSets: active?.exercises.reduce((n, e) => n + e.sets.length, 0) ?? 0,
    lastTrainedAt: latest?.startedAt ?? null,
    next,
    day: next ? routines.indexOf(next) + 1 : 0,
    routineCount: routines.length,
    nextExercises,
    minutes: estimateMinutes(lengths),
    trainedDays,
  };
}

/** Monday-first one-letter weekday names, e.g. ["M", "T", …]. */
function weekdayLetters(language: string): string[] {
  const fmt = new Intl.DateTimeFormat(language, { weekday: 'narrow' });
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 9, 12 + i)));
}

/** First page of the main pager: this week, what's next, and one start button. */
export function HomePage({ navigation, reloadToken, onOpenCalendar }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const db = useDb();
  const { settings } = useSettings();
  const unit = settings.weightUnit;
  const [home, setHome] = useState<HomeData | null>(null);
  // A quick double tap must not start two workouts.
  const starting = useRef(false);
  const today = new Date();
  const todayKey = localDateKey(today);

  useEffect(() => {
    let active = true;
    void loadHome(db, new Date()).then((data) => active && setHome(data));
    return () => {
      active = false;
    };
  }, [db, reloadToken]);

  async function startNext(routine: Routine) {
    if (starting.current) return;
    starting.current = true;
    try {
      const workoutId = await createWorkoutRepository(db).start({
        exerciseIds: routine.exerciseIds,
        templateId: routine.id,
        name: routine.name,
      });
      navigation.navigate('LogWorkout', { workoutId, title: routine.name });
    } finally {
      starting.current = false;
    }
  }

  const lastAt = home?.lastTrainedAt ?? null;
  const days = lastAt === null ? null : calendarDaysBetween(new Date(lastAt), today);
  const lastTrained =
    days === null
      ? null
      : days === 0
        ? t('home.agoToday')
        : days === 1
          ? t('home.agoYesterday')
          : t('home.agoDays', { count: days });
  const done = home?.trainedDays.size ?? 0;
  const goal = home?.routineCount ?? 0;
  const weekStatus = [
    goal > 0 && done <= goal
      ? t('home.weekDone', { done, goal })
      : t('home.weekCount', { count: done }),
    lastTrained,
  ]
    .filter(Boolean)
    .join(' · ');
  const activeWorkoutId = home?.activeWorkoutId ?? null;
  const next = activeWorkoutId || !home?.next?.exerciseIds.length ? null : home.next;
  const totalSets = home?.nextExercises.reduce((n, e) => n + (e.last?.sets ?? 0), 0) ?? 0;
  const monday = parseDateKey(weekStartKey(today));
  const letters = weekdayLetters(i18n.language);

  const lastText = (last: LastSession | null): { left: string; right: string } | null => {
    if (!last) return null;
    if (last.reps !== null) {
      return {
        left: `${last.sets} × ${last.reps}`,
        right: last.topKg === null ? '' : formatWeight(last.topKg, unit),
      };
    }
    return {
      left: t('logging.setCount', { count: last.sets }),
      right: formatSetShort(last.first, unit, (count) => t('common.repCount', { count })),
    };
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: theme.colors.background }}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          padding: theme.spacing(5),
          paddingTop: theme.spacing(4),
          paddingBottom: 0,
          gap: theme.spacing(3),
        }}
      >
        <View>
          <AppText variant="logo" style={{ fontSize: 48, lineHeight: 56 }}>
            {t('app.name')}
            <Text style={{ color: theme.colors.primary }}>.</Text>
          </AppText>
          <AppText variant="muted" style={{ fontSize: 15 }}>
            {formatDayDate(today, i18n.language)}
          </AppText>
        </View>

        {/* Nothing until loaded, so a wrong button never flashes up under a thumb. */}
        <View
          pointerEvents={home ? 'auto' : 'none'}
          style={{ gap: theme.spacing(3), opacity: home ? 1 : 0 }}
        >
          <Card accessibilityLabel={t('home.thisWeek')} onPress={onOpenCalendar}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <AppText style={{ fontWeight: '600' }}>{t('home.thisWeek')}</AppText>
              <AppText variant="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
                {weekStatus}
              </AppText>
            </View>
            <View style={{ flexDirection: 'row', marginTop: theme.spacing(2) }}>
              {letters.map((letter, i) => {
                const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
                const key = localDateKey(day);
                const isToday = key === todayKey;
                const trained = home?.trainedDays.has(key) ?? false;
                return (
                  <View
                    key={key}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      gap: 5,
                      paddingVertical: 6,
                      marginHorizontal: 2,
                      borderRadius: theme.radius.md,
                      borderWidth: 2,
                      borderColor: isToday ? theme.colors.accent : 'transparent',
                    }}
                  >
                    <AppText
                      variant="label"
                      style={{ color: isToday ? theme.colors.accent : theme.colors.textMuted }}
                    >
                      {letter}
                    </AppText>
                    <AppText
                      style={{
                        fontSize: 17,
                        fontWeight: '700',
                        color: isToday ? theme.colors.accent : theme.colors.text,
                      }}
                    >
                      {day.getDate()}
                    </AppText>
                    <DayDot
                      marginTop={0}
                      color={
                        trained
                          ? theme.colors.primary
                          : isToday
                            ? theme.colors.accent
                            : theme.colors.subtle
                      }
                    />
                  </View>
                );
              })}
            </View>
          </Card>

          {activeWorkoutId ? (
            <>
              <Card outline={theme.colors.accentDim}>
                <AppText variant="label">{t('home.inProgress').toUpperCase()}</AppText>
                <AppText
                  variant="display"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{ fontSize: 40, lineHeight: 50, color: theme.colors.accent }}
                >
                  {home?.activeName ?? t('logging.title')}
                </AppText>
                <AppText variant="muted">
                  {t('home.resumeSets', { count: home?.activeSets ?? 0 })}
                </AppText>
              </Card>
              <Button
                large
                icon="play"
                label={t('home.resume')}
                onPress={() => navigation.navigate('LogWorkout', { workoutId: activeWorkoutId })}
              />
            </>
          ) : next && home ? (
            <>
              <Card outline={theme.colors.accentDim}>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <AppText variant="label">
                      {(home.routineCount > 1
                        ? t('home.nextUpDay', { day: home.day, total: home.routineCount })
                        : t('home.nextUp')
                      ).toUpperCase()}
                    </AppText>
                    <AppText
                      variant="display"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={{ fontSize: 40, lineHeight: 50, color: theme.colors.accent }}
                    >
                      {next.name}
                    </AppText>
                  </View>
                  {home.minutes !== null || totalSets > 0 ? (
                    <View style={{ alignItems: 'flex-end', paddingTop: 2 }}>
                      {home.minutes !== null ? (
                        <AppText style={{ fontSize: 18, fontWeight: '700' }}>
                          {t('home.aboutMinutes', { count: home.minutes })}
                        </AppText>
                      ) : null}
                      {totalSets > 0 ? (
                        <AppText variant="muted">
                          {t('logging.setCount', { count: totalSets })}
                        </AppText>
                      ) : null}
                    </View>
                  ) : null}
                </View>
                <View style={{ marginTop: theme.spacing(2) }}>
                  {home.nextExercises.map((e, i) => {
                    const last = lastText(e.last);
                    return (
                      <View
                        key={`${e.id}-${i}`}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          minHeight: 40,
                          paddingVertical: 4,
                          borderTopWidth: i === 0 ? 0 : 1,
                          borderColor: theme.colors.subtle,
                        }}
                      >
                        <View
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 8,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: theme.colors.raised,
                          }}
                        >
                          <AppText variant="muted" style={{ fontSize: 13, fontWeight: '600' }}>
                            {i + 1}
                          </AppText>
                        </View>
                        <AppText numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>
                          {e.name}
                        </AppText>
                        {last ? (
                          <>
                            <AppText variant="muted">{last.left}</AppText>
                            {last.right ? (
                              <AppText
                                style={{ fontWeight: '700', minWidth: 52, textAlign: 'right' }}
                              >
                                {last.right}
                              </AppText>
                            ) : null}
                          </>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              </Card>
              <Button
                large
                icon="play"
                label={t('home.start', { name: next.name })}
                onPress={() => void startNext(next)}
              />
            </>
          ) : (
            <Button
              large
              icon="plus"
              label={t('home.newWorkout')}
              onPress={() => navigation.navigate('PickExercises', {})}
            />
          )}
          <View style={{ flexDirection: 'row', gap: theme.spacing(3) }}>
            {next ? (
              <View style={{ flex: 1 }}>
                <Button
                  icon="plus"
                  label={t('home.newWorkout')}
                  variant="secondary"
                  onPress={() => navigation.navigate('PickExercises', {})}
                />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Button
                icon="list"
                label={t('home.myRoutines')}
                variant="secondary"
                onPress={() => navigation.navigate('Routines')}
              />
            </View>
          </View>
        </View>

        <View style={{ flex: 1 }} />
        <BackupReminder reloadToken={reloadToken} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
          <LinkButton label={t('home.settings')} onPress={() => navigation.navigate('Settings')} />
          <LinkButton label={t('home.about')} onPress={() => navigation.navigate('About')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
