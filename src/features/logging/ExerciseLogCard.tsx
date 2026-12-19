import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatSetCompact, formatWeight } from '@/core/format';
import { useTranslation } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { workingSets } from '@/core/training';
import type { WeightUnit } from '@/core/units';
import type { LoggedSet, SetInput, WorkoutExercise } from '@/data';
import { AppText, Icon, IconButton } from '@/ui';

import { SetEditor } from './SetEditor';
import { suggestNextSet } from './setEntry';

interface Props {
  exercise: WorkoutExercise;
  previousSets: LoggedSet[];
  unit: WeightUnit;
  rpeEnabled: boolean;
  expanded: boolean;
  /** Being dragged to a new place in the workout. */
  lifted?: boolean;
  onToggle(): void;
  /** Long-press on the header starts a drag; `pageY` is where the finger is. */
  onLongPress?(pageY: number): void;
  onPressOut?(): void;
  /** Screen readers move the exercise one place up (-1) or down (1) instead of dragging. */
  onMove?(by: -1 | 1): void;
  onAddSet(input: SetInput): void;
  onUpdateSet(setId: string, input: SetInput): void;
  onDeleteSet(setId: string): void;
  onRemove(): void;
}

/** "3 sets · 60 kg": how many sets and the heaviest working weight. */
function summary(sets: readonly LoggedSet[], unit: WeightUnit, count: (n: number) => string) {
  const weights = workingSets(sets).flatMap((s) => (s.weightKg === null ? [] : [s.weightKg]));
  const top = weights.length ? formatWeight(Math.max(...weights), unit) : null;
  return [count(sets.length), top].filter(Boolean).join(' · ');
}

/**
 * One exercise in the workout. Open: a table of last time against today, the number
 * boxes and Log set. Closed: a slim row with a drag grip and a one-line summary.
 */
