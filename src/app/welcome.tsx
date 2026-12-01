import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton, SecondaryButton, type IconName } from '@/components/kit';
import { useStore } from '@/lib/store';
import { fonts, ink } from '@/lib/theme';

const POINTS: { icon: IconName; title: string; body: string }[] = [
  { icon: 'maximize', title: 'Scan', body: 'Nutrition, ingredients, allergens and a clear score for packaged food.' },
  { icon: 'shopping-bag', title: 'Shop', body: 'See the nutrition and cost of your whole basket as you go.' },
  { icon: 'check-square', title: 'Plan', body: 'Shopping lists you can tick off and move into your basket.' },
];

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const finish = useStore((s) => s.finishOnboarding);

  const go = (to: '/' | '/profile') => {
    finish();
    router.replace(to);
  };

  return (
    <View style={[s.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
      <StatusBar style="dark" />
      <View style={s.brand}>
        <Feather name="maximize" size={14} color={ink.ink} />
        <Text style={s.brandText}>Scan Buddy</Text>
      </View>
      <Text style={s.title} accessibilityRole="header">
        Scan. Shop. Track.{'\n'}
        <Text style={{ color: ink.inkSoft }}>Choose better.</Text>
      </Text>

      <View style={{ gap: 12, marginTop: 28 }}>
        {POINTS.map((p) => (
          <View key={p.title} style={s.point}>
            <View style={s.icon}>
              <Feather name={p.icon} size={20} color={ink.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.pointTitle}>{p.title}</Text>
              <Text style={s.pointBody}>{p.body}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={{ flex: 1 }} />
      <Text style={s.note}>
        Everything is optional and stays on this phone. No account needed.
      </Text>
      <View style={{ gap: 10, marginTop: 12 }}>
        <PrimaryButton label="Set up my preferences" onPress={() => go('/profile')} />
        <SecondaryButton label="Skip for now" onPress={() => go('/')} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: ink.page, paddingHorizontal: 20 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: ink.tint, paddingHorizontal: 14, height: 36, borderRadius: 18 },
  brandText: { fontFamily: fonts.bodyBold, fontSize: 15, color: ink.ink },
  title: { fontFamily: fonts.heavy, fontSize: 36, lineHeight: 38, color: ink.ink, marginTop: 28, letterSpacing: -0.5 },
  point: { flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: ink.paper, borderRadius: 20, padding: 14 },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: ink.tint, alignItems: 'center', justifyContent: 'center' },
  pointTitle: { fontFamily: fonts.display, fontSize: 17, color: ink.ink },
  pointBody: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: ink.inkSoft, marginTop: 2 },
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: ink.inkSoft, textAlign: 'center' },
});
