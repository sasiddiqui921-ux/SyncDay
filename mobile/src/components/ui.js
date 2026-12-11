import { Pressable, StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

export function Chip({ label, selected, color, icon, onPress, small }) {
  const { colors } = useTheme();
  const tint = color || colors.accent;
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        small && styles.chipSmall,
        { borderColor: selected ? tint : colors.border, backgroundColor: selected ? tint + '22' : colors.card },
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={selected ? tint : colors.subtext} style={{ marginRight: 4 }} /> : null}
      {color && !icon ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <Text style={{ color: selected ? tint : colors.text, fontWeight: selected ? '700' : '500', fontSize: small ? 12 : 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }) {
  const { colors } = useTheme();
  const bg = variant === 'primary' ? colors.accent : variant === 'danger' ? colors.danger + '1A' : colors.input;
  const fg = variant === 'primary' ? '#FFFFFF' : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: pressed || disabled ? 0.7 : 1 }, style]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 6 }} /> : null}
          <Text style={{ color: fg, fontWeight: '700', fontSize: 15 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>;
}

export function Label({ children }) {
  const { colors } = useTheme();
  return <Text style={[styles.label, { color: colors.subtext }]}>{children}</Text>;
}

export function EmptyState({ icon = 'calendar-clear-outline', text }) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={40} color={colors.border} />
      <Text style={{ color: colors.subtext, marginTop: 8, textAlign: 'center' }}>{text}</Text>
    </View>
  );
}

export function Fab({ onPress }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} style={[styles.fab, { backgroundColor: colors.accent }]} accessibilityLabel="Add event">
      <Ionicons name="add" size={30} color="#FFFFFF" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
    marginBottom: 8,
  },
  chipSmall: { paddingHorizontal: 10, paddingVertical: 5 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginTop: 4 },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 32 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
