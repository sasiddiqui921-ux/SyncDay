import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { getCategory, getPriority } from '../constants/categories';
import { formatTime, relativeDayLabel } from '../lib/dates';
import { isDone, isRecurring } from '../lib/recurrence';

export default function EventCard({ event, date, onPress, onToggleDone, showDate }) {
  const { colors } = useTheme();
  const category = getCategory(event.category);
  const priority = getPriority(event.priority);
  const done = event.type === 'task' && isDone(event, date);
  const time = event.allDay ? 'All day' : `${formatTime(event.startTime)} – ${formatTime(event.endTime)}`;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={[styles.bar, { backgroundColor: event.color }]} />
      {event.type === 'task' ? (
        <Pressable onPress={onToggleDone} hitSlop={10} style={styles.check}>
          <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={done ? colors.success : colors.subtext} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          style={[styles.title, { color: done ? colors.subtext : colors.text }, done && styles.strike]}
        >
          {event.title || 'Untitled'}
        </Text>
        <Text style={[styles.meta, { color: colors.subtext }]} numberOfLines={1}>
          {showDate ? `${relativeDayLabel(date)} · ` : ''}
          {time}
        </Text>
        <View style={styles.row}>
          <Ionicons name={category.icon} size={12} color={category.color} />
          <Text style={[styles.small, { color: colors.subtext }]}>{category.label}</Text>
          <View style={[styles.priority, { backgroundColor: priority.color }]} />
          <Text style={[styles.small, { color: colors.subtext }]}>{priority.label}</Text>
          {isRecurring(event) ? <Ionicons name="repeat" size={13} color={colors.subtext} style={{ marginLeft: 8 }} /> : null}
          {event.reminders?.length ? (
            <Ionicons name="notifications-outline" size={12} color={colors.subtext} style={{ marginLeft: 8 }} />
          ) : null}
          {event.tags?.length ? (
            <Text style={[styles.small, { color: colors.accent }]} numberOfLines={1}>
              {event.tags.map((t) => `#${t}`).join(' ')}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    paddingRight: 12,
    marginBottom: 10,
    overflow: 'hidden',
  },
  bar: { width: 5, alignSelf: 'stretch', borderRadius: 3, marginRight: 12, marginLeft: 0 },
  check: { marginRight: 10 },
  title: { fontSize: 16, fontWeight: '700' },
  strike: { textDecorationLine: 'line-through' },
  meta: { fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: 6, flexWrap: 'nowrap' },
  small: { fontSize: 12, marginLeft: 4, flexShrink: 1 },
  priority: { width: 7, height: 7, borderRadius: 4, marginLeft: 10 },
});
