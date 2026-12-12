/** @jest-environment node */
import { defaultSettings } from '@/config/defaults';
import { seedExercises } from '@/config/seedExercises';
import { LATEST_SCHEMA_VERSION, migrate, migrations } from '@/core/db';
import {
  BackupTooNewError,
  createBackupRepository,
  createBodyweightRepository,
  createExerciseRepository,
  createRoutineRepository,
  createSettingsRepository,
  createWorkoutRepository,
  InvalidBackupError,
  type SetInput,
} from '@/data';
import { BACKUP_TABLE_NAMES, columnsAt } from '@/data/backupFormat';

import { openNodeDb } from './helpers/nodeDb';

const set = (weightKg: number | null, reps: number | null): SetInput => ({
  weightKg,
  reps,
  durationS: null,
  distanceM: null,
  rpe: null,
  isWarmup: false,
});

/** A phone: a migrated database with seeds, and a clock that ticks a second per call. */
async function phone(start = 1_000) {
  const db = openNodeDb();
  await migrate(db, migrations);
  let now = start;
  const clock = () => (now += 1_000);
  const exercises = createExerciseRepository(db, clock);
  await exercises.syncSeeds(seedExercises);
  const all = await exercises.list();
  const id = (name: string) => all.find((e) => e.name === name)!.id;
  return {
    db,
    id,
    clock,
    exercises,
    workouts: createWorkoutRepository(db, clock),
    routines: createRoutineRepository(db, clock),
    bodyweights: createBodyweightRepository(db, clock),
    settings: createSettingsRepository(db, clock),
    backup: createBackupRepository(db, clock),
  };
}

type Phone = Awaited<ReturnType<typeof phone>>;

async function logWorkout(p: Phone, exerciseNames: string[], sets: SetInput[][]) {
  const workoutId = await p.workouts.start({ exerciseIds: exerciseNames.map(p.id) });
  const workout = (await p.workouts.get(workoutId))!;
  for (const [i, ex] of workout.exercises.entries()) {
    for (const s of sets[i] ?? []) await p.workouts.addSet(ex.id, s);
  }
  await p.workouts.finish(workoutId);
  return workoutId;
}

/** What a person sees: workouts with exercise names and sets. */
async function history(p: Phone) {
  return (await p.workouts.listFinished()).map((w) => ({
    id: w.id,
    startedAt: w.startedAt,
    exercises: w.exercises.map((e) => ({
      name: e.exerciseName,
      sets: e.sets.map((s) => [s.weightKg, s.reps, s.restS]),
    })),
  }));
}

