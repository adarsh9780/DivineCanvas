export const profilePages = ['account','reading','appearance','playback','music','downloads','walkthroughs','dictionary','language','credits','privacy','chapter-images','chapter-select'] as const;
export type SettingsPage = 'menu' | typeof profilePages[number];

export function getProfilePage(page: string | undefined): Exclude<SettingsPage,'menu'> {
  return profilePages.find(candidate => candidate === page) ?? 'language';
}

export function profileStackAfterOpen(stack: SettingsPage[], insideProfile: boolean, page: Exclude<SettingsPage,'menu'>): SettingsPage[] {
  return insideProfile ? [...stack,page] : ['reading',page];
}

export function profileStackAfterBack(stack: SettingsPage[]): SettingsPage[] {
  return stack.length > 1 ? stack.slice(0,-1) : stack;
}
