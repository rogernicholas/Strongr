import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import {
  formatLongDate,
  formatMonth,
  localDateKey,
  monthGrid,
  monthRange,
  parseDateKey,
  weekStartKey,
} from '@/core/dates';
import { useDb } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { useTheme } from '@/core/theme';
import { useFormatSet } from '@/core/useFormatSet';
import { formatNumber, fromDisplayWeight, toDisplayWeight } from '@/core/units';
import { createBodyweightRepository, createWorkoutRepository, type Workout } from '@/data';
import { AppText, BodyweightDialog, Card, Screen, useDialog } from '@/ui';

/** Workout-day dot: a small square with the logo dot's corner rounding (about 30%). */
const DOT = 8;
const DOT_RADIUS = 2.4;

/** Monday-first short weekday names, e.g. ["Mon", …, "Sun"]. */
function weekdayNames(language: string): string[] {
  const fmt = new Intl.DateTimeFormat(language, { weekday: 'short' });
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 9, 12 + i)));
}

interface Props {
  /** Shown under the day's workouts, e.g. the export link. */
  footer?: ReactNode;
  /** Change this to reload, e.g. when the screen regains focus. */
  reloadToken?: number;
  /** Pad for the status bar; for use without a header. */
  top?: boolean;
  /** Called after a workout or bodyweight was changed here, so other pages can refresh. */
  onChanged?(): void;
  /** Tap on a logged workout, to edit it. */
  onOpenWorkout?(workout: Workout): void;
}

const WEEK_CELL = 48;

