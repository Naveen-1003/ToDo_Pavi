/// <reference types="jest" />
import { DEFAULT_SETTINGS, PORTABLE_SETTING_KEYS, SCHEMA_V1_SQL } from '../src/db/schema';
import { THEME_CHANNELS } from '../src/notifications/channels';

describe('Phase 1 schema and notification channels', () => {
  it('excludes device-local keys from portable backup whitelist', () => {
    const portable = new Set<string>(PORTABLE_SETTING_KEYS);
    expect(portable.has('onboarding_done')).toBe(false);
    expect(portable.has('backup_dir_uri')).toBe(false);
    expect(portable.has('last_backup_at')).toBe(false);
    expect(portable.has('active_theme')).toBe(true);
    expect(portable.has('resolution_interval_days')).toBe(true);
  });

  it('provides defaults for all portable keys', () => {
    for (const key of PORTABLE_SETTING_KEYS) {
      expect(DEFAULT_SETTINGS[key]).toBeDefined();
    }
  });

  it('defines all required tables in SCHEMA_V1_SQL', () => {
    for (const table of [
      'app_settings',
      'tasks',
      'resolutions',
      'resolution_checkins',
      'note_folders',
      'notes',
      'scheduled_notifications',
    ]) {
      expect(SCHEMA_V1_SQL).toContain(table);
    }
  });

  it('registers 5 distinct versioned notification channels with wav sounds', () => {
    const entries = Object.values(THEME_CHANNELS);
    expect(entries).toHaveLength(5);
    const ids = new Set(entries.map((e) => e.id));
    expect(ids.size).toBe(5);
    for (const entry of entries) {
      expect(entry.sound.endsWith('.wav')).toBe(true);
    }
  });
});
