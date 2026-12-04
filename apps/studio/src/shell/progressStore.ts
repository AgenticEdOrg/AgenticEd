import { useCallback, useEffect, useState } from 'react';
import { parseProgress, PROGRESS_STORAGE_KEY } from '@agenticed/experiment-registry/progress';
import type { ProgressState } from '@agenticed/experiment-registry/progress';

// Local ConceptLab progress. Storage can be blocked or full; learning must keep working either way.
const listeners = new Set<() => void>();

function read(): { state: ProgressState; problem: string | null; available: boolean } {
  try { return { ...parseProgress(localStorage.getItem(PROGRESS_STORAGE_KEY)), available: true }; }
  catch { return { ...parseProgress(null), available: false }; }
}

export function writeProgress(state: ProgressState): boolean {
  try { localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state)); listeners.forEach(listener => listener()); return true; }
  catch { return false; }
}

export function clearProgress(): boolean {
  try { localStorage.removeItem(PROGRESS_STORAGE_KEY); listeners.forEach(listener => listener()); return true; }
  catch { return false; }
}

export function useProgress() {
  const [snapshot, setSnapshot] = useState(read);
  useEffect(() => {
    const refresh = () => setSnapshot(read());
    listeners.add(refresh);
    window.addEventListener('storage', refresh);
    return () => { listeners.delete(refresh); window.removeEventListener('storage', refresh); };
  }, []);
  const update = useCallback((change: (state: ProgressState) => ProgressState) => {
    const next = change(read().state);
    return writeProgress(next);
  }, []);
  return { ...snapshot, update };
}

export const newId = () => `s${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`.toLowerCase().slice(0, 40);
