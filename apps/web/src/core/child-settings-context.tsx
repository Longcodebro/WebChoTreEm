import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from './api';
import { audioManager, SpeechRatePreset, VoiceGender } from './audio-manager';
import { useAuth } from './auth-context';

export type FontSizeScale = 'normal' | 'large' | 'xlarge';

export interface ChildSettings {
  fontSizeScale: FontSizeScale;
  voiceGender: VoiceGender;
  speechRate: SpeechRatePreset;
  voiceVolume: number;
  sfxEnabled: boolean;
  autoReadPrompt: boolean;
  hoverReadOptions: boolean;
}

export interface ChildProfileInfo {
  displayName: string;
  avatarKey: string;
  className: string | null;
  studentCode: string | null;
}

export const DEFAULT_CHILD_SETTINGS: ChildSettings = {
  fontSizeScale: 'normal',
  voiceGender: 'female',
  speechRate: 'normal',
  voiceVolume: 1,
  sfxEnabled: true,
  autoReadPrompt: true,
  hoverReadOptions: true,
};

interface MeResponse {
  id: string;
  email: string | null;
  fullName: string;
  childProfile?: {
    studentCode: string;
    displayName: string;
    avatarKey: string;
    settingsJson?: Partial<ChildSettings> | null;
    classroom?: { id: string; name: string } | null;
  } | null;
}

interface ChildSettingsContextValue {
  settings: ChildSettings;
  profile: ChildProfileInfo;
  loading: boolean;
  updateSettingsLocal: (patch: Partial<ChildSettings>) => void;
  saveSettingsToAccount: (payload: {
    displayName?: string;
    avatarKey?: string;
    settings?: Partial<ChildSettings>;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const STORAGE_PREFIX = 'vqcb_child_settings_v1:';

function normalizeSettings(raw?: Partial<ChildSettings> | null): ChildSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CHILD_SETTINGS };
  return {
    fontSizeScale:
      raw.fontSizeScale === 'large' || raw.fontSizeScale === 'xlarge'
        ? raw.fontSizeScale
        : 'normal',
    voiceGender: raw.voiceGender === 'male' ? 'male' : 'female',
    speechRate: raw.speechRate === 'slow' || raw.speechRate === 'fast' ? raw.speechRate : 'normal',
    voiceVolume:
      typeof raw.voiceVolume === 'number' && !Number.isNaN(raw.voiceVolume)
        ? Math.min(1, Math.max(0, raw.voiceVolume))
        : 1,
    sfxEnabled: typeof raw.sfxEnabled === 'boolean' ? raw.sfxEnabled : true,
    autoReadPrompt: typeof raw.autoReadPrompt === 'boolean' ? raw.autoReadPrompt : true,
    hoverReadOptions: typeof raw.hoverReadOptions === 'boolean' ? raw.hoverReadOptions : true,
  };
}

function loadCachedSettings(userId: string | undefined): ChildSettings {
  if (!userId) return { ...DEFAULT_CHILD_SETTINGS };
  try {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return { ...DEFAULT_CHILD_SETTINGS };
    return normalizeSettings(JSON.parse(raw) as Partial<ChildSettings>);
  } catch {
    return { ...DEFAULT_CHILD_SETTINGS };
  }
}

function saveCachedSettings(userId: string | undefined, next: ChildSettings): void {
  if (!userId) return;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Bỏ qua nếu trình duyệt khóa bộ nhớ cục bộ
  }
}

const ChildSettingsContext = createContext<ChildSettingsContextValue | null>(null);

