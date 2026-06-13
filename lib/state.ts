// ─── STATE SHAPE (identical to original let S = {...}) ────
export interface DailyLog {
  rules: Record<string, boolean>;
  xp: number;
  filed: boolean;
}

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  category: string;
  date: string;
  dayNum?: number;
}

export interface ConsumedItem {
  id: string;
  type: string;
  title: string;
  notes: string;
  link?: string;
  date: string;
}

export interface TailorSession {
  id: string;
  notes: string;
  date: string;
}

export interface SpotifyPlaylist {
  id: string | null;
  url: string | null;
  label: string;
}

export interface ProgressUpload {
  weekKey: string;
  date: string;
  url: string;
  thumb?: string;
  caption: string;
  type: 'image' | 'video';
}

export interface ProtoStep {
  id: string;
  text: string;
  done: boolean;
}

export interface AppState {
  startDate: string | null;
  cipherName: string;
  setupComplete: boolean;
  dailyLogs: Record<string, DailyLog>;
  entries: JournalEntry[];
  consumed: ConsumedItem[];
  tailorLog: TailorSession[];
  resets: number;
  totalXP: number;
  rulesAccepted: boolean;
  lawTexts: Record<string, string>;
  spotifyPlaylists: {
    m66: SpotifyPlaylist;
    workout: SpotifyPlaylist;
    creative: SpotifyPlaylist;
    chill: SpotifyPlaylist;
  };
  // legacy
  spotifyPlaylistId: string | null;
  spotifyPlaylistUrl: string | null;
  socialMetrics: Record<string, unknown>;
  // profile + progress
  avatarUrl: string | null;
  progressUploads: ProgressUpload[];
  // profile fields (from profiles table)
  fullName?: string;
  location?: string;
  currentFocus?: string;
  focusArea?: string;
  bio?: string;
  phone?: string;
  loginCount?: number;
  // protocol steps
  amProto?: ProtoStep[];
  pmProto?: ProtoStep[];
  // agenda
  agenda?: Record<string, unknown[]>;
  // workout
  workout?: Record<string, unknown>;
  // internal
  _lastTab?: string;
}

export const DEFAULT_STATE: AppState = {
  startDate: null,
  cipherName: 'Cipher 006',
  setupComplete: false,
  dailyLogs: {},
  entries: [],
  consumed: [],
  tailorLog: [],
  resets: 0,
  totalXP: 0,
  rulesAccepted: false,
  lawTexts: {},
  spotifyPlaylists: {
    m66:      { id: null, url: null, label: 'M66' },
    workout:  { id: null, url: null, label: 'Workout' },
    creative: { id: null, url: null, label: 'Creative' },
    chill:    { id: null, url: null, label: 'Chill' },
  },
  spotifyPlaylistId: null,
  spotifyPlaylistUrl: null,
  socialMetrics: {},
  avatarUrl: null,
  progressUploads: [],
};
