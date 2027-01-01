// @vitest-environment jsdom
import { act } from 'react';
import type { ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContextMenu } from './context-menu';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
function mount(ui: ReactElement) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(ui));
  return container;
}

afterEach(() => {
  root?.unmount();
  root = null;
  document.body.innerHTML = '';
});

const items = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
  { id: 'c', label: 'Gamma' },
];

describe('ContextMenu keyboard navigation', () => {
  it('focuses the first item on open and arrows between items', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    mount(<ContextMenu x={0} y={0} items={items} onSelect={onSelect} onClose={onClose} />);
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]'));
    expect(buttons).toHaveLength(3);
    expect(document.activeElement).toBe(buttons[0]);

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' })));
    expect(document.activeElement).toBe(buttons[1]);

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' })));
    expect(document.activeElement).toBe(buttons[0]);

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' })));
    expect(document.activeElement).toBe(buttons[2]);

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(onClose).toHaveBeenCalled();
  });
});
