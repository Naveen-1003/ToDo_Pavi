import { create } from 'zustand';
import { getDb } from '../db/client';
import {
  CharacterId,
  DEFAULT_SETTINGS,
  NoteFolderRow,
  NoteRow,
  ResolutionRow,
  TaskRow,
  ThemeId,
} from '../db/schema';
import { listNoteFolders, listNotes, listTasks } from '../services/dataService';
import { listResolutions } from '../services/resolutionService';
import { rescheduleAllNotifications } from '../notifications/notificationService';

let themeRescheduleTimer: ReturnType<typeof setTimeout> | null = null;

export type CompanionReactionType = 'idle' | 'task_done' | 'res_yes' | 'res_no' | 'gadget';

interface AppState {
  ready: boolean;
  settings: Record<string, string>;
  tasks: TaskRow[];
  resolutions: ResolutionRow[];
  noteFolders: NoteFolderRow[];
  notes: NoteRow[];
  backupError: string | null;
  celebrationNonce: number;
  reactionNonce: number;
  lastReaction: CompanionReactionType;
  loadApp: () => Promise<void>;
  refreshData: () => Promise<void>;
  setSetting: (key: string, value: string) => Promise<void>;
  setTheme: (theme: ThemeId) => Promise<void>;
  setCharacter: (character: CharacterId) => Promise<void>;
  setBackupError: (msg: string | null) => void;
  triggerCelebration: (reaction: CompanionReactionType, withConfetti: boolean) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  settings: { ...DEFAULT_SETTINGS },
  tasks: [],
  resolutions: [],
  noteFolders: [],
  notes: [],
  backupError: null,
  celebrationNonce: 0,
  reactionNonce: 0,
  lastReaction: 'idle',

  loadApp: async () => {
    const db = await getDb();
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM app_settings;'
    );
    const merged: Record<string, string> = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      merged[row.key] = row.value;
    }
    const [tasks, resolutions, noteFolders, notes] = await Promise.all([
      listTasks(),
      listResolutions(),
      listNoteFolders(),
      listNotes(),
    ]);
    set({ settings: merged, tasks, resolutions, noteFolders, notes, ready: true });
  },

  refreshData: async () => {
    const [tasks, resolutions, noteFolders, notes] = await Promise.all([
      listTasks(),
      listResolutions(),
      listNoteFolders(),
      listNotes(),
    ]);
    set({ tasks, resolutions, noteFolders, notes });
  },

  setSetting: async (key: string, value: string) => {
    const db = await getDb();
    await db.runAsync(
      'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
      key,
      value
    );
    set({ settings: { ...get().settings, [key]: value } });
  },

  setTheme: async (theme: ThemeId) => {
    await get().setSetting('active_theme', theme);
    if (themeRescheduleTimer) clearTimeout(themeRescheduleTimer);
    themeRescheduleTimer = setTimeout(() => {
      rescheduleAllNotifications(get().settings).catch(console.error);
    }, 600);
  },

  setCharacter: async (character: CharacterId) => {
    await get().setSetting('active_character', character);
  },

  setBackupError: (msg) => set({ backupError: msg }),

  triggerCelebration: (reaction, withConfetti) =>
    set((s) => ({
      lastReaction: reaction,
      reactionNonce: s.reactionNonce + 1,
      celebrationNonce: withConfetti ? s.celebrationNonce + 1 : s.celebrationNonce,
    })),
}));