export function ExerciseLogCard(props: Props) {
  const { exercise, previousSets, unit, rpeEnabled, expanded } = props;
  const { t } = useTranslation();
  const theme = useTheme();
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = exercise.sets.find((s) => s.id === editingId) ?? null;
  const repsText = (count: number) => t('common.repCount', { count });
  const compact = (set: LoggedSet) =>
    `${formatSetCompact(set, unit, repsText)}${set.rpe !== null ? ` @${set.rpe}` : ''}`;
  const count = (n: number) => t('logging.setCount', { count: n });
  const done = exercise.sets.length;
  const suggestion = suggestNextSet(exercise.sets, previousSets);

  const header = (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={exercise.exerciseName}
      accessibilityActions={[
        { name: 'moveUp', label: t('logging.moveUp') },
        { name: 'moveDown', label: t('logging.moveDown') },
      ]}
      onAccessibilityAction={(e) => props.onMove?.(e.nativeEvent.actionName === 'moveUp' ? -1 : 1)}
      onPress={props.onToggle}
      onLongPress={(e) => props.onLongPress?.(e.nativeEvent.pageY)}
      onPressOut={props.onPressOut}
      delayLongPress={300}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: expanded ? 56 : 60,
        paddingLeft: expanded ? 18 : 12,
        paddingRight: expanded ? 8 : 18,
      }}
    >
      {expanded ? null : <Icon name="grip" size={20} color={theme.colors.textMuted} />}
      <AppText
        numberOfLines={1}
        style={{ flex: 1, fontSize: expanded ? 22 : 17, fontWeight: expanded ? '700' : '600' }}
      >
        {exercise.exerciseName}
      </AppText>
      {expanded ? (
        <IconButton
          icon="more"
          variant="bare"
          size={40}
          accessibilityLabel={t('logging.removeExercise', { name: exercise.exerciseName })}
          onPress={props.onRemove}
        />
      ) : (
        <>
          <AppText variant="muted">
            {done > 0
              ? summary(exercise.sets, unit, count)
              : previousSets.length > 0
                ? summary(previousSets, unit, count)
                : count(0)}
          </AppText>
          {done > 0 && done >= previousSets.length ? (
            <Icon name="checkCircle" size={20} color={theme.colors.accent} />
          ) : null}
        </>
      )}
    </Pressable>
  );

  if (!expanded) {
    return (
      <View
        style={{
          borderRadius: theme.radius.lg,
          borderWidth: 1,
          borderColor: props.lifted ? theme.colors.accent : theme.colors.border,
          backgroundColor: theme.colors.surface,
        }}
      >
        {header}
      </View>
    );
  }

  // The table lists today's sets, the one being entered, and last time's sets still to match.
  const rows = Math.max(done + (editing ? 0 : 1), previousSets.length);
  const cell = { fontVariant: ['tabular-nums'] } as const;

  return (
    <View
      style={{
        borderRadius: theme.radius.lg,
        borderWidth: 2,
        borderColor: theme.colors.accent,
        backgroundColor: theme.colors.surface,
        paddingTop: 8,
      }}
    >
      {header}
      <View style={{ paddingHorizontal: 18, paddingBottom: 18, gap: 12 }}>
        {previousSets.length === 0 && done === 0 ? (
          <AppText variant="muted">{t('logging.firstTime')}</AppText>
        ) : (
          <View>
            <View style={{ flexDirection: 'row', paddingHorizontal: 8, paddingBottom: 6 }}>
              <AppText variant="label" style={{ width: 40 }}>
                {t('logging.set').toUpperCase()}
              </AppText>
              <AppText variant="label" style={{ flex: 1 }}>
                {previousSets.length > 0 ? t('logging.lastTime').toUpperCase() : ''}
              </AppText>
              <AppText variant="label">{t('logging.today').toUpperCase()}</AppText>
            </View>
            {Array.from({ length: rows }, (_, i) => {
              const set = exercise.sets[i];
              const before = previousSets[i];
              const current = set ? set.id === editingId : !editing && i === done;
              const numberColor = set
                ? theme.colors.accent
                : current
                  ? theme.colors.text
                  : theme.colors.textMuted;
              const content = (
                <>
                  <AppText style={{ width: 40, fontWeight: '700', color: numberColor }}>
                    {i + 1}
                  </AppText>
                  <AppText variant="muted" style={[cell, { flex: 1, fontSize: 16 }]}>
                    {before ? compact(before) : ''}
                  </AppText>
                  {set ? (
                    <>
                      <AppText style={[cell, { fontWeight: '700', fontSize: 17 }]}>
                        {compact(set)}
                        {set.isWarmup ? (
                          <AppText variant="muted">{`  ${t('logging.warmupShort')}`}</AppText>
                        ) : null}
                      </AppText>
                      <Icon name="checkCircle" size={24} color={theme.colors.accent} />
                    </>
                  ) : current ? (
                    <>
                      <AppText variant="muted" style={{ fontSize: 18 }}>
                        —
                      </AppText>
                      <Icon name="circle" size={24} color={theme.colors.textMuted} />
                    </>
                  ) : null}
                </>
              );
              const style = {
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                minHeight: 44,
                paddingHorizontal: 8,
                borderRadius: theme.radius.sm,
                backgroundColor: current ? theme.colors.raised : 'transparent',
              } as const;
              return set ? (
                <Pressable
                  key={set.id}
                  accessibilityRole="button"
                  accessibilityHint={t('logging.tapToEdit')}
                  onPress={() => setEditingId(set.id === editingId ? null : set.id)}
                  style={style}
                >
                  {content}
                </Pressable>
              ) : (
                <View key={`row-${i}`} style={style}>
                  {content}
                </View>
              );
            })}
          </View>
        )}

        {editing ? (
          <SetEditor
            key={`edit-${editing.id}`}
            tracks={exercise.tracks}
            unit={unit}
            rpeEnabled={rpeEnabled}
            initial={editing}
            submitLabel={t('logging.saveSet')}
            onSubmit={(input) => {
              props.onUpdateSet(editing.id, input);
              setEditingId(null);
            }}
            onDelete={() => {
              props.onDeleteSet(editing.id);
              setEditingId(null);
            }}
            onCancel={() => setEditingId(null)}
          />
        ) : (
          <SetEditor
            key={`new-${done}`}
            tracks={exercise.tracks}
            unit={unit}
            rpeEnabled={rpeEnabled}
            initial={suggestion}
            submitLabel={t('logging.addSet', { n: done + 1 })}
            onSubmit={props.onAddSet}
          />
        )}
      </View>
    </View>
  );
}
