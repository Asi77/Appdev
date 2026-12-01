import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { fonts, ink, shadow } from '@/lib/theme';

export type IconName = keyof typeof Feather.glyphMap;

/** Round 44pt icon button. `frost` gives the translucent white disc used over photos and the camera. */
export function RoundButton({
  icon,
  label,
  onPress,
  frost,
  color = ink.ink,
  style,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  frost?: boolean;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [k.round, frost ? k.roundFrost : k.roundPaper, pressed && { opacity: 0.7 }, style]}
    >
      <Feather name={icon} size={20} color={color} />
    </Pressable>
  );
}

export function BackButton({ frost }: { frost?: boolean }) {
  return (
    <RoundButton
      icon="arrow-left"
      label="Back"
      frost={frost}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}

/** Kept for small inline actions (remove from basket). */
export function IconButton({
  icon,
  label,
  onPress,
  color = ink.ink,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [k.iconButton, pressed && { opacity: 0.6 }]}
    >
      <Feather name={icon} size={20} color={color} />
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[k.card, style]}>{children}</View>;
}

export function Section({
  title,
  hint,
  children,
  action,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <View style={k.section}>
      <View style={k.sectionHead}>
        <Text style={k.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
        {action}
      </View>
      {hint && <Text style={k.hint}>{hint}</Text>}
      <View style={{ marginTop: 12 }}>{children}</View>
    </View>
  );
}

type BtnProps = {
  label: string;
  onPress: PressableProps['onPress'];
  icon?: IconName;
  disabled?: boolean;
  /** A finished state (e.g. "Added") rather than an unavailable one. */
  done?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function PrimaryButton({ label, onPress, icon, disabled, done, style }: BtnProps) {
  const off = disabled || done;
  const fg = done ? ink.fits : disabled ? ink.inkSoft : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off }}
      android_ripple={{ color: '#2C8A5C' }}
      style={({ pressed }) => [
        k.primary,
        done && k.primaryDone,
        disabled && k.primaryDisabled,
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {icon && <Feather name={icon} size={18} color={fg} />}
      <Text style={[k.primaryText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SecondaryButton({ label, onPress, icon, disabled, style }: BtnProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      android_ripple={{ color: ink.rule }}
      style={({ pressed }) => [k.secondary, disabled && { opacity: 0.4 }, pressed && { backgroundColor: ink.page }, style]}
    >
      {icon && <Feather name={icon} size={18} color={ink.ink} />}
      <Text style={k.secondaryText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function TextButton({ label, onPress, color = ink.ink }: BtnProps & { color?: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={k.textButton} hitSlop={6}>
      <Text style={[k.textButtonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** A full-width selectable card: one of a set (radio) or one of many (checkbox). */
export function ChoiceRow({
  label,
  hint,
  selected,
  onPress,
  kind = 'radio',
  icon,
}: {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
  kind?: 'radio' | 'checkbox';
  icon?: IconName;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={kind}
      accessibilityState={{ checked: selected }}
      android_ripple={{ color: ink.rule }}
      style={({ pressed }) => [k.choice, selected && k.choiceOn, pressed && !selected && { opacity: 0.8 }]}
    >
      {icon && (
        <View style={[k.choiceIcon, selected && { backgroundColor: ink.paper }]}>
          <Feather name={icon} size={18} color={ink.ink} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={k.choiceLabel}>{label}</Text>
        {hint && <Text style={k.choiceHint}>{hint}</Text>}
      </View>
      <View style={[kind === 'radio' ? k.radio : k.check, selected && k.markOn]}>
        {selected &&
          (kind === 'radio' ? <View style={k.radioDot} /> : <Feather name="check" size={14} color="#FFFFFF" />)}
      </View>
    </Pressable>
  );
}

/** A compact multi-select chip. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [k.chip, selected && k.chipOn, pressed && !selected && { opacity: 0.75 }]}
    >
      {selected && <Feather name="check" size={15} color="#FFFFFF" />}
      <Text style={[k.chipText, selected && { color: '#FFFFFF' }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  suffix,
  error,
  ...input
}: TextInputProps & { label: string; suffix?: string; error?: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={k.fieldLabel}>{label}</Text>
      <View style={[k.inputWrap, error ? { borderColor: ink.avoid } : null]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor={ink.inkSoft}
          style={k.input}
        />
        {suffix && <Text style={k.suffix}>{suffix}</Text>}
      </View>
      {error && <Text style={k.error}>{error}</Text>}
    </View>
  );
}

export const k = StyleSheet.create({
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  roundPaper: { backgroundColor: ink.paper, ...shadow },
  roundFrost: { backgroundColor: ink.frost },

  card: { backgroundColor: ink.paper, borderRadius: 24, padding: 16, ...shadow },

  section: { paddingHorizontal: 20, paddingTop: 28 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionTitle: { fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: ink.ink, flexShrink: 1, letterSpacing: -0.4 },
  hint: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: ink.inkSoft, marginTop: 4 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: ink.inkSoft },

  primary: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: ink.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  primaryDone: { backgroundColor: ink.goodSoft },
  primaryDisabled: { backgroundColor: ink.lightNone },
  primaryText: { fontFamily: fonts.bodyBold, fontSize: 16 },
  secondary: {
    minHeight: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: ink.ink,
    backgroundColor: ink.paper,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  secondaryText: { fontFamily: fonts.bodyBold, fontSize: 16, color: ink.ink },
  textButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textButtonText: { fontFamily: fonts.bodyBold, fontSize: 16, textDecorationLine: 'underline' },

  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: ink.paper,
    marginBottom: 10,
    ...shadow,
  },
  choiceOn: { borderColor: ink.brand, backgroundColor: ink.tint },
  choiceIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ink.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: ink.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: ink.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { borderColor: ink.brand, backgroundColor: ink.brand },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  choiceLabel: { fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: ink.ink },
  choiceHint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: ink.inkSoft },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: ink.ink,
    backgroundColor: ink.paper,
  },
  chipOn: { backgroundColor: ink.brand, borderColor: ink.brand },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 15, color: ink.ink },

  fieldLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.ink, marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ink.ink,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: ink.paper,
  },
  input: { flex: 1, minWidth: 0, width: '100%', minHeight: 50, fontFamily: fonts.body, fontSize: 17, color: ink.ink },
  suffix: { fontFamily: fonts.body, fontSize: 15, color: ink.inkSoft },
  error: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18, color: ink.avoid, marginTop: 4 },
});

// ---------------------------------------------------------------------------
// Controls added for Scan Buddy

/** − qty + control. 44pt targets. */
export function Stepper({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <View style={x.stepper} accessibilityRole="adjustable" accessibilityLabel={`${label}, quantity ${value}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
      <Pressable onPress={() => onChange(value - 1)} accessibilityLabel={value <= 1 ? `Remove ${label}` : `One fewer ${label}`}
        style={({ pressed }) => [x.stepBtn, pressed && { opacity: 0.6 }]}>
        <Feather name={value <= 1 ? 'trash-2' : 'minus'} size={16} color={ink.ink} />
      </Pressable>
      <Text style={x.stepValue}>{value}</Text>
      <Pressable onPress={() => onChange(value + 1)} accessibilityLabel={`One more ${label}`}
        style={({ pressed }) => [x.stepBtn, pressed && { opacity: 0.6 }]}>
        <Feather name="plus" size={16} color={ink.ink} />
      </Pressable>
    </View>
  );
}

/** A row of mutually exclusive options. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={x.seg} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => !o.disabled && onChange(o.value)}
            disabled={o.disabled}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: !!o.disabled }}
            style={[x.segItem, on && x.segOn, o.disabled && { opacity: 0.4 }]}
          >
            <Text style={[x.segText, on && { color: '#FFFFFF' }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A labelled on/off row. */
export function SwitchRow({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={() => !disabled && onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      style={[x.switchRow, disabled && { opacity: 0.45 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={k.choiceLabel}>{label}</Text>
        {hint && <Text style={k.choiceHint}>{hint}</Text>}
      </View>
      <View style={[x.track, value && { backgroundColor: ink.brand }]}>
        <View style={[x.knob, value && { transform: [{ translateX: 20 }] }]} />
      </View>
    </Pressable>
  );
}

export function ProgressBar({ value, color = ink.tintDeep, height = 8 }: { value: number; color?: string; height?: number }) {
  return (
    <View style={[x.bar, { height, borderRadius: height / 2 }]}>
      <View style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}

export function Empty({ icon, title, body, children }: { icon: IconName; title: string; body: string; children?: ReactNode }) {
  return (
    <View style={x.empty}>
      <View style={x.emptyIcon}>
        <Feather name={icon} size={26} color={ink.ink} />
      </View>
      <Text style={x.emptyTitle}>{title}</Text>
      <Text style={[k.body, { textAlign: 'center' }]}>{body}</Text>
      {children && <View style={{ marginTop: 8, alignSelf: 'stretch', gap: 8 }}>{children}</View>}
    </View>
  );
}

/** Screen title with an optional back button and right-hand action. */
export function Header({ title, back, right }: { title: string; back?: boolean; right?: ReactNode }) {
  return (
    <View style={x.header}>
      {back ? <BackButton /> : null}
      <Text style={x.headerTitle} accessibilityRole="header" numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

const x = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: ink.page, borderRadius: 22, height: 44 },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontFamily: fonts.bodyBold, fontSize: 16, color: ink.ink, minWidth: 20, textAlign: 'center' },
  seg: { flexDirection: 'row', backgroundColor: ink.paper, borderRadius: 24, padding: 4, gap: 4 },
  segItem: { flex: 1, minHeight: 40, borderRadius: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segOn: { backgroundColor: ink.brand },
  segText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: ink.ink },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 10 },
  track: { width: 48, height: 28, borderRadius: 14, backgroundColor: ink.control, padding: 4 },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
  bar: { backgroundColor: ink.lightNone, overflow: 'hidden' },
  empty: { alignItems: 'center', gap: 8, padding: 24, backgroundColor: ink.paper, borderRadius: 24 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: ink.tint, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: ink.ink, textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, minHeight: 52 },
  headerTitle: { flex: 1, fontFamily: fonts.heavy, fontSize: 30, lineHeight: 34, color: ink.ink, letterSpacing: -0.3 },
});
