import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../../lib/supabase';
import { palettes, type AppColors, type ThemeMode } from '../theme/colors';
import { useAuth } from './AuthContext';

type ThemeContextValue = {
  mode: ThemeMode;
  colors: AppColors;
  ready: boolean;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  mode: 'dark',
  colors: palettes.dark,
  ready: false,
  setMode: () => {},
});

export const useTheme = () => useContext(ThemeContext);

const GUEST_KEY = 'saji:theme:guest';
const LAST_KEY = 'saji:theme:last';
const userKey = (userId: string) => `saji:theme:${userId}`;

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light';
}

async function saveThemeKeys(entries: [string, ThemeMode][]) {
  try {
    await AsyncStorage.multiSet(entries);
  } catch {
    // Cache tema gagal disimpan tidak boleh mengganggu aplikasi.
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id ?? null;

  const [mode, setModeState] = useState<ThemeMode>('dark');
  const [ready, setReady] = useState(false);

  const modeRef = useRef<ThemeMode>('dark');
  const readyRef = useRef(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const changing = useRef(false);
  const pendingMode = useRef<ThemeMode | null>(null);
  const transitionToRef = useRef<(next: ThemeMode, animate: boolean) => void>(
    () => {},
  );

  const applyMode = useCallback((next: ThemeMode) => {
    modeRef.current = next;
    setModeState(next);
  }, []);

  const transitionTo = useCallback(
    (next: ThemeMode, animate: boolean) => {
      if (next === modeRef.current) {
        pendingMode.current = null;
        return;
      }

      // Sebelum splash selesai tidak perlu animasi; tema langsung dipasang
      // supaya splash intro tampil dengan warna yang benar.
      if (!animate || !readyRef.current) {
        pendingMode.current = null;
        applyMode(next);
        return;
      }

      if (changing.current) {
        pendingMode.current = next;
        return;
      }

      changing.current = true;

      // Fade out isi aplikasi, ganti tema saat tidak terlihat,
      // lalu fade in lagi. Tidak ada overlay warna yang menimbulkan flash.
      Animated.timing(opacity, {
        toValue: 0,
        duration: 130,
        useNativeDriver: true,
      }).start(() => {
        applyMode(next);

        requestAnimationFrame(() => {
          Animated.timing(opacity, {
            toValue: 1,
            duration: 190,
            useNativeDriver: true,
          }).start(() => {
            changing.current = false;
            const pending = pendingMode.current;
            pendingMode.current = null;
            if (pending && pending !== modeRef.current) {
              transitionToRef.current(pending, true);
            }
          });
        });
      });
    },
    [applyMode, opacity],
  );
  transitionToRef.current = transitionTo;

  const markReady = useCallback(() => {
    readyRef.current = true;
    setReady(true);
  }, []);

  // Muat tema untuk identitas saat ini.
  // - Guest: pakai mode terakhir, supaya Landing/Login/Register setelah
  //   logout tetap mengikuti mode akun sebelumnya.
  // - User login: cache per user dulu, lalu profiles.theme_preference
  //   sebagai sumber kebenaran untuk masing-masing akun.
  // `ready` hanya berubah sekali di awal; ganti akun setelah aplikasi
  // berjalan memakai fade yang sama bila temanya berbeda.
  useEffect(() => {
    if (authLoading) return;

    let alive = true;

    (async () => {
      try {
        if (!userId) {
          const entries = await AsyncStorage.multiGet([LAST_KEY, GUEST_KEY]);
          const last = entries[0]?.[1];
          const guest = entries[1]?.[1];
          const candidate = isThemeMode(last)
            ? last
            : isThemeMode(guest)
              ? guest
              : null;

          if (alive && candidate) {
            transitionTo(candidate, readyRef.current);
          }
          return;
        }

        const cached = await AsyncStorage.getItem(userKey(userId));
        if (alive && isThemeMode(cached)) {
          transitionTo(cached, readyRef.current);
        }

        // Query profil diberi batas waktu supaya splash tidak macet
        // bila jaringan/database bermasalah. Kalau gagal, tema cache
        // atau mode terakhir tetap dipakai.
        const preference = await Promise.race<ThemeMode | null>([
          (async () => {
            try {
              const { data, error } = await supabase
                .from('profiles')
                .select('theme_preference')
                .eq('id', userId)
                .single();
              if (error) return null;
              return isThemeMode(data?.theme_preference)
                ? data.theme_preference
                : null;
            } catch {
              return null;
            }
          })(),
          new Promise<null>((resolve) => {
            setTimeout(() => resolve(null), 2500);
          }),
        ]);

        if (alive && preference) {
          transitionTo(preference, readyRef.current);
          await saveThemeKeys([
            [userKey(userId), preference],
            [GUEST_KEY, preference],
            [LAST_KEY, preference],
          ]);
        } else if (alive && isThemeMode(cached)) {
          await saveThemeKeys([
            [GUEST_KEY, cached],
            [LAST_KEY, cached],
          ]);
        }
      } catch {
        // Abaikan: mode yang sedang tampil tetap dipakai.
      } finally {
        if (alive) markReady();
      }
    })();

    return () => {
      alive = false;
    };
  }, [authLoading, markReady, transitionTo, userId]);

  const setMode = useCallback(
    (next: ThemeMode) => {
      transitionTo(next, true);

      const entries: [string, ThemeMode][] = [
        [GUEST_KEY, next],
        [LAST_KEY, next],
      ];
      if (userId) entries.push([userKey(userId), next]);
      saveThemeKeys(entries);

      if (userId) {
        supabase
          .from('profiles')
          .update({ theme_preference: next })
          .eq('id', userId)
          .then(() => {});
      }
    },
    [transitionTo, userId],
  );

  const value = useMemo(
    () => ({ mode, colors: palettes[mode], ready, setMode }),
    [mode, ready, setMode],
  );

  return (
    <ThemeContext.Provider value={value}>
      <Animated.View
        style={[
          styles.container,
          {
            backgroundColor: palettes[mode].background,
            opacity,
          },
        ]}
      >
        {children}
      </Animated.View>
    </ThemeContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});