import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setBaseUrl } from '@workspace/api-client-react';

export interface CompanionSettings {
  apiOrigin: string;
  cloudAIConsent: boolean;
  photoAnalysisConsent: boolean;
  voiceConsent: boolean;
  targetLanguage: string;
  cameraInstructionHex: string;
  cameraDataHex: string;
  roadGuardianUrl: string;
  roadGuardianMethod: 'GET' | 'POST';
  roadGuardianBody: string;
  roadGuardianHeaderName: string;
}

export const DEFAULT_SETTINGS: CompanionSettings = {
  apiOrigin: process.env.EXPO_PUBLIC_API_ORIGIN ?? '',
  cloudAIConsent: false,
  photoAnalysisConsent: false,
  voiceConsent: false,
  targetLanguage: 'English',
  cameraInstructionHex: '',
  cameraDataHex: '',
  roadGuardianUrl: '',
  roadGuardianMethod: 'GET',
  roadGuardianBody: '',
  roadGuardianHeaderName: '',
};

interface CompanionContextValue {
  settings: CompanionSettings;
  loaded: boolean;
  saveError: string | null;
  updateSettings: (patch: Partial<CompanionSettings>) => Promise<void>;
  eraseLocalSettings: () => Promise<void>;
}

const SETTINGS_KEY = 'eyevue.settings.v1';
const CompanionContext = createContext<CompanionContextValue | null>(null);

export function CompanionProvider({ children }: React.PropsWithChildren) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(SETTINGS_KEY)
      .then((stored) => {
        if (!active) return;
        if (stored) {
          try {
            setSettings({ ...DEFAULT_SETTINGS, ...(JSON.parse(stored) as Partial<CompanionSettings>) });
          } catch {
            setSaveError('Saved settings could not be read. Defaults are active.');
          }
        }
      })
      .catch(() => setSaveError('Local settings could not be loaded.'))
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const origin = settings.apiOrigin.trim().replace(/\/+$/, '');
    if (origin) setBaseUrl(origin);
  }, [settings.apiOrigin]);

  const updateSettings = useCallback(async (patch: Partial<CompanionSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      setSaveError(null);
    } catch {
      setSaveError('Settings could not be saved on this device.');
    }
  }, [settings]);

  const eraseLocalSettings = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(SETTINGS_KEY);
      await AsyncStorage.removeItem('eyevue.lastDeviceId');
      setSettings(DEFAULT_SETTINGS);
      setSaveError(null);
    } catch {
      setSaveError('Some local data could not be erased.');
    }
  }, []);

  const value = useMemo(() => ({
    settings, loaded, saveError, updateSettings, eraseLocalSettings,
  }), [settings, loaded, saveError, updateSettings, eraseLocalSettings]);
  return <CompanionContext.Provider value={value}>{children}</CompanionContext.Provider>;
}

export function useCompanion(): CompanionContextValue {
  const value = useContext(CompanionContext);
  if (!value) throw new Error('useCompanion must be used inside CompanionProvider.');
  return value;
}
