import { createFeatureScope } from './featureScope';
import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { openAppDatabase, writeAppDatabase } from './appDatabase';

export function useAnnotations(t: (text:string) => string) {
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<Record<string,string>>({});
  const [notes, setNotes] = useState<Record<string,string>>({});
  const pendingLikes = useRef(new Set<string>());
  const [editing, setEditing] = useState<string | null>(null);
  const hydrateAnnotations = useCallback(async () => {
    const database = await openAppDatabase();
    const rows = await database.getAllAsync<{id: string; note: string}>('SELECT id, note FROM saves');
    const noteRows = await database.getAllAsync<{id:string;note:string}>('SELECT id, note FROM verse_notes');
    setSaved(Object.fromEntries(rows.map(row => [row.id, row.note])));
    setNotes(Object.fromEntries(noteRows.map(row => [row.id,row.note])));
    setReady(true);
  }, []);
  async function toggle(id: string) {
    if (!ready || pendingLikes.current.has(id)) return;
    pendingLikes.current.add(id);
    try {
      if (Object.hasOwn(saved, id)) {
        await writeAppDatabase(database => database.runAsync('DELETE FROM saves WHERE id = ?', id));
        setSaved(current => {const next={...current}; delete next[id]; return next;});
      } else {
        await writeAppDatabase(database => database.runAsync('INSERT OR IGNORE INTO saves (id, note) VALUES (?, ?)', id, ''));
        setSaved(current => ({...current,[id]:''}));
      }
    } catch {Alert.alert(t("Could not save"),t("Please try again."));}
    finally {pendingLikes.current.delete(id);}
  }
  async function saveNote(note:string):Promise<boolean> {
    if (!editing || !ready) return false;
    try {
      const id=editing;
      if (note.trim()) {
        await writeAppDatabase(database => database.runAsync('INSERT OR REPLACE INTO verse_notes (id,note) VALUES (?,?)',id,note));
        setNotes(current => ({...current,[id]:note}));
      } else {
        await writeAppDatabase(database => database.runAsync('DELETE FROM verse_notes WHERE id = ?',id));
        setNotes(current => {const next={...current}; delete next[id]; return next;});
      }
      return true;
    } catch {Alert.alert(t("Could not save"),t("Please try again.")); return false;}
  }
  return {saved, notes, editing, setEditing, hydrateAnnotations, toggle, saveNote};
}

export const {Provider:AnnotationsProvider, useStateSlice:useAnnotationsState} = createFeatureScope<ReturnType<typeof useAnnotations>>('Annotations');
