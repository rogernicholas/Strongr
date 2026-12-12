import { systemClock, type Clock } from '@/core/clock';
import { getSchemaVersion, type Db, type SqlValue } from '@/core/db';
import { parseSettings } from '@/core/settings/parseSettings';

import {
  BACKUP_APP,
  BACKUP_FORMAT,
  BACKUP_TABLE_NAMES,
  columnsAt,
  parseBackup,
  type BackupFile,
  type BackupRow,
  type BackupTable,
} from './backupFormat';

/** What a restore changed, per table. */
export type RestoreSummary = Record<BackupTable, { added: number; updated: number }>;

const UNFINISHED_WORKOUTS = 'SELECT id FROM workouts WHERE ended_at IS NULL AND deleted_at IS NULL';

/** Rows to back up per table. A workout still in progress is left out, with its sets. */
const EXPORT_QUERIES: Record<BackupTable, string> = {
  settings: 'SELECT * FROM settings',
  exercises: 'SELECT * FROM exercises',
  templates: 'SELECT * FROM templates',
  template_exercises: 'SELECT * FROM template_exercises',
  workouts: `SELECT * FROM workouts WHERE id NOT IN (${UNFINISHED_WORKOUTS})`,
  workout_exercises: `SELECT * FROM workout_exercises WHERE workout_id NOT IN (${UNFINISHED_WORKOUTS})`,
  sets: `SELECT * FROM sets WHERE workout_exercise_id NOT IN (
           SELECT id FROM workout_exercises WHERE workout_id IN (${UNFINISHED_WORKOUTS}))`,
  bodyweights: 'SELECT * FROM bodyweights',
};

/**
 * Full backup and restore. Restoring merges: rows are matched by id (seed
 * exercises by seed key, custom exercises by name, bodyweight by week), the
 * newer edit wins, and nothing on the phone is ever deleted.
 */
export function createBackupRepository(db: Db, clock: Clock = systemClock) {
  return {
    /** Every row of every table, including soft-deleted ones, so deletions carry over too. */
    async exportAll(): Promise<BackupFile> {
      const schemaVersion = await getSchemaVersion(db);
      const tables = {} as Record<BackupTable, BackupRow[]>;
      for (const table of BACKUP_TABLE_NAMES) {
        const columns = columnsAt(table, schemaVersion);
        const rows = await db.getAll<BackupRow>(EXPORT_QUERIES[table]);
        tables[table] = rows.map((row) => Object.fromEntries(columns.map((c) => [c, row[c]!])));
      }
      return { app: BACKUP_APP, format: BACKUP_FORMAT, schemaVersion, exportedAt: clock(), tables };
    },

    /**
     * Checks the raw JSON and merges it into the database in one transaction:
     * if anything fails, nothing changes. Throws InvalidBackupError or BackupTooNewError.
     */
    async restore(raw: unknown): Promise<RestoreSummary> {
      const backup = parseBackup(raw, await getSchemaVersion(db));
      const summary = Object.fromEntries(
        BACKUP_TABLE_NAMES.map((t) => [t, { added: 0, updated: 0 }]),
      ) as RestoreSummary;
      await db.transaction(async () => {
        const exerciseIds = await mergeExercises(db, backup, summary);
        await mergeSettings(db, backup, summary);
        for (const table of [
          'templates',
          'template_exercises',
          'workouts',
          'workout_exercises',
          'sets',
        ] as const) {
          for (const row of backup.tables[table]) {
            const mapped =
              'exercise_id' in row
                ? {
                    ...row,
                    exercise_id:
                      exerciseIds.get(String(row.exercise_id)) ?? val(row, 'exercise_id'),
                  }
                : row;
            await upsert(db, table, mapped, summary);
          }
        }
        await mergeBodyweights(db, backup, summary);
      });
      return summary;
    },
  };
}

export type BackupRepository = ReturnType<typeof createBackupRepository>;

const val = (row: BackupRow, column: string): SqlValue => row[column] ?? null;

