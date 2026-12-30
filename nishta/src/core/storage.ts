import { openDatabaseSync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
export const read = () => Storage.getItemSync('nishta');
export const write = (v: string) => Storage.setItemSync('nishta', v);
// The file keeps older versions of what was written until their place is used again. After a note is locked they have to go.
export function forget() {
  try {
    openDatabaseSync('ExpoSQLiteStorage').execSync('PRAGMA secure_delete = ON; VACUUM; PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Nothing depends on it; the next lock tries again
  }
}
