import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import {
  formatDayDate,
  formatLongDate,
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
import { formatWeight } from '@/core/format';
import { useFormatSet } from '@/core/useFormatSet';
import { formatNumber, fromDisplayWeight, toDisplayWeight } from '@/core/units';
import { createBodyweightRepository, createWorkoutRepository, type Workout } from '@/data';
import { AppText, BodyweightDialog, DayDot, IconButton, Screen, useDialog } from '@/ui';

import { summarizeWorkoutCard } from './workoutCard';

/** Monday-first one-letter weekday names, e.g. ["M", …, "S"]. */
function weekdayNames(language: string): string[] {
  const fmt = new Intl.DateTimeFormat(language, { weekday: 'narrow' });
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 9, 12 + i)));
}

interface Props {
  /** Shown at the right of the selected day's heading, e.g. the export link. */
  action?: ReactNode;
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
const DAY_CELL = 46;

export function Calendar({ action, reloadToken, top, onChanged, onOpenWorkout }: Props) {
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
  const [bodyweightList, setBodyweightList] = useState<{ weekStart: string; weightKg: number }[]>(
    [],
  );
  const bodyweights = useMemo(
    () => new Map(bodyweightList.map((b) => [b.weekStart, b.weightKg])),
    [bodyweightList],
  );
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
      .then((list) => active && setBodyweightList(list));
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
    <IconButton
      icon={delta < 0 ? 'chevronLeft' : 'chevronRight'}
      accessibilityLabel={label}
      onPress={() => shiftMonth(delta)}
    />
  );