export function ChildSettingsProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const childUserId = user?.role === 'CHILD' ? user.id : undefined;

  const [settings, setSettings] = useState<ChildSettings>(() => loadCachedSettings(childUserId));
  const [profile, setProfile] = useState<ChildProfileInfo>({
    displayName: user?.fullName ?? 'Bé',
    avatarKey: 'rabbit',
    className: null,
    studentCode: null,
  });
  const [loading, setLoading] = useState(false);

  // Đồng bộ AudioManager mỗi khi cài đặt giọng đọc / âm lượng / SFX thay đổi
  useEffect(() => {
    audioManager.configure({
      voiceGender: settings.voiceGender,
      speechRate: settings.speechRate,
      voiceVolume: settings.voiceVolume,
      sfxEnabled: settings.sfxEnabled,
    });
  }, [settings.sfxEnabled, settings.speechRate, settings.voiceGender, settings.voiceVolume]);

  const refreshProfile = useCallback(async () => {
    if (!isAuthenticated || !childUserId) return;
    setLoading(true);
    try {
      const me = await apiRequest<MeResponse>('/auth/me');
      if (me.childProfile) {
        const synced = normalizeSettings(me.childProfile.settingsJson);
        setSettings(synced);
        saveCachedSettings(childUserId, synced);
        setProfile({
          displayName: me.childProfile.displayName,
          avatarKey: me.childProfile.avatarKey,
          className: me.childProfile.classroom?.name ?? null,
          studentCode: me.childProfile.studentCode,
        });
      }
    } catch {
      // Nếu mạng chậm vẫn dùng mượt bản cache cục bộ
    } finally {
      setLoading(false);
    }
  }, [childUserId, isAuthenticated]);

  useEffect(() => {
    setSettings(loadCachedSettings(childUserId));
    void refreshProfile();
  }, [childUserId, refreshProfile]);

  const updateSettingsLocal = useCallback(
    (patch: Partial<ChildSettings>) => {
      setSettings((prev) => {
        const next = normalizeSettings({ ...prev, ...patch });
        saveCachedSettings(childUserId, next);
        return next;
      });
    },
    [childUserId],
  );

  const saveSettingsToAccount = useCallback(
    async (payload: {
      displayName?: string;
      avatarKey?: string;
      settings?: Partial<ChildSettings>;
    }) => {
      const nextSettings = payload.settings
        ? normalizeSettings({ ...settings, ...payload.settings })
        : settings;

      setSettings(nextSettings);
      saveCachedSettings(childUserId, nextSettings);

      const updated = await apiRequest<{
        displayName: string;
        avatarKey: string;
        settingsJson: Partial<ChildSettings> | null;
      }>('/auth/child-settings', {
        method: 'PATCH',
        body: JSON.stringify({
          ...(payload.displayName !== undefined ? { displayName: payload.displayName } : {}),
          ...(payload.avatarKey !== undefined ? { avatarKey: payload.avatarKey } : {}),
          settings: nextSettings,
        }),
      });

      const confirmed = normalizeSettings(updated.settingsJson);
      setSettings(confirmed);
      saveCachedSettings(childUserId, confirmed);
      setProfile((prev) => ({
        ...prev,
        displayName: updated.displayName,
        avatarKey: updated.avatarKey,
      }));
    },
    [childUserId, settings],
  );

  const value = useMemo<ChildSettingsContextValue>(
    () => ({
      settings,
      profile,
      loading,
      updateSettingsLocal,
      saveSettingsToAccount,
      refreshProfile,
    }),
    [loading, profile, refreshProfile, saveSettingsToAccount, settings, updateSettingsLocal],
  );

  return <ChildSettingsContext.Provider value={value}>{children}</ChildSettingsContext.Provider>;
}

/**
 * Hook lấy cấu hình cài đặt của bé; trả về mặc định an toàn nếu component được render độc lập trong unit test.
 */
export function useChildSettings(): ChildSettingsContextValue {
  const ctx = useContext(ChildSettingsContext);
  if (ctx) return ctx;
  return {
    settings: DEFAULT_CHILD_SETTINGS,
    profile: { displayName: 'Bé', avatarKey: 'rabbit', className: null, studentCode: null },
    loading: false,
    updateSettingsLocal: () => undefined,
    saveSettingsToAccount: async () => undefined,
    refreshProfile: async () => undefined,
  };
}

export function getPromptTextSizeClass(scale: FontSizeScale): string {
  if (scale === 'xlarge') return 'text-xl sm:text-3xl';
  if (scale === 'large') return 'text-lg sm:text-2xl';
  return 'text-lg sm:text-xl';
}

export function getOptionTextSizeClass(scale: FontSizeScale): string {
  if (scale === 'xlarge') return 'text-lg sm:text-2xl';
  if (scale === 'large') return 'text-base sm:text-xl';
  return 'text-base sm:text-lg';
}

export function getCardTitleSizeClass(scale: FontSizeScale): string {
  if (scale === 'xlarge') return 'text-2xl';
  if (scale === 'large') return 'text-xl sm:text-2xl';
  return 'text-xl';
}
