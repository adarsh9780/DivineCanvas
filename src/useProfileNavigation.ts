import { createFeatureScope } from './featureScope';
import { useCallback, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'expo-router';
import { Platform, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { profileStackAfterBack, profileStackAfterOpen, type SettingsPage } from './profileNavigation';

export function useProfileNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const {width} = useWindowDimensions();
  const isWideIPad = Platform.OS === 'ios' && Platform.isPad && width >= 700;
  const [stack,setStack] = useState<SettingsPage[]>(['language']);
  const scroll = useRef<Record<string,number>>({});
  const openSettingsPage = useCallback((page:Exclude<SettingsPage,'menu'>) => {
    if (isWideIPad) {
      setStack(current => profileStackAfterOpen(current,pathname.startsWith('/settings'),page));
      if (!pathname.startsWith('/settings')) router.navigate('/settings');
    } else router.push({pathname:'/settings/[page]',params:{page}});
  }, [isWideIPad,pathname,router]);
  const closeSettingsPage = useCallback(() => {
    if (isWideIPad && pathname.startsWith('/settings') && stack.length > 1) setStack(profileStackAfterBack);
    else if (router.canGoBack()) router.back();
  }, [isWideIPad,pathname,router,stack.length]);
  const selectPage = useCallback((page:SettingsPage) => setStack([page]),[]);
  const afterSave = useCallback(() => {
    if (isWideIPad) selectPage('menu');
    if (pathname !== '/settings') router.dismissTo('/settings');
  }, [isWideIPad,pathname,router,selectPage]);
  const settingsScrollProps = useCallback((page:string) => {
    return {contentOffset:{x:0,y:scroll.current[page] ?? 0},scrollEventThrottle:16,
      onScroll:(event:NativeSyntheticEvent<NativeScrollEvent>) => {scroll.current[page]=Math.max(0,event.nativeEvent.contentOffset.y);}};
  }, []);
  return useMemo(() => ({width,isWideIPad,currentPage:stack.at(-1) ?? 'language',stackKey:stack.join('/'),
    openSettingsPage,closeSettingsPage,selectPage,afterSave,settingsScrollProps}), [width,isWideIPad,stack,openSettingsPage,closeSettingsPage,selectPage,afterSave,settingsScrollProps]);
}

export type ProfileNavigation = ReturnType<typeof useProfileNavigation>;

export const {Provider:ProfileNavigationProvider, useStateSlice:useProfileNavigationState} = createFeatureScope<ProfileNavigation>('ProfileNavigation');