/** Inserts the row, or overwrites the local one with the same id when the backup's is newer. */
async function upsert(
  db: Db,
  table: BackupTable,
  row: BackupRow,
  summary: RestoreSummary,
  localId: string = row.id as string,
): Promise<void> {
  const local = await db.getFirst<{ updated_at: number }>(
    `SELECT updated_at FROM ${table} WHERE id = ?`,
    [localId],
  );
  const columns = Object.keys(row);
  if (!local) {
    await db.run(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
      columns.map((c) => row[c]!),
    );
    summary[table].added++;
    return;
  }
  if ((row.updated_at as number) <= local.updated_at) return;
  // Only the backup's columns: a column newer than the backup keeps its local value.
  const updates = columns.filter((c) => c !== 'id');
  await db.run(`UPDATE ${table} SET ${updates.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [
    ...updates.map((c) => row[c]!),
    localId,
  ]);
  summary[table].updated++;
}

/**
 * Seed exercises get a new id on every install, and the same custom exercise
 * may exist on both phones, so exercises are matched by seed key, then by name,
 * then by id. Returns backup id -> local id for the rows that differ.
 */
async function mergeExercises(db: Db, backup: BackupFile, summary: RestoreSummary) {
  const ids = new Map<string, string>();
  for (const row of backup.tables.exercises) {
    const id = row.id as string;
    let match: { id: string } | null = null;
    if (row.seed_key !== null) {
      match = await db.getFirst<{ id: string }>('SELECT id FROM exercises WHERE seed_key = ?', [
        val(row, 'seed_key'),
      ]);
    } else if (row.deleted_at === null) {
      match = await db.getFirst<{ id: string }>(
        `SELECT id FROM exercises WHERE id = ? OR (deleted_at IS NULL AND name = ? COLLATE NOCASE) ORDER BY id = ? DESC LIMIT 1`,
        [id, val(row, 'name'), id],
      );
    }
    const localId = match?.id ?? id;
    if (localId !== id) ids.set(id, localId);
    // The local row keeps its own id; everything else follows the newer edit.
    await upsert(db, 'exercises', { ...row, id: localId }, summary, localId);
  }
  return ids;
}

/**
 * One settings row per phone, each with its own id. The newer one wins, but the
 * phone keeps its own "last backed up" time (the later of the two).
 */
async function mergeSettings(db: Db, backup: BackupFile, summary: RestoreSummary) {
  const incoming = backup.tables.settings
    .filter((r) => r.deleted_at === null)
    .sort((a, b) => (b.updated_at as number) - (a.updated_at as number))[0];
  if (!incoming) return;
  const local = await db.getFirst<{ id: string; data: string; updated_at: number }>(
    'SELECT id, data, updated_at FROM settings WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1',
  );
  const parse = (data: SqlValue | undefined) => {
    try {
      return parseSettings(JSON.parse(String(data)));
    } catch {
      return parseSettings({});
    }
  };
  const next = parse(incoming.data);
  if (!local) {
    await db.run('INSERT INTO settings (id, data, created_at, updated_at) VALUES (?, ?, ?, ?)', [
      val(incoming, 'id'),
      JSON.stringify(next),
      val(incoming, 'created_at'),
      val(incoming, 'updated_at'),
    ]);
    summary.settings.added++;
    return;
  }
  if ((incoming.updated_at as number) <= local.updated_at) return;
  const mine = parse(local.data);
  next.lastBackupAt = Math.max(next.lastBackupAt ?? 0, mine.lastBackupAt ?? 0) || null;
  await db.run('UPDATE settings SET data = ?, updated_at = ? WHERE id = ?', [
    JSON.stringify(next),
    val(incoming, 'updated_at'),
    local.id,
  ]);
  summary.settings.updated++;
}

/** One active entry per week: an entry for a week the phone already has updates it if newer. */
async function mergeBodyweights(db: Db, backup: BackupFile, summary: RestoreSummary) {
  for (const row of backup.tables.bodyweights) {
    if (row.deleted_at === null) {
      const sameWeek = await db.getFirst<{ id: string }>(
        'SELECT id FROM bodyweights WHERE week_start = ? AND deleted_at IS NULL AND id != ?',
        [val(row, 'week_start'), val(row, 'id')],
      );
      if (sameWeek) {
        await upsert(db, 'bodyweights', { ...row, id: sameWeek.id }, summary, sameWeek.id);
        continue;
      }
    }
    await upsert(db, 'bodyweights', row, summary);
  }
}
