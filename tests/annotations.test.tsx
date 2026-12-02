// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { SQLiteDatabase } from 'expo-sqlite';
import { expect, it, vi } from 'vitest';
import { useAnnotations } from '../src/useAnnotations';

const {runAsync} = vi.hoisted(() => ({runAsync:vi.fn(async () => {})}));
vi.mock('react-native', () => ({Alert:{alert:vi.fn()}}));
vi.mock('../src/appDatabase', () => ({
  writeAppDatabase:(work:(database:{runAsync:typeof runAsync}) => Promise<unknown>) => work({runAsync}),
}));

it('loads notes and likes independently and preserves a note when unliking its verse', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  let annotations!: ReturnType<typeof useAnnotations>;
  function Reader() {
    annotations = useAnnotations(true, text => text);
    return <output>{Object.hasOwn(annotations.saved,'verse') ? 'Liked' : 'Unliked'} · {annotations.notes.verse ?? 'No note'}</output>;
  }
  const database = {getAllAsync:async (sql:string) => sql.includes('verse_notes')
    ? [{id:'verse',note:'Keep this'}] : [{id:'verse',note:''}]} as unknown as SQLiteDatabase;

  try {
    await act(async () => root.render(<Reader/>));
    await act(async () => annotations.hydrateAnnotations(database));
    expect(container.textContent).toBe('Liked · Keep this');
    await act(async () => annotations.toggle('verse'));
    expect(container.textContent).toBe('Unliked · Keep this');
    expect(runAsync).toHaveBeenCalledWith('DELETE FROM saves WHERE id = ?', 'verse');

    await act(async () => annotations.setEditing('verse'));
    await act(async () => {expect(await annotations.saveNote('')).toBe(true);});
    expect(container.textContent).toBe('Unliked · No note');
    expect(runAsync).toHaveBeenCalledWith('DELETE FROM verse_notes WHERE id = ?', 'verse');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