/** Round-trips through JSON text, like the real file. */
const asFile = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('backupRepository', () => {
  it('restores everything onto a new phone', async () => {
    const old = await phone();
    const custom = await old.exercises.create({ name: 'Zercher squat', muscleGroup: 'legs' });
    const routine = await old.routines.create('A', [old.id('Bench press'), custom.id]);
    const workoutId = await old.workouts.start({
      exerciseIds: routine.exerciseIds,
      templateId: routine.id,
      name: 'A',
    });
    const w = (await old.workouts.get(workoutId))!;
    const first = await old.workouts.addSet(w.exercises[0]!.id, set(50, 8));
    await old.workouts.logRest(first.id, 90);
    await old.workouts.addSet(w.exercises[1]!.id, set(80, 12));
    await old.workouts.finish(workoutId);
    await old.bodyweights.set('2026-12-07', 82.5);
    await old.settings.save({ ...defaultSettings, weightUnit: 'lb', suggestAtReps: 12 });

    const file = asFile(await old.backup.exportAll());
    const fresh = await phone(50_000);
    const summary = await fresh.backup.restore(file);

    expect(await history(fresh)).toEqual(await history(old));
    expect((await fresh.routines.list()).map((r) => r.name)).toEqual(['A']);
    // Seed exercises are matched by key, so the routine points at the new phone's own rows.
    const names = new Map((await fresh.exercises.list()).map((e) => [e.id, e.name]));
    expect((await fresh.routines.list())[0]!.exerciseIds.map((i) => names.get(i))).toEqual([
      'Bench press',
      'Zercher squat',
    ]);
    expect(await fresh.bodyweights.list()).toEqual([{ weekStart: '2026-12-07', weightKg: 82.5 }]);
    expect(await fresh.settings.load()).toMatchObject({ weightUnit: 'lb', suggestAtReps: 12 });
    expect(summary.workouts).toEqual({ added: 1, updated: 0 });
    // No duplicate exercises.
    expect((await fresh.exercises.list()).length).toBe((await old.exercises.list()).length);
  });

  it('merges: keeps the phone’s own workouts and adds the missing ones', async () => {
    const a = await phone();
    await logWorkout(a, ['Bench press'], [[set(50, 8)]]);
    const file = asFile(await a.backup.exportAll());

    const b = await phone(90_000);
    await logWorkout(b, ['Row machine'], [[set(40, 10)]]);
    await b.backup.restore(file);

    expect((await history(b)).map((w) => w.exercises[0]!.name).sort()).toEqual([
      'Bench press',
      'Row machine',
    ]);
  });

  it('is safe to restore twice', async () => {
    const a = await phone();
    await logWorkout(a, ['Bench press'], [[set(50, 8), set(50, 6)]]);
    await a.bodyweights.set('2026-12-07', 80);
    const file = asFile(await a.backup.exportAll());
    const b = await phone(90_000);
    await b.backup.restore(file);
    const before = await history(b);
    const again = await b.backup.restore(file);
    expect(await history(b)).toEqual(before);
    expect(Object.values(again).every((t) => t.added === 0 && t.updated === 0)).toBe(true);
  });

  it('keeps whichever edit is newer', async () => {
    const a = await phone();
    const workoutId = await logWorkout(a, ['Bench press'], [[set(50, 8)]]);
    const setId = (await a.workouts.get(workoutId))!.exercises[0]!.sets[0]!.id;
    const file = asFile(await a.backup.exportAll());

    // The phone edited the set after the backup: the backup must not undo that.
    await a.workouts.updateSet(setId, set(55, 8));
    await a.backup.restore(file);
    expect((await history(a))[0]!.exercises[0]!.sets[0]).toEqual([55, 8, null]);

    // A newer backup does win.
    const newer = asFile(await a.backup.exportAll());
    await a.workouts.updateSet(setId, set(60, 8));
    const b = await phone(10_000_000);
    await b.backup.restore(asFile(await a.backup.exportAll()));
    await b.backup.restore(newer);
    expect((await history(b))[0]!.exercises[0]!.sets[0]).toEqual([60, 8, null]);
  });

  it('carries deletions over without deleting anything the phone has', async () => {
    const a = await phone();
    const keep = await logWorkout(a, ['Bench press'], [[set(50, 8)]]);
    const gone = await logWorkout(a, ['Row machine'], [[set(40, 8)]]);
    await a.workouts.remove(gone);
    const b = await phone(90_000);
    await b.backup.restore(asFile(await a.backup.exportAll()));
    expect((await history(b)).map((w) => w.id)).toEqual([keep]);
  });

  it('leaves out a workout still in progress', async () => {
    const a = await phone();
    await logWorkout(a, ['Bench press'], [[set(50, 8)]]);
    const live = await a.workouts.start({ exerciseIds: [a.id('Squat')] });
    await a.workouts.addSet((await a.workouts.get(live))!.exercises[0]!.id, set(100, 5));
    const file = await a.backup.exportAll();
    expect(file.tables.workouts).toHaveLength(1);
    expect(file.tables.sets).toHaveLength(1);
    const b = await phone(90_000);
    await b.backup.restore(asFile(file));
    expect(await b.workouts.findActive()).toBeNull();
  });

  it('matches custom exercises by name and bodyweight by week', async () => {
    const a = await phone();
    await a.exercises.create({ name: 'Zercher squat', muscleGroup: 'legs' });
    await a.bodyweights.set('2026-12-07', 80);
    const file = asFile(await a.backup.exportAll());

    const b = await phone(10_000_000);
    await b.exercises.create({ name: 'zercher squat', muscleGroup: 'legs' });
    await b.bodyweights.set('2026-12-07', 81);
    await b.bodyweights.set('2026-11-30', 79);
    await b.backup.restore(file);

    expect((await b.exercises.list()).filter((e) => /zercher squat/i.test(e.name))).toHaveLength(1);
    // The phone's entry for that week is newer, so it stays; nothing is duplicated.
    expect(await b.bodyweights.list()).toEqual(
      expect.arrayContaining([
        { weekStart: '2026-12-07', weightKg: 81 },
        { weekStart: '2026-11-30', weightKg: 79 },
      ]),
    );
    expect(await b.bodyweights.list()).toHaveLength(2);
  });

  it('keeps the phone’s own last-backup time when settings come from the backup', async () => {
    const a = await phone(10_000_000);
    await a.settings.save({ ...defaultSettings, weightUnit: 'lb' });
    const b = await phone();
    await b.settings.save({ ...defaultSettings, lastBackupAt: 5_000 });
    await b.backup.restore(asFile(await a.backup.exportAll()));
    expect(await b.settings.load()).toMatchObject({ weightUnit: 'lb', lastBackupAt: 5_000 });
  });

  it('restores a backup made at an older schema version', async () => {
    const a = await phone();
    await logWorkout(a, ['Bench press'], [[set(50, 8)]]);
    const file = (await a.backup.exportAll()) as unknown as {
      schemaVersion: number;
      tables: Record<string, Record<string, unknown>[]>;
    };
    // Schema 3 had no sets.rest_s.
    file.schemaVersion = 3;
    for (const row of file.tables.sets!) delete row.rest_s;
    const b = await phone(90_000);
    await b.backup.restore(asFile(file));
    expect((await history(b))[0]!.exercises[0]!.sets).toEqual([[50, 8, null]]);
  });

  it('refuses files it cannot read, and changes nothing', async () => {
    const a = await phone();
    await logWorkout(a, ['Bench press'], [[set(50, 8)]]);
    const good = asFile(await a.backup.exportAll()) as Record<string, unknown>;
    const b = await phone(90_000);
    await logWorkout(b, ['Row machine'], [[set(40, 8)]]);
    const before = await history(b);

    await expect(b.backup.restore({ hello: 'world' })).rejects.toThrow(InvalidBackupError);
    await expect(b.backup.restore({ ...good, schemaVersion: 99 })).rejects.toThrow(
      BackupTooNewError,
    );
    const tables = good.tables as Record<string, Record<string, unknown>[]>;
    const badReps = { ...tables, sets: [{ ...tables.sets![0], reps: 'eight' }] };
    await expect(b.backup.restore({ ...good, tables: badReps })).rejects.toThrow(
      InvalidBackupError,
    );
    // Valid shape, but a set pointing at nothing: the whole restore rolls back.
    const orphan = { ...tables, sets: [{ ...tables.sets![0], workout_exercise_id: 'nope' }] };
    await expect(b.backup.restore({ ...good, tables: orphan })).rejects.toThrow();

    expect(await history(b)).toEqual(before);
  });
});

describe('backup layout', () => {
  it('lists every column of every table at the latest schema version', async () => {
    const db = openNodeDb();
    await migrate(db, migrations);
    for (const table of BACKUP_TABLE_NAMES) {
      const columns = await db.getAll<{ name: string }>(`PRAGMA table_info(${table})`);
      expect([...columnsAt(table, LATEST_SCHEMA_VERSION)].sort()).toEqual(
        columns.map((c) => c.name).sort(),
      );
    }
    const tables = await db.getAll<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT IN ('schema_version') AND name NOT LIKE 'sqlite_%'",
    );
    expect(tables.map((t) => t.name).sort()).toEqual([...BACKUP_TABLE_NAMES].sort());
    db.close();
  });
});
