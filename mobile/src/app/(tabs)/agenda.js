import { useMemo, useState } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { useEvents } from '../../context/EventsContext';
import { occurrencesBetween, isDone } from '../../lib/recurrence';
import { todayStr, addDays, relativeDayLabel } from '../../lib/dates';
import EventCard from '../../components/EventCard';
import CategoryFilterBar from '../../components/CategoryFilterBar';
import { Chip, EmptyState, Fab } from '../../components/ui';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

export default function AgendaScreen() {
  const { colors } = useTheme();
  const { events, filterEvents, categoryFilter, setCategoryFilter, setDone, sync, syncState, canSync } = useEvents();
  const router = useRouter();
  const [days, setDays] = useState(30);
  const [hideDone, setHideDone] = useState(false);

  const sections = useMemo(() => {
    const today = todayStr();
    const byDay = new Map();
    for (const occ of occurrencesBetween(filterEvents(events), today, addDays(today, days - 1))) {
      if (hideDone && occ.event.type === 'task' && isDone(occ.event, occ.date)) continue;
      if (!byDay.has(occ.date)) byDay.set(occ.date, []);
      byDay.get(occ.date).push(occ);
    }
    return [...byDay].map(([date, data]) => ({ title: date, data }));
  }, [events, filterEvents, days, hideDone]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <CategoryFilterBar value={categoryFilter} onChange={setCategoryFilter} />
      <View style={styles.row}>
        {RANGES.map((r) => (
          <Chip key={r.days} small label={r.label} selected={days === r.days} onPress={() => setDays(r.days)} />
        ))}
        <Chip small label="Hide done" icon="checkmark-done" selected={hideDone} onPress={() => setHideDone(!hideDone)} />
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.key}
        stickySectionHeadersEnabled
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        refreshControl={
          canSync ? <RefreshControl refreshing={syncState.syncing} onRefresh={sync} tintColor={colors.accent} /> : undefined
        }
        renderSectionHeader={({ section }) => (
          <Text style={[styles.header, { color: colors.text, backgroundColor: colors.background }]}>
            {relativeDayLabel(section.title)}
          </Text>
        )}
        ListEmptyComponent={<EmptyState icon="list-outline" text={`No events in the next ${days} days.`} />}
        renderItem={({ item }) => (
          <EventCard
            event={item.event}
            date={item.date}
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: item.event.id, date: item.date } })}
            onToggleDone={() => setDone(item.event.id, item.date, !isDone(item.event, item.date))}
          />
        )}
      />
      <Fab onPress={() => router.push({ pathname: '/event/[id]', params: { id: 'new', date: todayStr() } })} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16 },
  header: { fontSize: 15, fontWeight: '800', paddingVertical: 8 },
});
