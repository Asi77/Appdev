import { Alert, Platform } from 'react-native';

/** Asks before a destructive action. Web has no native dialog buttons, so it uses window.confirm. */
export function confirm(title: string, message: string, action: string, run: () => void) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`)) run();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: run },
  ]);
}
