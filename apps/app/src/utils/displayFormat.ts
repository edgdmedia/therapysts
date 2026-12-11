import useSWR from 'swr';
import { DEFAULT_DISPLAY, PREFERENCES_KEY, formatDate, formatDayLabel, formatTime, pickDisplayPrefs, type DisplayPrefs } from '@therapysts/shared';
import { api } from './apiClient';

/**
 * The signed-in person's display preferences, with formatters bound to them.
 * The formatters themselves live in @therapysts/shared; this is the part that
 * needs a request and a React hook.
 */
export function useDisplayFormat() {
  const { data } = useSWR<Partial<DisplayPrefs>>(PREFERENCES_KEY, (key: string) => api.get<Partial<DisplayPrefs>>(key), { revalidateOnFocus: false });
  const prefs: DisplayPrefs = { ...DEFAULT_DISPLAY, ...pickDisplayPrefs(data) };
  return {
    prefs,
    time: (d: Date | string) => formatTime(new Date(d), prefs),
    date: (d: Date | string) => formatDate(new Date(d), prefs),
    day: (d: Date | string, now = new Date()) => formatDayLabel(new Date(d), now, prefs),
  };
}