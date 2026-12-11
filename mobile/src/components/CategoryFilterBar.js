import { ScrollView } from 'react-native';
import { CATEGORIES } from '../constants/categories';
import { Chip } from './ui';

/** Horizontal category chips. `value` is an array of keys; empty means "All". */
export default function CategoryFilterBar({ value, onChange, style }) {
  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // flexShrink: 0 stops the list below from squashing the chips (they rendered as empty pills).
      style={[{ flexGrow: 0, flexShrink: 0 }, style]}
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 10, alignItems: 'center' }}
      keyboardShouldPersistTaps="handled"
    >
      <Chip small label="All" selected={value.length === 0} onPress={() => onChange([])} />
      {CATEGORIES.map((c) => (
        <Chip key={c.key} small label={c.label} color={c.color} selected={value.includes(c.key)} onPress={() => toggle(c.key)} />
      ))}
    </ScrollView>
  );
}
