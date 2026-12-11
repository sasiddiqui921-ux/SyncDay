import { useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { useNavigation, useRouter } from 'expo-router';
import { useTheme, calendarTheme } from '../../context/ThemeContext';
import { useEvents } from '../../context/EventsContext';
import { occurrencesBetween, isDone } from '../../lib/recurrence';
import { todayStr, addDays, startOfMonth, endOfMonth, formatDateLong } from '../../lib/dates';
import EventCard from '../../components/EventCard';
import CategoryFilterBar from '../../components/CategoryFilterBar';
import { EmptyState, Fab } from '../../components/ui';

const MAX_DOTS = 4;

export default function CalendarScreen() {
  const { colors, scheme, accentKey } = useTheme();
  const { events, filterEvents, categoryFilter, setCategoryFilter, setDone } = useEvents();
  const router = useRouter();
  const navigation = useNavigation();
  const [selected, setSelected] = useState(todayStr());
  const [month, setMonth] = useState(startOfMonth(todayStr()));
  const [jump, setJump] = useState(0); // bump to force the calendar back to today

  const visible = useMemo(() => filterEvents(events), [events, filterEvents]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          onPress={() => {
            setSelected(todayStr());
            setMonth(startOfMonth(todayStr()));
            setJump((j) => j + 1);
          }}
          style={{ paddingHorizontal: 16 }}
        >
          <Text style={{ color: colors.accent, fontWeight: '700' }}>Today</Text>
        </Pressable>
      ),
    });
  }, [navigation, colors.accent]);

  // Dots for the visible month plus the spill-over days of the neighbours.
  const markedDates = useMemo(() => {
    const marks = {};
    const occ = occurrencesBetween(visible, addDays(month, -7), addDays(endOfMonth(month), 7));
    for (const { event, date, key } of occ) {
      const day = (marks[date] ||= { dots: [] });
      if (day.dots.length < MAX_DOTS && !day.dots.some((d) => d.color === event.color)) {
        day.dots.push({ key, color: event.color, selectedDotColor: '#FFFFFF' });
      }
    }
    marks[selected] = { ...(marks[selected] || { dots: [] }), selected: true, selectedColor: colors.accent };
    return marks;
  }, [visible, month, selected, colors.accent]);

  const dayItems = useMemo(() => occurrencesBetween(visible, selected, selected), [visible, selected]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Calendar
        key={`${scheme}-${accentKey}-${jump}`}
        current={selected}
        markingType="multi-dot"
        markedDates={markedDates}
        onDayPress={(d) => setSelected(d.dateString)}
        onMonthChange={(m) => setMonth(startOfMonth(m.dateString))}
        enableSwipeMonths
        firstDay={0}
        theme={calendarTheme(colors)}
        style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}
      />
      <CategoryFilterBar value={categoryFilter} onChange={setCategoryFilter} />
      <FlatList
        data={dayItems}
        keyExtractor={(item) => item.key}
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 100 }}
        ListHeaderComponent={<Text style={[styles.dayTitle, { color: colors.text }]}>{formatDateLong(selected)}</Text>}
        ListEmptyComponent={<EmptyState text="Nothing planned. Tap + to add an event." />}
        renderItem={({ item }) => (
          <EventCard
            event={item.event}
            date={item.date}
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: item.event.id, date: item.date } })}
            onToggleDone={() => setDone(item.event.id, item.date, !isDone(item.event, item.date))}
          />
        )}
      />
      <Fab onPress={() => router.push({ pathname: '/event/[id]', params: { id: 'new', date: selected } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  dayTitle: { fontSize: 17, fontWeight: '800', marginBottom: 10 },
});
