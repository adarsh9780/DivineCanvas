// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ProfileStateProvider, useProfilePanel, type ProfileState } from '../src/profileState';

it('keeps Profile subscribers stable when other panels change', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const resetWalkthrough = vi.fn(async () => {});
  const fixture = {resourceBytes:0, walkthroughs:{walkthroughSaving:false, resetWalkthrough}};
  const readPanel = vi.fn();

  function WalkthroughSettings() {
    const {walkthroughSaving} = useProfilePanel('walkthroughs');
    readPanel();
    return <output>{walkthroughSaving ? 'Saving' : 'Ready'}</output>;
  }
  const screen = <WalkthroughSettings/>;
  const publish = (value: typeof fixture) => act(async () => {
    root.render(<ProfileStateProvider value={value as unknown as ProfileState}>{screen}</ProfileStateProvider>);
  });

  try {
    await publish(fixture);
    expect(container.textContent).toBe('Ready');
    const renderCount = readPanel.mock.calls.length;
    await publish({resourceBytes:2048, walkthroughs:{...fixture.walkthroughs}});
    expect(readPanel).toHaveBeenCalledTimes(renderCount);
    await publish({...fixture, walkthroughs:{...fixture.walkthroughs, walkthroughSaving:true}});
    expect(container.textContent).toBe('Saving');
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
