import Feather from '@expo/vector-icons/Feather';
import { router, usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/lib/store';
import { fonts, ink, lift } from '@/lib/theme';
import type { IconName } from './kit';

const NAV_HEIGHT = 72;

/** Space a screen should leave at the bottom so its content clears the floating nav. */
export function useNavSpace() {
  const insets = useSafeAreaInsets();
  return NAV_HEIGHT + Math.max(insets.bottom, 12);
}

const HIDDEN = new Set(['/scan', '/welcome']);

const TABS: { href: Href; path: string; icon: IconName; label: string }[] = [
  { href: '/', path: '/', icon: 'home', label: 'Home' },
  { href: '/list', path: '/list', icon: 'check-square', label: 'List' },
  { href: '/basket', path: '/basket', icon: 'shopping-bag', label: 'Basket' },
  { href: '/profile', path: '/profile', icon: 'user', label: 'Profile' },
];

/** Floating nav drawn once in the root layout, so it stays put across pages. */
export function BottomNav() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const hydrated = useStore((s) => s.hydrated);
  const count = useStore((s) => s.basket.reduce((t, i) => t + i.qty, 0));
  if (!hydrated || HIDDEN.has(path)) return null;

  const Tab = ({ t }: { t: (typeof TABS)[number] }) => {
    const active = path === t.path;
    return (
      <Pressable
        onPress={() => (active ? undefined : t.path === '/' ? router.dismissTo('/') : router.navigate(t.href))}
        accessibilityRole="tab"
        accessibilityLabel={t.path === '/basket' && count ? `${t.label}, ${count} items` : t.label}
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [s.tab, pressed && { opacity: 0.6 }]}
      >
        <View style={[s.iconWell, active && s.active]}>
          <Feather name={t.icon} size={20} color={active ? ink.ink : ink.inkSoft} />
          {t.path === '/basket' && count > 0 && (
            <View style={s.badge}>
              <Text style={s.badgeText}>{count > 99 ? '99+' : count}</Text>
            </View>
          )}
        </View>
        <Text style={[s.label, active && { color: ink.ink, fontFamily: fonts.bodyBold }]}>{t.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[s.nav, { bottom: Math.max(insets.bottom, 12) }]} accessibilityRole="tablist">
      <Tab t={TABS[0]} />
      <Tab t={TABS[1]} />
      <Pressable
        onPress={() => router.push('/scan')}
        accessibilityRole="button"
        accessibilityLabel="Scan a barcode"
        accessibilityHint="Opens the camera"
        style={({ pressed }) => [s.scan, pressed && { opacity: 0.85 }]}
      >
        <Feather name="maximize" size={24} color="#FFFFFF" />
      </Pressable>
      <Tab t={TABS[2]} />
      <Tab t={TABS[3]} />
    </View>
  );
}

const s = StyleSheet.create({
  nav: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: NAV_HEIGHT,
    paddingHorizontal: 6,
    borderRadius: 36,
    backgroundColor: ink.paper,
    ...lift,
  },
  tab: { alignItems: 'center', justifyContent: 'center', minWidth: 56, minHeight: 56, gap: 2 },
  iconWell: { width: 44, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  active: { backgroundColor: ink.tint },
  label: { fontFamily: fonts.bodyMedium, fontSize: 11, color: ink.inkSoft },
  badge: {
    position: 'absolute',
    top: -4,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: ink.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: fonts.bodyBold, fontSize: 10, color: '#FFFFFF' },
  scan: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: ink.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
