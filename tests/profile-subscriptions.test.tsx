// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { createFeatureScope, shallowEqual } from '../src/featureScope';

it('keeps Profile subscribers stable when other panels change', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const resetWalkthrough = vi.fn(async () => {});
  const fixture = {resourceBytes:0, walkthroughs:{walkthroughSaving:false, resetWalkthrough}};
  const {Provider, useStateSlice} = createFeatureScope<typeof fixture>('Test Profile feature');
  const readPanel = vi.fn();

  function WalkthroughSettings() {
    const {walkthroughSaving} = useStateSlice(state => state.walkthroughs, shallowEqual);
    readPanel();
    return <output>{walkthroughSaving ? 'Saving' : 'Ready'}</output>;
  }
  const screen = <WalkthroughSettings/>;
  const publish = (value: typeof fixture) => act(async () => {
    root.render(<Provider value={value}>{screen}</Provider>);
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
