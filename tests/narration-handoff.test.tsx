// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { AudioPlaylist } from 'expo-audio';
import { expect, it, vi } from 'vitest';
import { useNarrationOwner, useNarrationQueue } from '../src/useNarrationQueue';
import type { GeneratedSpeech } from '../src/speech/engine';

vi.mock('expo-audio', () => ({setAudioModeAsync:vi.fn()}));

it('keeps superseded narration from playing after a manual passage jump', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  const root = createRoot(document.createElement('div'));
  const revision = {current:0};
  const requested = {current:true};
  const player = {add:vi.fn(), play:vi.fn(), pause:vi.fn(), clear:vi.fn()};
  const prepared = vi.fn(async () => true);
  const started = vi.fn();
  const progress = vi.fn();
  const finish = vi.fn();
  const failed = vi.fn();
  const lateDisposal = vi.fn(async () => {});
  let resolvePrevious!: (file:GeneratedSpeech) => void;
  const previous = new Promise<GeneratedSpeech>(resolve => {resolvePrevious=resolve;});
  const generate = vi.fn((position:number) => position === 0 ? previous : Promise.resolve({
    uri:'new.wav', dispose:async () => {},
  }));

  function Reader({position, enabled}: {position:number; enabled:boolean}) {
    const {session, attach, detach} = useNarrationOwner();
    useNarrationQueue({
      session, attach, navigationRevision:revision, allowed:enabled, enabled, requested,
      bookId:'book', language:'en', position, count:2, background:false, selectionKey:'voice',
      player:player as unknown as AudioPlaylist, generate, prepare:prepared, started, progress, finish, failed,
      stop:() => detach()?.queue.dispose(),
    });
    return null;
  }

  try {
    await act(async () => root.render(<Reader position={0} enabled/>));
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(started).toHaveBeenCalledOnce();

    revision.current++;
    await act(async () => root.render(<Reader position={1} enabled={false}/>));
    await act(async () => vi.advanceTimersByTimeAsync(1));
    await act(async () => resolvePrevious({uri:'stale.wav',dispose:lateDisposal}));
    expect(lateDisposal).toHaveBeenCalledOnce();
    expect(player.play).not.toHaveBeenCalled();
    expect(progress).not.toHaveBeenCalled();
    expect(failed).not.toHaveBeenCalled();

    await act(async () => root.render(<Reader position={1} enabled/>));
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(player.add).toHaveBeenCalledWith({uri:'new.wav'});
    expect(player.play).toHaveBeenCalledOnce();
    await act(async () => root.render(<Reader position={1} enabled={false}/>));
    await act(async () => vi.advanceTimersByTimeAsync(1));
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