  function weekCell(week: (Date | null)[]) {
    const firstDay = week.find((d): d is Date => d !== null);
    if (!firstDay) return <View style={{ width: WEEK_CELL }} />;
    const weekStart = weekStartKey(firstDay);
    const kg = bodyweights.get(weekStart);
    // Weeks that haven't started yet get no cell; there is nothing to weigh in for.
    if (kg === undefined && weekStart > weekStartKey(today)) {
      return <View style={{ width: WEEK_CELL, marginLeft: 4 }} />;
    }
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
          height: 38,
          marginLeft: 4,
          borderRadius: theme.radius.sm,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: kg === undefined ? 1 : 0,
          borderStyle: 'dashed',
          borderColor: theme.colors.subtle,
          backgroundColor: kg === undefined ? theme.colors.well : theme.colors.raised,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <AppText
          style={{
            fontSize: kg === undefined ? 18 : 13,
            fontWeight: '600',
            color: kg === undefined ? theme.colors.accent : theme.colors.text,
          }}
        >
          {kg === undefined ? '+' : formatNumber(toDisplayWeight(kg, unit), 1)}
        </AppText>
      </Pressable>
    );
  }

  return (
    <Screen top={top}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          marginTop: 8,
          marginBottom: 8,
        }}
      >
        <View style={{ flex: 1 }}>
          <AppText variant="display" accessibilityRole="header" numberOfLines={1}>
            {new Intl.DateTimeFormat(i18n.language, {
              month: 'long',
              ...(month.year === today.getFullYear() ? {} : { year: 'numeric' }),
            }).format(new Date(month.year, month.month, 1))}
          </AppText>
          <AppText variant="muted" style={{ fontSize: 15 }}>
            {t('history.monthCount', { count: workouts.length })}
          </AppText>
        </View>
        {arrow(-1, t('history.previousMonth'))}
        {arrow(1, t('history.nextMonth'))}
      </View>

      <View
        style={{
          padding: 12,
          paddingTop: 16,
          borderRadius: theme.radius.lg,
          backgroundColor: theme.colors.surface,
        }}
      >
        <View style={{ flexDirection: 'row', marginBottom: 6 }}>
          {weekdays.map((name, i) => (
            <AppText key={i} variant="label" style={{ flex: 1, textAlign: 'center' }}>
              {name}
            </AppText>
          ))}
          <AppText variant="label" style={{ width: WEEK_CELL + 4, textAlign: 'center' }}>
            {unit.toUpperCase()}
          </AppText>
        </View>
        {monthGrid(month.year, month.month).map((week, wi) => (
          <View key={wi} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {week.map((day, di) => {
              if (!day) return <View key={di} style={{ flex: 1, height: DAY_CELL }} />;
              const key = localDateKey(day);
              const isSelected = key === selected;
              const hasWorkout = byDay.has(key);
              const future = key > todayKey;
              return (
                <Pressable
                  key={di}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={formatLongDate(day, i18n.language)}
                  onPress={() => setSelected(key)}
                  style={{
                    flex: 1,
                    height: DAY_CELL,
                    margin: 2,
                    borderRadius: theme.radius.md,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isSelected ? theme.colors.accent : 'transparent',
                    borderWidth: key === todayKey && !isSelected ? 2 : 0,
                    borderColor: theme.colors.accent,
                  }}
                >
                  <AppText
                    style={{
                      fontSize: 16,
                      fontWeight: isSelected || key === todayKey ? '700' : '400',
                      color: isSelected
                        ? theme.colors.onAccent
                        : future
                          ? theme.colors.textMuted
                          : theme.colors.text,
                      opacity: future && !isSelected ? 0.6 : 1,
                    }}
                  >
                    {day.getDate()}
                  </AppText>
                  <DayDot
                    color={
                      hasWorkout
                        ? isSelected
                          ? theme.colors.onAccent
                          : theme.colors.primary
                        : null
                    }
                  />
                </Pressable>
              );
            })}
            {weekCell(week)}
          </View>
        ))}
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 4,
        }}
      >
        <AppText variant="label" style={{ flex: 1 }}>
          {formatDayDate(parseDateKey(selected), i18n.language).toUpperCase()}
        </AppText>
        {action}
      </View>
      {dayWorkouts.length === 0 ? (
        <AppText variant="muted">{t('history.restDay')}</AppText>
      ) : (
        dayWorkouts.map((workout) => {
          const card = summarizeWorkoutCard(workout, bodyweightList);
          const meta = [
            card.minutes === null ? null : t('done.minutes', { count: card.minutes }),
            t('logging.setCount', { count: card.workingSets }),
            card.kcal === null ? null : t('stats.kcal', { value: card.kcal }),
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <Pressable
              key={workout.id}
              accessibilityRole="button"
              accessibilityLabel={workout.name ?? t('logging.editTitle')}
              onPress={onOpenWorkout ? () => onOpenWorkout(workout) : undefined}
              onLongPress={() => void confirmDelete(workout)}
              style={({ pressed }) => ({
                padding: 16,
                paddingLeft: 18,
                gap: 6,
                borderRadius: theme.radius.lg,
                borderLeftWidth: 4,
                borderColor: theme.colors.accent,
                backgroundColor: pressed ? theme.colors.raised : theme.colors.surface,
              })}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 2,
                }}
              >
                <AppText
                  variant="display"
                  accessibilityRole="header"
                  numberOfLines={1}
                  style={{
                    fontSize: 26,
                    lineHeight: 34,
                    color: theme.colors.accent,
                    flexShrink: 1,
                  }}
                >
                  {workout.name ?? t('logging.title')}
                </AppText>
                <AppText variant="muted">{meta}</AppText>
              </View>
              {card.rows.map((row) => (
                <View
                  key={row.id}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 26 }}
                >
                  <AppText numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>
                    {row.name}
                  </AppText>
                  {row.reps ? (
                    <AppText variant="muted" style={{ fontSize: 15 }}>
                      {row.reps.join(' · ')}
                    </AppText>
                  ) : (
                    <AppText variant="muted" style={{ fontSize: 15, flexShrink: 1 }}>
                      {row.other.map(formatSet).join(', ')}
                    </AppText>
                  )}
                  {row.topKg !== null ? (
                    <AppText style={{ fontWeight: '700', minWidth: 64, textAlign: 'right' }}>
                      {formatWeight(row.topKg, unit)}
                    </AppText>
                  ) : null}
                </View>
              ))}
              <AppText variant="muted" style={{ marginTop: 4, fontSize: 13 }}>
                {t('history.longPressHint')}
              </AppText>
            </Pressable>
          );
        })
      )}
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
