import { useCallback, useRef, useState, type PropsWithChildren } from 'react';
import { usePathname } from 'expo-router';
import { Alert } from 'react-native';
import { useAppLanguage } from './AppLanguage';
import { saveAppSetting } from './appDatabase';
import { createFeatureScope } from './featureScope';
import { type ColorTheme } from './readingAppearance';
import { createTabStore, TabStateContext } from './TabState';
import { AnnotationsProvider, useAnnotations } from './useAnnotations';
import { AppearanceProvider, useReadingAppearance } from './useReadingAppearance';
import { MusicLibraryProvider, useMusicLibrary } from './useMusicLibrary';
import { PlaybackPreferencesProvider, usePlaybackPreferences } from './usePlaybackPreferences';
import { ProfileNavigationProvider, useProfileNavigation } from './useProfileNavigation';

export const {Provider:ReaderSettingsIOProvider, useStateSlice:useReaderSettingsIO} = createFeatureScope<{
  tabStore: ReturnType<typeof createTabStore>;
  savePreference(key:string, value:string):void;
}>('Reader settings IO');

export function ReaderFeatureProviders({children}: PropsWithChildren) {
  const {t, appLanguage} = useAppLanguage();
  const [tabStore] = useState(createTabStore);
  const setColorTheme = useCallback((colorTheme:ColorTheme) => {
    const current = tabStore.getSnapshot();
    if (current.colorTheme !== colorTheme) tabStore.update({...current,colorTheme});
  }, [tabStore]);
  const preferenceWrites = useRef<Promise<unknown>>(Promise.resolve());
  const enqueuePreference = useCallback((write:()=>Promise<unknown>) => {
    preferenceWrites.current = preferenceWrites.current.then(write)
      .catch(() => Alert.alert(t("Setting could not be saved"), t("Please try selecting it again.")));
  }, [t]);
  const savePreference = useCallback((key:string, value:string) => {
    enqueuePreference(() => saveAppSetting(key, value));
  }, [enqueuePreference]);
  const appearance = useReadingAppearance({setColorTheme, enqueuePreference, savePreference, appLanguage, t});
  const annotations = useAnnotations(t);
  const playback = usePlaybackPreferences(savePreference);
  const navigation = useProfileNavigation();
  const pathname = usePathname();
  const music = useMusicLibrary({
    previewScope:`${pathname}:${navigation.isWideIPad ? navigation.stackKey : ''}`,
    preferences:playback, appLanguage, t,
  });

  return (
    <TabStateContext.Provider value={tabStore}>
      <ReaderSettingsIOProvider value={{tabStore, savePreference}}>
        <ProfileNavigationProvider value={navigation}>
          <AppearanceProvider value={appearance}>
            <AnnotationsProvider value={annotations}>
              <PlaybackPreferencesProvider value={playback}>
                <MusicLibraryProvider value={music}>{children}</MusicLibraryProvider>
              </PlaybackPreferencesProvider>
            </AnnotationsProvider>
          </AppearanceProvider>
        </ProfileNavigationProvider>
      </ReaderSettingsIOProvider>
    </TabStateContext.Provider>
  );
}
