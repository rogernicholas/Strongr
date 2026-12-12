import type { SqlValue } from '@/core/db';

/**
 * The full-backup file: every table's rows, as stored, plus the schema version
 * they were written at. Restoring reads files from this or any older schema
 * version; a file from a newer app is refused until the app is updated.
 */
export const BACKUP_APP = 'strongr';
/** Version of the file layout itself (not the database schema). */
export const BACKUP_FORMAT = 1;

type ColumnType = 'text' | 'integer' | 'real';

interface ColumnSpec {
  type: ColumnType;
  /** NOT NULL in the database. */
  required?: boolean;
  /** Schema version that added the column (default 1). */
  since?: number;
}

interface TableSpec {
  /** Schema version that added the table (default 1). */
  since?: number;
  columns: Record<string, ColumnSpec>;
}

const text = (required = false, since?: number): ColumnSpec => ({ type: 'text', required, since });
const int = (required = false, since?: number): ColumnSpec => ({
  type: 'integer',
  required,
  since,
});
const real = (required = false, since?: number): ColumnSpec => ({ type: 'real', required, since });

const timestamps = {
  created_at: int(true),
  updated_at: int(true),
  deleted_at: int(),
};

/**
 * Every data table and column, with the schema version it appeared in.
 * Order matters: parents before children, so foreign keys hold while restoring.
 * When a migration adds a table or column, add it here with its `since`.
 */
export const BACKUP_TABLES = {
  settings: { columns: { id: text(true), data: text(true), ...timestamps } },
  exercises: {
    columns: {
      id: text(true),
      name: text(true),
      source: text(true),
      seed_key: text(),
      tracks_weight: int(true),
      tracks_reps: int(true),
      tracks_time: int(true),
      tracks_distance: int(true),
      notes: text(),
      muscle_group: text(false, 2),
      ...timestamps,
    },
  },
  templates: { columns: { id: text(true), name: text(true), notes: text(), ...timestamps } },
  template_exercises: {
    columns: {
      id: text(true),
      template_id: text(true),
      exercise_id: text(true),
      position: int(true),
      target_sets: int(),
      target_reps: int(),
      rest_seconds: int(),
      ...timestamps,
    },
  },
  workouts: {
    columns: {
      id: text(true),
      template_id: text(),
      name: text(),
      started_at: int(true),
      ended_at: int(),
      timezone: text(true),
      notes: text(),
      ...timestamps,
    },
  },
  workout_exercises: {
    columns: {
      id: text(true),
      workout_id: text(true),
      exercise_id: text(true),
      position: int(true),
      notes: text(),
      ...timestamps,
    },
  },
  sets: {
    columns: {
      id: text(true),
      workout_exercise_id: text(true),
      position: int(true),
      weight_kg: real(),
      reps: int(),
      duration_s: real(),
      distance_m: real(),
      rpe: real(),
      is_warmup: int(true),
      completed_at: int(),
      rest_s: real(false, 4),
      ...timestamps,
    },
  },
  bodyweights: {
    since: 3,
    columns: { id: text(true), week_start: text(true), weight_kg: real(true), ...timestamps },
  },
} satisfies Record<string, TableSpec>;

export type BackupTable = keyof typeof BACKUP_TABLES;
export const BACKUP_TABLE_NAMES = Object.keys(BACKUP_TABLES) as BackupTable[];

export type BackupRow = Record<string, SqlValue>;

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  schemaVersion: number;
  exportedAt: number;
  tables: Record<BackupTable, BackupRow[]>;
}

/** The file isn't a Strongr backup, or it is damaged. */
export class InvalidBackupError extends Error {
  constructor(detail: string) {
    super(`Not a valid Strongr backup: ${detail}`);
    this.name = 'InvalidBackupError';
  }
}

/** The backup was made by a newer version of the app. */
export class BackupTooNewError extends Error {
  constructor(
    readonly backupVersion: number,
    readonly appVersion: number,
  ) {
    super(`Backup schema version ${backupVersion} is newer than this app (${appVersion}).`);
    this.name = 'BackupTooNewError';
  }
}

/** Columns a table had at the given schema version. */
export function columnsAt(table: BackupTable, schemaVersion: number): string[] {
  const spec: TableSpec = BACKUP_TABLES[table];
  return Object.entries(spec.columns)
    .filter(([, c]) => (c.since ?? 1) <= schemaVersion)
    .map(([name]) => name);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function checkValue(value: unknown, spec: ColumnSpec, where: string): SqlValue {
  if (value === null || value === undefined) {
    if (spec.required) throw new InvalidBackupError(`${where} is missing`);
    return null;
  }
  if (spec.type === 'text') {
    if (typeof value !== 'string') throw new InvalidBackupError(`${where} should be text`);
    return value;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new InvalidBackupError(`${where} should be a number`);
  }
  if (spec.type === 'integer' && !Number.isInteger(value)) {
    throw new InvalidBackupError(`${where} should be a whole number`);
  }
  return value;
}

/**
 * Checks a parsed JSON value against the backup layout for its schema version
 * and returns it typed. Throws InvalidBackupError or BackupTooNewError; never
 * returns a partly valid backup.
 */
export function parseBackup(raw: unknown, latestSchemaVersion: number): BackupFile {
  if (!isRecord(raw) || raw.app !== BACKUP_APP) {
    throw new InvalidBackupError('not a Strongr file');
  }
  const { format, schemaVersion, exportedAt, tables } = raw;
  if (format !== BACKUP_FORMAT) throw new InvalidBackupError(`unknown format ${String(format)}`);
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new InvalidBackupError('bad schemaVersion');
  }
  if (schemaVersion > latestSchemaVersion) {
    throw new BackupTooNewError(schemaVersion, latestSchemaVersion);
  }
  if (typeof exportedAt !== 'number') throw new InvalidBackupError('bad exportedAt');
  if (!isRecord(tables)) throw new InvalidBackupError('no tables');

  const result = {} as Record<BackupTable, BackupRow[]>;
  for (const table of BACKUP_TABLE_NAMES) {
    const spec: TableSpec = BACKUP_TABLES[table];
    const rows = tables[table];
    if (rows === undefined && (spec.since ?? 1) > schemaVersion) {
      result[table] = [];
      continue;
    }
    if (!Array.isArray(rows)) throw new InvalidBackupError(`${table} is missing`);
    const allowed = columnsAt(table, schemaVersion);
    result[table] = rows.map((row: unknown, i) => {
      if (!isRecord(row)) throw new InvalidBackupError(`${table}[${i}] is not a row`);
      const unknown = Object.keys(row).find((key) => !allowed.includes(key));
      if (unknown) throw new InvalidBackupError(`${table}[${i}] has unknown column ${unknown}`);
      const clean: BackupRow = {};
      for (const column of allowed) {
        clean[column] = checkValue(row[column], spec.columns[column]!, `${table}[${i}].${column}`);
      }
      return clean;
    });
  }
  return { app: BACKUP_APP, format: BACKUP_FORMAT, schemaVersion, exportedAt, tables: result };
}
