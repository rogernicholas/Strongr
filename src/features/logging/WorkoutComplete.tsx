import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { weekStartKey } from '@/core/dates';
import { useDb, type Db } from '@/core/db';
import { useTranslation } from '@/core/i18n';
import { useSettings } from '@/core/settings';
import { formatVolume } from '@/core/format';
import { fonts, useTheme } from '@/core/theme';
import { bodyweightFor } from '@/core/training';
import { formatNumber } from '@/core/units';
import {
  createBodyweightRepository,
  createWorkoutRepository,
  type LoggedSet,
  type Workout,
} from '@/data';
import { AppText, Button, Icon } from '@/ui';

import { suggestWeightIncreases, type WeightSuggestion } from './weightSuggestions';
import {
  exerciseProgression,
  PHRASES,
  phraseIndex,
  summarizeWorkout,
  type ExerciseProgression,
  type WorkoutSummary,
} from './workoutSummary';

interface Props {
  workoutId: string;
  onDone(): void;
}

interface State {
  phrase: number;
  /** Routine name (or null) and start time, for the badge. */
  name: string | null;
  startedAt: number;
  summary: WorkoutSummary;
  progression: ExerciseProgression[];
  suggestions: WeightSuggestion[];
}

/** Each exercise's sets from its session before this workout. */
async function previousSessions(db: Db, w: Workout): Promise<Record<string, LoggedSet[]>> {
  const repo = createWorkoutRepository(db);
  const entries = await Promise.all(
    w.exercises.map(async (e) => [e.exerciseId, await repo.previousSets(e.exerciseId, w.id)]),
  );
  return Object.fromEntries(entries);
}

/** "Good job" screen shown after a workout is saved. */
export function WorkoutComplete({ workoutId, onDone }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const db = useDb();
  const { settings } = useSettings();
  const [state, setState] = useState<State | null>(null);
  const { weightSuggestions, suggestAtReps, weightUnit } = settings;

  useEffect(() => {
    let active = true;
    const repo = createWorkoutRepository(db);
    void (async () => {
      const [workout, count, bodyweights] = await Promise.all([
        repo.get(workoutId),
        repo.countFinished(),
        createBodyweightRepository(db).list(),
      ]);
      if (!workout) return;
      const previous = await previousSessions(db, workout);
      if (!active) return;
      const kg = bodyweightFor(bodyweights, weekStartKey(new Date(workout.startedAt)));
      setState({
        phrase: phraseIndex(count),
        name: workout.name,
        startedAt: workout.startedAt,
        summary: summarizeWorkout(workout, kg),
        progression: exerciseProgression(workout, previous),
        suggestions: weightSuggestions
          ? suggestWeightIncreases(workout, suggestAtReps, weightUnit)
          : [],
      });
    })();
    return () => {
      active = false;
    };
  }, [db, workoutId, weightSuggestions, suggestAtReps, weightUnit]);

  const changeText = (p: ExerciseProgression) => {
    if (p.first) return t('done.firstSession');
    if (p.change === null) return '–';
    const pct = formatNumber(p.change * 100, 1);
    return t('done.change', { change: p.change > 0 ? `+${pct}` : pct });
  };

  if (!state) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} />;
  }

  const { summary } = state;
  const stats = [
    {
      value: String(Math.max(1, Math.round(summary.durationMs / 60_000))),
      label: t('done.minUnit'),
    },
    { value: String(summary.workingSets), label: t('done.setsUnit') },
    {
      value: summary.volumeKg === null ? '–' : formatVolume(summary.volumeKg, weightUnit),
      label: t('done.volume'),
    },
    {
      value: summary.calories === null ? '–' : String(Math.round(summary.calories)),
      label: t('done.kcalUnit'),
    },
  ];
  const badge = [
    state.name,
    new Intl.DateTimeFormat(i18n.language, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(new Date(state.startedAt)),
  ]
    .filter(Boolean)
    .join(' · ');
  const suggestionFor = (name: string) => state.suggestions.find((x) => x.exerciseName === name);

  return (
    <SafeAreaView
      style={{ flex: 1, padding: theme.spacing(5), backgroundColor: theme.colors.background }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: theme.spacing(5) }}
      >
        <View style={{ gap: theme.spacing(4) }}>
          <View
            style={{
              alignSelf: 'flex-start',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.accentTint,
            }}
          >
            <Icon name="trophy" size={18} color={theme.colors.accent} />
            <AppText style={{ color: theme.colors.accent, fontWeight: '700' }}>{badge}</AppText>
          </View>
          <AppText
            accessibilityRole="header"
            style={{
              fontFamily: fonts.logo,
              fontSize: 50,
              lineHeight: 56,
              color: theme.colors.accent,
            }}
          >
            {t(PHRASES[state.phrase]!)}
          </AppText>
        </View>

        <View style={{ gap: 8 }}>
          <View
            style={{
              flexDirection: 'row',
              paddingVertical: 18,
              borderRadius: theme.radius.lg,
              backgroundColor: theme.colors.surface,
            }}
          >
            {stats.map((stat, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  borderLeftWidth: i === 0 ? 0 : 1,
                  borderColor: theme.colors.subtle,
                }}
              >
                <AppText style={{ fontSize: 24, fontWeight: '700' }}>{stat.value}</AppText>
                <AppText variant="muted">{stat.label}</AppText>
              </View>
            ))}
          </View>
          {summary.calories === null ? (
            <AppText variant="muted" style={{ textAlign: 'center' }}>
              {t('done.caloriesNeedBodyweight')}
            </AppText>
          ) : null}
        </View>

        {state.progression.length > 0 ? (
          <View
            style={{
              paddingHorizontal: 18,
              borderRadius: theme.radius.lg,
              backgroundColor: theme.colors.surface,
            }}
          >
            {state.progression.map((p, i) => {
              const up = p.change !== null && p.change > 0;
              const down = p.change !== null && p.change < 0;
              const color = up
                ? theme.colors.accent
                : down
                  ? theme.colors.danger
                  : theme.colors.textMuted;
              const suggestion = suggestionFor(p.name);
              return (
                <View
                  key={i}
                  style={{
                    paddingVertical: 14,
                    gap: 4,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderColor: theme.colors.subtle,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <AppText numberOfLines={1} style={{ flex: 1, fontSize: 17 }}>
                      {p.name}
                    </AppText>
                    {p.first || p.change === null ? null : (
                      <Icon
                        name={up ? 'trendUp' : down ? 'trendDown' : 'trendFlat'}
                        size={18}
                        color={color}
                        strokeWidth={1.6}
                      />
                    )}
                    <AppText style={{ fontWeight: '700', fontSize: 17, color }}>
                      {changeText(p)}
                    </AppText>
                  </View>
                  {suggestion ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Icon
                        name="arrowUp"
                        size={16}
                        color={theme.colors.primary}
                        strokeWidth={2.4}
                      />
                      <AppText style={{ color: theme.colors.primary }}>
                        {t('done.tryNext', { weight: suggestion.next })}
                      </AppText>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
      <Button large label={t('done.button')} onPress={onDone} />
    </SafeAreaView>
  );
}
