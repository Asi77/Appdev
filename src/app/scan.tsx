import Feather from '@expo/vector-icons/Feather';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { PrimaryButton, RoundButton, TextButton } from '@/components/kit';
import { fonts, ink } from '@/lib/theme';

export default function Scan() {
  const [permission, requestPermission] = useCameraPermissions();
  const [focused, setFocused] = useState(true);
  const [torch, setTorch] = useState(false);
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState('');
  const digits = code.replace(/\D/g, '');
  const handled = useRef(false);
  const insets = useSafeAreaInsets();

  // Only one camera preview can run at a time, so unmount it when this screen loses focus.
  useFocusEffect(
    useCallback(() => {
      handled.current = false;
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const onScanned = ({ data }: BarcodeScanningResult) => {
    if (handled.current) return;
    const code = data.replace(/\D/g, '');
    if (code.length < 8) return;
    handled.current = true;
    router.replace({ pathname: '/product/[code]', params: { code } });
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!permission) return <View style={s.black} />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={s.permission}>
        <StatusBar style="dark" />
        <View style={s.permIcon}>
          <Feather name="camera" size={30} color={ink.ink} />
        </View>
        <Text style={s.permTitle}>Camera access</Text>
        <Text style={s.permText}>Scan Buddy needs the camera to read barcodes. Nothing is recorded or uploaded.</Text>
        <View style={{ gap: 8 }}>
          <PrimaryButton label="Allow camera" icon="camera" onPress={requestPermission} />
          <TextButton label="Search by name instead" onPress={() => router.replace('/search')} />
          <TextButton label="Not now" onPress={close} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={s.black}>
      <StatusBar style="light" />
      {focused && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={onScanned}
        />
      )}

      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <RoundButton icon="arrow-left" label="Back" frost onPress={close} />
        <Text style={s.title}>Food Scanner</Text>
        <RoundButton icon="x" label="Close scanner" frost onPress={close} />
      </View>

      <View style={s.middle} pointerEvents="none">
        <Brackets />
        <Text style={s.tip}>Line the barcode up inside the frame</Text>
      </View>

      <View style={[s.panel, { paddingBottom: insets.bottom + 20 }]}>
        <Pressable
          onPress={() => setTyping(true)}
          accessibilityRole="button"
          accessibilityLabel="Type the barcode number instead"
          style={({ pressed }) => [s.side, pressed && { opacity: 0.7 }]}
        >
          <Feather name="edit-3" size={20} color={ink.ink} />
          <Text style={s.sideLabel}>Type</Text>
        </Pressable>

        <Pressable
          onPress={() => setTorch(!torch)}
          accessibilityRole="switch"
          accessibilityLabel="Torch"
          accessibilityState={{ checked: torch }}
          style={({ pressed }) => [s.shutterRing, pressed && { opacity: 0.85 }]}
        >
          <View style={[s.shutter, torch && { backgroundColor: ink.barWatch }]}>
            <Feather name="zap" size={26} color={torch ? ink.ink : '#FFFFFF'} />
          </View>
        </Pressable>

        <Pressable
          onPress={() => router.replace('/search')}
          accessibilityRole="button"
          accessibilityLabel="Search by product name instead"
          style={({ pressed }) => [s.side, pressed && { opacity: 0.7 }]}
        >
          <Feather name="search" size={20} color={ink.ink} />
          <Text style={s.sideLabel}>Search</Text>
        </Pressable>
      </View>

      {typing && (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.sheetWrap}>
          <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <Text style={s.sheetTitle}>Type the barcode</Text>
            <Text style={s.sheetBody}>The 8 to 13 digits under the stripes.</Text>
            <TextInput
              value={code}
              onChangeText={setCode}
              autoFocus
              keyboardType="number-pad"
              returnKeyType="search"
              placeholder="e.g. 5000159461122"
              placeholderTextColor={ink.inkSoft}
              accessibilityLabel="Barcode number"
              onSubmitEditing={() => digits.length >= 8 && router.replace({ pathname: '/product/[code]', params: { code: digits } })}
              style={s.sheetInput}
            />
            {code.length > 0 && digits.length < 8 && <Text style={s.sheetError}>Barcodes have 8 to 13 digits.</Text>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <Pressable onPress={() => setTyping(false)} accessibilityRole="button" style={[s.sheetBtn, s.sheetBtnGhost]}>
                <Text style={s.sheetBtnGhostText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => router.replace({ pathname: '/product/[code]', params: { code: digits } })}
                disabled={digits.length < 8}
                accessibilityRole="button"
                accessibilityState={{ disabled: digits.length < 8 }}
                style={[s.sheetBtn, { flex: 1 }, digits.length < 8 && { opacity: 0.4 }]}
              >
                <Text style={s.sheetBtnText}>Look up</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

/** Four soft corner brackets with a scan line, like a camera viewfinder. */
function Brackets() {
  const c = { position: 'absolute' as const, width: 44, height: 44, borderColor: '#FFFFFF' };
  return (
    <View style={s.frame}>
      <View style={[c, { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 24 }]} />
      <View style={[c, { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 24 }]} />
      <View style={[c, { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 24 }]} />
      <View style={[c, { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 24 }]} />
      <View style={s.scanLine} />
    </View>
  );
}

const s = StyleSheet.create({
  black: { flex: 1, backgroundColor: '#000' },

  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: { fontFamily: fonts.bodyMedium, fontSize: 16, color: '#FFFFFF' },

  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 80 },
  frame: { width: 290, height: 190, justifyContent: 'center' },
  scanLine: { height: 2, marginHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 1 },
  tip: {
    fontFamily: fonts.bodyMedium,
    color: ink.ink,
    marginTop: 24,
    fontSize: 14,
    backgroundColor: ink.frost,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    overflow: 'hidden',
  },

  panel: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 20,
    borderRadius: 32,
    backgroundColor: ink.frost,
  },
  side: { width: 64, alignItems: 'center', gap: 6, minHeight: 44, justifyContent: 'center' },
  sideLabel: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.ink },
  sheetWrap: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: ink.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20 },
  sheetTitle: { fontFamily: fonts.display, fontSize: 22, color: ink.ink },
  sheetBody: { fontFamily: fonts.body, fontSize: 15, color: ink.inkSoft, marginTop: 4 },
  sheetInput: { marginTop: 14, height: 52, borderWidth: 1, borderColor: ink.ink, borderRadius: 16, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 18, color: ink.ink },
  sheetError: { fontFamily: fonts.bodyMedium, fontSize: 13, color: ink.avoid, marginTop: 4 },
  sheetBtn: { minHeight: 52, borderRadius: 26, backgroundColor: ink.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  sheetBtnText: { fontFamily: fonts.bodyBold, fontSize: 16, color: '#FFFFFF' },
  sheetBtnGhost: { backgroundColor: ink.paper, borderWidth: 1.5, borderColor: ink.brand },
  sheetBtnGhostText: { fontFamily: fonts.bodyBold, fontSize: 16, color: ink.ink },
  shutterRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 3,
    borderColor: ink.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutter: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: ink.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },

  permission: { flex: 1, padding: 24, justifyContent: 'center', alignItems: 'stretch', backgroundColor: ink.page },
  permIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: ink.tint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  permTitle: { fontFamily: fonts.heavy, fontSize: 36, lineHeight: 38, color: ink.ink, marginBottom: 8 },
  permText: { fontFamily: fonts.body, fontSize: 16, color: ink.inkSoft, marginBottom: 24, lineHeight: 24 },
});
