import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Writes the backup to a .json file and opens Android's share sheet (Google Drive, Files…). */
export async function shareJsonFile(fileName: string, json: string, dialogTitle: string) {
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(json);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle,
    UTI: 'public.json',
  });
}

/**
 * Keeps a copy of the phone's data inside the app before a restore, so a restore
 * can always be undone by hand. Overwrites the previous copy.
 */
export function saveSafetyCopy(json: string) {
  const file = new File(Paths.document, 'strongr-before-restore.json');
  file.create({ overwrite: true });
  file.write(json);
}

/** Opens Android's file picker; returns the file's text, or null when cancelled. */
export async function pickTextFile(): Promise<string | null> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return null;
  return picked.result.text();
}
