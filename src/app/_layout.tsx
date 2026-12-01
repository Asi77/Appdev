import {
  Archivo_300Light,
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
  Archivo_900Black,
} from '@expo-google-fonts/archivo';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { BottomNav } from '@/components/BottomNav';
import { useStore } from '@/lib/store';
import { ink } from '@/lib/theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Archivo_300Light,
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_900Black,
  });
  const hydrated = useStore((st) => st.hydrated);
  // Fonts are bundled and saved data is local, so this is near-instant.
  if ((!fontsLoaded && !fontError) || !hydrated) return null;

  return (
    <>
      <StatusBar style="dark" />
      {/* Every screen draws its own top area, so the native header is off. */}
      <View style={{ flex: 1, backgroundColor: ink.page }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: ink.page } }} />
        {/* Outside the Stack, so it stays fixed while pages slide underneath. */}
        <BottomNav />
      </View>
    </>
  );
}
