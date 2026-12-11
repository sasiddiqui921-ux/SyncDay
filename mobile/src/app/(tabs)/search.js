import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useEvents } from '../../context/EventsContext';
import { occurrencesBetween, nextOccurrence, isDone, compareOccurrences } from '../../lib/recurrence';
import { todayStr, addDays, startOfMonth, endOfMonth } from '../../lib/dates';
import EventCard from '../../components/EventCard';
import CategoryFilterBar from '../../components/CategoryFilterBar';
import DateTimeField from '../../components/DateTimeField';
import { Chip, EmptyState } from '../../components/ui';

const MAX_RESULTS = 200;

function rangeFor(key, custom) {
  const t = todayStr();
  switch (key) {
    case 'today': return [t, t];
    case 'week': return [t, addDays(t, 6)];
    case 'month': return [startOfMonth(t), endOfMonth(t)];
    case 'past': return [addDays(t, -30), t];
    case 'custom': return [custom.from, custom.to];
    default: return null; // any time
  }
}

const RANGE_OPTIONS = [
  { key: 'any', label: 'Any time' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Next 7 days' },
  { key: 'month', label: 'This month' },
  { key: 'past', label: 'Past 30 days' },
  { key: 'custom', label: 'Custom' },
];

function matches(ev, words) {
  if (!words.length) return true;
  const haystack = [ev.title, ev.description, ...(ev.tags || [])].join(' ').toLowerCase();
  return words.every((w) => haystack.includes(w));
}

export default function SearchScreen() {
  const { colors } = useTheme();
  const { events, setDone } = useEvents();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [categories, setCategories] = useState([]);
  const [rangeKey, setRangeKey] = useState('any');
  const [custom, setCustom] = useState({ from: todayStr(), to: addDays(todayStr(), 30) });

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const filtered = events.filter(
      (ev) => (!categories.length || categories.includes(ev.category)) && matches(ev, words)
    );
    const range = rangeFor(rangeKey, custom);
    if (range) {
      const [from, to] = range[0] <= range[1] ? range : [range[1], range[0]];
      return occurrencesBetween(filtered, from, to).slice(0, MAX_RESULTS);
    }
    // Any time: one row per event, at its next occurrence (or its start date if it's over).
    return filtered
      .map((event) => {
        const date = nextOccurrence(event, todayStr()) || event.date;
        return { event, date, key: event.id };
      })
      .sort(compareOccurrences)
      .slice(0, MAX_RESULTS);
  }, [events, query, categories, rangeKey, custom]);

  const header = (
    <View>
      <View style={[styles.searchBox, { backgroundColor: colors.input }]}>
        <Ionicons name="search" size={18} color={colors.subtext} />
        <TextInput
          style={[styles.input, { color: colors.text }]}
          placeholder="Search title, notes or #tags"
          placeholderTextColor={colors.subtext}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      </View>
      <CategoryFilterBar value={categories} onChange={setCategories} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
        {RANGE_OPTIONS.map((r) => (
          <Chip key={r.key} small label={r.label} icon={r.key === 'custom' ? 'calendar-outline' : undefined} selected={rangeKey === r.key} onPress={() => setRangeKey(r.key)} />
        ))}
      </ScrollView>
      {rangeKey === 'custom' ? (
        <View style={styles.customRow}>
          <Text style={{ color: colors.subtext, marginRight: 8 }}>From</Text>
          <DateTimeField value={custom.from} onChange={(from) => setCustom((c) => ({ ...c, from }))} />
          <Text style={{ color: colors.subtext, marginHorizontal: 8 }}>to</Text>
          <DateTimeField value={custom.to} onChange={(to) => setCustom((c) => ({ ...c, to }))} />
        </View>
      ) : null}
      <Text style={[styles.count, { color: colors.subtext }]}>
        {results.length === MAX_RESULTS ? `First ${MAX_RESULTS} results` : `${results.length} result${results.length === 1 ? '' : 's'}`}
      </Text>
    </View>
  );

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.background }}
      data={results}
      keyExtractor={(item) => item.key}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: 40 }}
      ListEmptyComponent={<EmptyState icon="search-outline" text="No matching events." />}
      renderItem={({ item }) => (
        <View style={{ paddingHorizontal: 16 }}>
          <EventCard
            event={item.event}
            date={item.date}
            showDate
            onPress={() => router.push({ pathname: '/event/[id]', params: { id: item.event.id, date: item.date } })}
            onToggleDone={() => setDone(item.event.id, item.date, !isDone(item.event, item.date))}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  searchBox: { flexDirection: 'row', alignItems: 'center', margin: 16, marginBottom: 0, paddingHorizontal: 12, borderRadius: 12 },
  input: { flex: 1, paddingVertical: 12, marginLeft: 8, fontSize: 16 },
  customRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, marginBottom: 8, flexWrap: 'wrap' },
  count: { paddingHorizontal: 16, paddingVertical: 6, fontSize: 12, fontWeight: '600' },
});
