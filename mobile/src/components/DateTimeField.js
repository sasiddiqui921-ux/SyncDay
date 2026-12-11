import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { parseDate, timeToDate, toDateStr, toTimeStr, formatDate, formatTime, todayStr } from '../lib/dates';

/**
 * mode 'date' -> value/onChange use 'YYYY-MM-DD'; mode 'time' -> 'HH:mm'.
 * Android opens the system dialog on tap; iOS shows the compact inline picker.
 */
export default function DateTimeField({ mode = 'date', value, onChange, minimumDate }) {
  const { colors, scheme } = useTheme();
  const [open, setOpen] = useState(false);
  const dateValue = mode === 'date' ? parseDate(value) : timeToDate(todayStr(), value);
  const min = minimumDate ? parseDate(minimumDate) : undefined;

  const handleChange = (event, selected) => {
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'dismissed' || !selected) return;
    onChange(mode === 'date' ? toDateStr(selected) : toTimeStr(selected));
  };

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={dateValue}
        mode={mode}
        display="compact"
        onChange={handleChange}
        minimumDate={min}
        themeVariant={scheme}
        accentColor={colors.accent}
        style={{ alignSelf: 'flex-start' }}
      />
    );
  }

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.field, { backgroundColor: colors.input }]}>
        <Ionicons name={mode === 'date' ? 'calendar-outline' : 'time-outline'} size={16} color={colors.subtext} />
        <Text style={[styles.text, { color: colors.text }]}>
          {mode === 'date' ? formatDate(value, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : formatTime(value)}
        </Text>
      </Pressable>
      {open ? <DateTimePicker value={dateValue} mode={mode} onChange={handleChange} minimumDate={min} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  text: { marginLeft: 8, fontSize: 15, fontWeight: '600' },
});