export function Calendar({ footer, reloadToken, top, onChanged, onOpenWorkout }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const dialog = useDialog();
  const db = useDb();
  const { settings } = useSettings();
  const formatSet = useFormatSet();
  const today = new Date();
  const [month, setMonth] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState(localDateKey(today));
  // The calendar stays mounted in the pager; jump back to today once the date rolls over.
  const [openedOn, setOpenedOn] = useState(localDateKey(today));
  if (localDateKey(today) !== openedOn) {
    setOpenedOn(localDateKey(today));
    setMonth({ year: today.getFullYear(), month: today.getMonth() });
    setSelected(localDateKey(today));
  }
  const weekdays = useMemo(() => weekdayNames(i18n.language), [i18n.language]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [version, setVersion] = useState(0);
  const [bodyweightVersion, setBodyweightVersion] = useState(0);
  const [bodyweights, setBodyweights] = useState<Map<string, number>>(new Map());
  const [editingWeek, setEditingWeek] = useState<string | null>(null);
  // Bumped on open so the dialog remounts with fresh text but still fades out on close.
  const [dialogKey, setDialogKey] = useState(0);
  const unit = settings.weightUnit;

  useEffect(() => {
    let active = true;
    const { from, to } = monthRange(month.year, month.month);
    void createWorkoutRepository(db)
      .listFinished(from, to)
      .then((w) => active && setWorkouts(w));
    return () => {
      active = false;
    };
  }, [db, month, version, reloadToken]);

  useEffect(() => {
    let active = true;
    void createBodyweightRepository(db)
      .list()
      .then(
        (list) => active && setBodyweights(new Map(list.map((b) => [b.weekStart, b.weightKg]))),
      );
    return () => {
      active = false;
    };
  }, [db, bodyweightVersion, reloadToken]);

  async function changeBodyweight(change: (week: string) => Promise<unknown>) {
    if (!editingWeek) return;
    try {
      await change(editingWeek);
      setEditingWeek(null);
      setBodyweightVersion((v) => v + 1);
      onChanged?.();
    } catch {
      await dialog({ title: t('common.saveFailed'), confirmLabel: t('common.ok') });
    }
  }

  const byDay = useMemo(() => {
    const map = new Map<string, Workout[]>();
    for (const w of workouts) {
      const key = localDateKey(new Date(w.startedAt));
      map.set(key, [...(map.get(key) ?? []), w]);
    }
    return map;
  }, [workouts]);

  const shiftMonth = (delta: number) =>
    setMonth(({ year, month: m }) => {
      const d = new Date(year, m + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  async function confirmDelete(workout: Workout) {
    const ok = await dialog({
      title: t('history.deleteTitle'),
      message: t('history.deleteBody'),
      confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    await createWorkoutRepository(db).remove(workout.id);
    setVersion((v) => v + 1);
    onChanged?.();
  }

  const todayKey = localDateKey(today);
  const dayWorkouts = byDay.get(selected) ?? [];
  const arrow = (delta: number, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => shiftMonth(delta)}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <AppText style={{ fontSize: 24 }}>{delta < 0 ? '‹' : '›'}</AppText>
    </Pressable>
  );

  function weekCell(week: (Date | null)[]) {
    const firstDay = week.find((d): d is Date => d !== null);
    if (!firstDay) return <View style={{ width: WEEK_CELL }} />;
    const weekStart = weekStartKey(firstDay);
    const kg = bodyweights.get(weekStart);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('history.bodyweightTitle')}
        onPress={() => {
          setDialogKey((k) => k + 1);
          setEditingWeek(weekStart);
        }}
        style={({ pressed }) => ({
          width: WEEK_CELL,
          height: 40,
          marginLeft: 4,
          borderRadius: theme.radius.sm,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <AppText
          style={{
            fontSize: 13,
            color: kg === undefined ? theme.colors.textMuted : theme.colors.text,
          }}
        >
          {kg === undefined ? '+' : formatNumber(toDisplayWeight(kg, unit), 1)}
        </AppText>
      </Pressable>
    );
  }

  return (
    <Screen top={top}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {arrow(-1, t('history.previousMonth'))}
        <AppText variant="heading">
          {formatMonth(new Date(month.year, month.month, 1), i18n.language)}
        </AppText>
        {arrow(1, t('history.nextMonth'))}
      </View>

      <View>
        <View style={{ flexDirection: 'row' }}>
          {weekdays.map((name) => (
            <AppText key={name} variant="label" style={{ flex: 1, textAlign: 'center' }}>
              {name}
            </AppText>
          ))}
          <AppText variant="label" style={{ width: WEEK_CELL, textAlign: 'center' }}>
            {unit}
          </AppText>
        </View>
        {monthGrid(month.year, month.month).map((week, wi) => (
          <View key={wi} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {week.map((day, di) => {
              if (!day) return <View key={di} style={{ flex: 1, height: 48 }} />;
              const key = localDateKey(day);
              const isSelected = key === selected;
              const hasWorkout = byDay.has(key);
              return (
                <Pressable
                  key={di}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={formatLongDate(day, i18n.language)}
                  onPress={() => setSelected(key)}
                  style={{
                    flex: 1,
                    height: 48,
                    margin: 1,
                    borderRadius: theme.radius.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected ? theme.colors.accent : 'transparent',
                    borderWidth: key === todayKey ? 1 : 0,
                    borderColor: theme.colors.accent,
                  }}
                >
                  <AppText
                    style={{ color: isSelected ? theme.colors.onAccent : theme.colors.text }}
                  >
                    {day.getDate()}
                  </AppText>
                  {/* Drawn with SVG so the rounded corners show on every phone; a View's
                      small border radius came out square on Android. */}
                  <Svg width={DOT} height={DOT} style={{ marginTop: 2 }}>
                    {hasWorkout ? (
                      <Rect
                        width={DOT}
                        height={DOT}
                        rx={DOT_RADIUS}
                        fill={isSelected ? theme.colors.onAccent : theme.colors.primary}
                      />
                    ) : null}
                  </Svg>
                </Pressable>
              );
            })}
            {weekCell(week)}
          </View>
        ))}
      </View>

      <AppText variant="label">
        {formatLongDate(parseDateKey(selected), i18n.language).toUpperCase()}
      </AppText>
      {dayWorkouts.length === 0 ? (
        <AppText variant="muted">{t('history.restDay')}</AppText>
      ) : (
        dayWorkouts.map((workout) => (
          <Card
            key={workout.id}
            accessibilityLabel={workout.name ?? t('logging.editTitle')}
            onPress={onOpenWorkout ? () => onOpenWorkout(workout) : undefined}
            onLongPress={() => void confirmDelete(workout)}
          >
            <AppText
              accessibilityRole="header"
              style={{
                fontSize: 22,
                lineHeight: 28,
                fontWeight: '700',
                color: theme.colors.accent,
                marginBottom: 10,
              }}
            >
              {workout.name ?? t('logging.title')}
            </AppText>
            <View style={{ gap: 8 }}>
              {workout.exercises
                .filter((e) => e.sets.length > 0)
                .map((e) => (
                  <AppText key={e.id} style={{ lineHeight: 23 }}>
                    <AppText style={{ fontWeight: '600' }}>{e.exerciseName}</AppText>
                    {'  '}
                    {e.sets.map(formatSet).join(', ')}
                  </AppText>
                ))}
            </View>
            <AppText variant="muted" style={{ marginTop: 8 }}>
              {t('history.longPressHint')}
            </AppText>
          </Card>
        ))
      )}
      {footer}
      <BodyweightDialog
        key={dialogKey}
        weekStart={editingWeek}
        currentKg={editingWeek ? (bodyweights.get(editingWeek) ?? null) : null}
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
    </Screen>
  );
}
