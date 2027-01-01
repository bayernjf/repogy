import { useEffect } from 'react';
import { useActiveRepo, usePreferences, useRepoRegistry } from '../app-state/hooks';

function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT'
    || tag === 'TEXTAREA'
    || tag === 'SELECT'
    || el.isContentEditable;
}

// A dialog owns the screen while it is open: global view switches and the
// shortcut sheet must not fire behind it.
function isModalOpen(): boolean {
  return document.querySelector('.modal-backdrop') !== null;
}

// Global keyboard shortcuts. Plain-key shortcuts are ignored while a form
// field is focused so they never interfere with typing.
export function useShortcuts() {
  const { view, setView, sidebarCollapsed, setSidebarCollapsed } = usePreferences();
  const { refresh } = useRepoRegistry();
  const { activeRepo } = useActiveRepo();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const modalOpen = isModalOpen();

      if (mod && key === '1' && !modalOpen) {
        event.preventDefault();
        setView('git');
        return;
      }
      if (mod && key === '2' && !modalOpen) {
        event.preventDefault();
        setView('pr');
        return;
      }
      if (mod && key === '3' && !modalOpen) {
        event.preventDefault();
        setView('dashboard');
        return;
      }
      if (mod && key === '4' && !modalOpen) {
        event.preventDefault();
        setView('ci');
        return;
      }
      if (mod && key === '5' && !modalOpen) {
        event.preventDefault();
        setView('flows');
        return;
      }
      if (mod && key === 'b' && !modalOpen && view === 'git') {
        event.preventDefault();
        setSidebarCollapsed(!sidebarCollapsed);
        return;
      }
      if (mod && event.shiftKey && key === 'f' && !modalOpen) {
        event.preventDefault();
        document.querySelector<HTMLInputElement>('.graph-search input')?.focus();
        return;
      }
      // R refreshes the repository, but only from the Git view: on the
      // Dashboard a stray R would fan a fetch out across every registered
      // repository, which is a far heavier operation than the key implies.
      if (!mod && !event.altKey && key === 'r' && !isEditable(event.target) && !modalOpen && activeRepo && view === 'git') {
        event.preventDefault();
        refresh().catch(() => {});
      }
      // "?" opens the shortcut reference (Shift+/ produces "?"); ignored while
      // typing so it never interferes with form entry.
      if (!mod && !event.altKey && event.key === '?' && !isEditable(event.target) && !modalOpen) {
        event.preventDefault();
        window.dispatchEvent(new Event('git2:shortcuts'));
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [view, setView, sidebarCollapsed, setSidebarCollapsed, refresh, activeRepo]);
}
