import { useLayoutEffect, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useEvents, EVENT_DEFAULTS } from '../../context/EventsContext';
import { CATEGORIES, EVENT_COLORS, PRIORITIES, getCategory } from '../../constants/categories';
import { REMINDER_PRESETS, reminderLabel } from '../../lib/notifications';
import { WEEKDAY_SHORT, FREQ_UNIT, describeRecurrence, isRecurring, isDone } from '../../lib/recurrence';
import { todayStr, addMinutesToTime, weekday, formatDate, pad, addDays } from '../../lib/dates';
import DateTimeField from '../../components/DateTimeField';
import { Button, Chip, Label } from '../../components/ui';

const FREQS = [
  { key: 'none', label: 'Never' },
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

function newDraft(date) {
  const nextHour = `${pad(Math.min(new Date().getHours() + 1, 22))}:00`;
  const personal = getCategory('personal');
  return {
    ...EVENT_DEFAULTS,
    date,
    startTime: nextHour,
    endTime: addMinutesToTime(nextHour, 60),
    category: personal.key,
    color: personal.color,
  };
}

export default function EventScreen() {
  const { id, date: occurrenceParam } = useLocalSearchParams();
  const isNew = id === 'new';
  const { colors } = useTheme();
  const { getEvent, saveEvent, deleteEvent, skipOccurrence, setDone } = useEvents();
  const router = useRouter();
  const navigation = useNavigation();

  const existing = isNew ? null : getEvent(id);
  const occurrenceDate = occurrenceParam || existing?.date || todayStr();
  const [form, setForm] = useState(() =>
    existing ? { ...existing, tagsText: (existing.tags || []).join(', ') } : { ...newDraft(occurrenceDate), tagsText: '' }
  );
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const rec = form.recurrence || { freq: 'none', interval: 1, byWeekday: [], until: null };
  const setRec = (patch) => {
    const next = { ...rec, ...patch };
    set({ recurrence: next.freq === 'none' ? null : next });
  };

  useLayoutEffect(() => {
    navigation.setOptions({ title: isNew ? `New ${form.type}` : `Edit ${form.type}` });
  }, [navigation, isNew, form.type]);

  if (!isNew && !existing) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.subtext }}>This event was deleted.</Text>
      </View>
    );
  }

  const save = () => {
    if (!form.title.trim()) return Alert.alert('Add a title');
    if (!form.allDay && form.endTime <= form.startTime) return Alert.alert('End time must be after start time');
    if (rec.freq === 'weekly' && !rec.byWeekday?.length) return Alert.alert('Pick at least one weekday');
    if (rec.until && rec.until < form.date) return Alert.alert('The repeat end date is before the start date');
    const { tagsText, ...data } = form;
    saveEvent({
      ...data,
      title: data.title.trim(),
      tags: [...new Set(tagsText.split(/[,\s]+/).map((t) => t.replace(/^#/, '').trim().toLowerCase()).filter(Boolean))],
      reminders: [...new Set(data.reminders)].sort((a, b) => b - a),
    });
    router.back();
  };

  const remove = () => {
    const done = (fn) => () => {
      fn();
      router.back();
    };
    if (isRecurring(existing)) {
      Alert.alert('Delete repeating event', '', [
        { text: `Only ${formatDate(occurrenceDate)}`, onPress: done(() => skipOccurrence(id, occurrenceDate)) },
        { text: 'All occurrences', style: 'destructive', onPress: done(() => deleteEvent(id)) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else {
      Alert.alert('Delete this event?', '', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: done(() => deleteEvent(id)) },
      ]);
    }
  };

  const toggleReminder = (min) =>
    set({ reminders: form.reminders.includes(min) ? form.reminders.filter((m) => m !== min) : [...form.reminders, min] });

  const toggleWeekday = (d) => {
    const days = rec.byWeekday || [];
    setRec({ byWeekday: days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort() });
  };

  const input = [styles.input, { backgroundColor: colors.input, color: colors.text }];
  const occurrenceDone = existing && form.type === 'task' && isDone(existing, occurrenceDate);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.wrap}>
          <Chip label="Event" icon="calendar-outline" selected={form.type === 'event'} onPress={() => set({ type: 'event' })} />
          <Chip label="Task" icon="checkbox-outline" selected={form.type === 'task'} onPress={() => set({ type: 'task' })} />
        </View>

        <TextInput
          style={[input, styles.title]}
          placeholder="Title"
          placeholderTextColor={colors.subtext}
          value={form.title}
          onChangeText={(title) => set({ title })}
          autoFocus={isNew}
        />
        <TextInput
          style={[input, { minHeight: 80, textAlignVertical: 'top' }]}
          placeholder="Description"
          placeholderTextColor={colors.subtext}
          value={form.description}
          onChangeText={(description) => set({ description })}
          multiline
        />

        {existing && form.type === 'task' ? (
          <Button
            title={occurrenceDone ? `Done on ${formatDate(occurrenceDate)} — undo` : `Mark done for ${formatDate(occurrenceDate)}`}
            icon={occurrenceDone ? 'arrow-undo-outline' : 'checkmark-circle-outline'}
            variant="secondary"
            onPress={() => {
              const updated = setDone(id, occurrenceDate, !occurrenceDone);
              if (updated) set({ completedDates: updated.completedDates });
            }}
            style={{ marginBottom: 12 }}
          />
        ) : null}

        <Label>When</Label>
        <View style={styles.line}>
          <Text style={[styles.lineLabel, { color: colors.text }]}>{isRecurring(form) ? 'Starts' : 'Date'}</Text>
          <DateTimeField value={form.date} onChange={(date) => set({ date })} />
        </View>
        <View style={styles.line}>
          <Text style={[styles.lineLabel, { color: colors.text }]}>All day</Text>
          <Switch value={form.allDay} onValueChange={(allDay) => set({ allDay })} trackColor={{ true: colors.accent }} />
        </View>
        {!form.allDay ? (
          <>
            <View style={styles.line}>
              <Text style={[styles.lineLabel, { color: colors.text }]}>Start</Text>
              <DateTimeField
                mode="time"
                value={form.startTime}
                onChange={(startTime) => {
                  // Keep the same duration when the start moves.
                  const [sh, sm] = form.startTime.split(':').map(Number);
                  const [eh, em] = form.endTime.split(':').map(Number);
                  const duration = Math.max(15, eh * 60 + em - (sh * 60 + sm));
                  set({ startTime, endTime: addMinutesToTime(startTime, duration) });
                }}
              />
            </View>
            <View style={styles.line}>
              <Text style={[styles.lineLabel, { color: colors.text }]}>End</Text>
              <DateTimeField mode="time" value={form.endTime} onChange={(endTime) => set({ endTime })} />
            </View>
          </>
        ) : null}

        <Label>Repeat</Label>
        <View style={styles.wrap}>
          {FREQS.map((f) => (
            <Chip
              key={f.key}
              small
              label={f.label}
              selected={rec.freq === f.key}
              onPress={() =>
                setRec({
                  freq: f.key,
                  byWeekday: f.key === 'weekly' && !rec.byWeekday?.length ? [weekday(form.date)] : rec.byWeekday,
                })
              }
            />
          ))}
        </View>
        {rec.freq !== 'none' ? (
          <View style={[styles.box, { borderColor: colors.border, backgroundColor: colors.card }]}>
            <View style={styles.line}>
              <Text style={[styles.lineLabel, { color: colors.text }]}>Every</Text>
              <Pressable onPress={() => setRec({ interval: Math.max(1, (rec.interval || 1) - 1) })} hitSlop={8}>
                <Ionicons name="remove-circle-outline" size={28} color={colors.accent} />
              </Pressable>
              <Text style={[styles.interval, { color: colors.text }]}>{rec.interval || 1}</Text>
              <Pressable onPress={() => setRec({ interval: Math.min(99, (rec.interval || 1) + 1) })} hitSlop={8}>
                <Ionicons name="add-circle-outline" size={28} color={colors.accent} />
              </Pressable>
              <Text style={{ color: colors.text, marginLeft: 8 }}>
                {FREQ_UNIT[rec.freq]}
                {(rec.interval || 1) > 1 ? 's' : ''}
              </Text>
            </View>
            {rec.freq === 'weekly' ? (
              <View style={[styles.wrap, { marginTop: 4 }]}>
                {WEEKDAY_SHORT.map((label, d) => {
                  const on = rec.byWeekday?.includes(d);
                  return (
                    <Pressable
                      key={label}
                      onPress={() => toggleWeekday(d)}
                      style={[styles.weekday, { backgroundColor: on ? colors.accent : colors.input }]}
                    >
                      <Text style={{ color: on ? '#FFFFFF' : colors.text, fontWeight: '700', fontSize: 12 }}>{label[0]}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <View style={[styles.line, { marginTop: 8 }]}>
              <Text style={[styles.lineLabel, { color: colors.text }]}>Ends</Text>
              <Chip small label="Never" selected={!rec.until} onPress={() => setRec({ until: null })} />
              <Chip small label="On date" selected={!!rec.until} onPress={() => setRec({ until: rec.until || addDays(form.date, 30) })} />
            </View>
            {rec.until ? (
              <View style={{ marginBottom: 6 }}>
                <DateTimeField value={rec.until} minimumDate={form.date} onChange={(until) => setRec({ until })} />
              </View>
            ) : null}
            <Text style={{ color: colors.subtext, marginTop: 4 }}>{describeRecurrence(rec)}</Text>
            {existing && isRecurring(existing) ? (
              <Text style={{ color: colors.subtext, marginTop: 4, fontSize: 12 }}>Changes apply to every occurrence.</Text>
            ) : null}
          </View>
        ) : null}

        <Label>Reminders</Label>
        <View style={styles.wrap}>
          {REMINDER_PRESETS.map((min) => (
            <Chip
              key={min}
              small
              icon={form.reminders.includes(min) ? 'notifications' : 'notifications-outline'}
              label={reminderLabel(min)}
              selected={form.reminders.includes(min)}
              onPress={() => toggleReminder(min)}
            />
          ))}
        </View>
        {form.allDay && form.reminders.length ? (
          <Text style={{ color: colors.subtext, fontSize: 12, marginBottom: 6 }}>All-day reminders count from 9:00 AM.</Text>
        ) : null}

        <Label>Category</Label>
        <View style={styles.wrap}>
          {CATEGORIES.map((c) => (
            <Chip
              key={c.key}
              label={c.label}
              icon={c.icon}
              color={c.color}
              selected={form.category === c.key}
              onPress={() => set({ category: c.key, color: c.color })}
            />
          ))}
        </View>

        <Label>Color</Label>
        <View style={styles.wrap}>
          {EVENT_COLORS.map((color) => (
            <Pressable
              key={color}
              onPress={() => set({ color })}
              style={[styles.swatch, { backgroundColor: color, borderColor: form.color === color ? colors.text : 'transparent' }]}
            >
              {form.color === color ? <Ionicons name="checkmark" size={16} color="#FFFFFF" /> : null}
            </Pressable>
          ))}
        </View>

        <Label>Priority</Label>
        <View style={styles.wrap}>
          {PRIORITIES.map((p) => (
            <Chip key={p.key} label={p.label} color={p.color} selected={form.priority === p.key} onPress={() => set({ priority: p.key })} />
          ))}
        </View>

        <Label>Tags</Label>
        <TextInput
          style={input}
          placeholder="e.g. family, gym, project-x"
          placeholderTextColor={colors.subtext}
          autoCapitalize="none"
          value={form.tagsText}
          onChangeText={(tagsText) => set({ tagsText })}
        />

        <Button title={isNew ? 'Add' : 'Save changes'} icon="checkmark" onPress={save} style={{ marginTop: 16 }} />
        {!isNew ? <Button title="Delete" variant="danger" icon="trash-outline" onPress={remove} style={{ marginTop: 10 }} /> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, marginBottom: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 44, marginBottom: 4 },
  lineLabel: { width: 70, fontSize: 15, fontWeight: '600' },
  box: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, marginBottom: 8 },
  interval: { fontSize: 18, fontWeight: '800', marginHorizontal: 12, minWidth: 22, textAlign: 'center' },
  weekday: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginBottom: 6 },
  swatch: { width: 32, height: 32, borderRadius: 16, marginRight: 10, marginBottom: 10, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
