import { create } from 'zustand';
import type { CapturedElement, Step, Walkthrough } from '../types';

type AuthState = 'loading' | 'authed' | 'unauthed';
type View      = 'list' | 'record';

interface Store {
  // Auth
  authState: AuthState;
  setAuthState: (s: AuthState) => void;

  // Navigation
  view: View;
  setView: (v: View) => void;

  // Walkthrough list
  walkthroughs: Walkthrough[];
  setWalkthroughs: (list: Walkthrough[]) => void;

  // Recording
  isRecording:   boolean;
  capturedSteps: Step[];
  draftTitle:    string;
  setDraftTitle: (t: string) => void;
  startRecording: () => void;
  stopRecording:  () => void;
  addCapture:     (el: CapturedElement) => void;
  updateStep:     (id: string, patch: Partial<Step>) => void;
  removeStep:     (id: string) => void;
  clearCapture:   () => void;

  // Error
  error: string | null;
  setError: (e: string | null) => void;
}

let _nextOrder = 0;

export const useStore = create<Store>((set) => ({
  authState:    'loading',
  setAuthState: (authState) => set({ authState }),

  view:    'list',
  setView: (view) => set({ view }),

  walkthroughs:    [],
  setWalkthroughs: (walkthroughs) => set({ walkthroughs }),

  isRecording:   false,
  capturedSteps: [],
  draftTitle:    'My Walkthrough',
  setDraftTitle: (draftTitle) => set({ draftTitle }),

  startRecording: () => { _nextOrder = 0; set({ isRecording: true, capturedSteps: [] }); },
  stopRecording:  () => set({ isRecording: false }),

  addCapture: (el) => set((s) => {
    const step: Step = {
      id:             crypto.randomUUID(),
      title:          el.innerText.slice(0, 40) || `Step ${_nextOrder + 1}`,
      description:    '',
      selector:       el.selector,
      advanceTrigger: 'next-button',
      order:          _nextOrder++,
    };
    return { capturedSteps: [...s.capturedSteps, step] };
  }),

  updateStep: (id, patch) => set((s) => ({
    capturedSteps: s.capturedSteps.map(step => step.id === id ? { ...step, ...patch } : step),
  })),

  removeStep: (id) => set((s) => ({
    capturedSteps: s.capturedSteps
      .filter(step => step.id !== id)
      .map((step, i) => ({ ...step, order: i })),
  })),

  clearCapture: () => { _nextOrder = 0; set({ capturedSteps: [], draftTitle: 'My Walkthrough' }); },

  error:    null,
  setError: (error) => set({ error }),
}));
