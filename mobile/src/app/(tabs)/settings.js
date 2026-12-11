import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, ACCENTS } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useEvents } from '../../context/EventsContext';
import { sendTestNotification, countScheduled, ensurePermission } from '../../lib/notifications';
import { API_URL } from '../../lib/api';
import { Button, Card, Chip, Label } from '../../components/ui';

function Row({ icon, label, value, color }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={color || colors.subtext} />
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Text style={{ color: color || colors.subtext, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

export default function SettingsScreen() {
  const { colors, mode, setMode, accentKey, setAccentKey } = useTheme();
  const { status, user, signOut } = useAuth();
  const { online, pendingCount, syncState, sync, canSync } = useEvents();
  const router = useRouter();
  const [scheduled, setScheduled] = useState(0);

  useFocusEffect(
    useCallback(() => {
      countScheduled().then(setScheduled).catch(() => {});
    }, [])
  );

  const confirmLogout = () => {
    const warning = pendingCount
      ? `${pendingCount} change(s) are not synced yet. They stay on this phone and upload next time you log in to this account.`
      : 'You can log back in any time.';
    Alert.alert('Log out?', warning, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: signOut },
    ]);
  };

  const test = async () => {
    const ok = await sendTestNotification();
    Alert.alert(
      ok ? 'Test scheduled' : 'Notifications are off',
      ok
        ? 'A reminder arrives in 5 seconds. Lock your phone or close the app to see it like a real reminder.'
        : 'Allow notifications for Expo Go in your phone settings.'
    );
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Label>Account</Label>
      <Card>
        {status === 'signedIn' ? (
          <>
            <Row icon="person-circle-outline" label={user.name || 'Signed in'} value={user.email} />
            <Button title="Log out" variant="danger" icon="log-out-outline" onPress={confirmLogout} style={{ marginTop: 10 }} />
          </>
        ) : (
          <>
            <Text style={{ color: colors.text, marginBottom: 10 }}>
              You&apos;re using the app without an account. Events are saved only on this phone.
            </Text>
            <Button title="Log in to sync" icon="cloud-upload-outline" onPress={() => router.push('/login')} />
          </>
        )}
      </Card>

      <Label>Sync</Label>
      <Card>
        <Row
          icon={online ? 'wifi' : 'cloud-offline-outline'}
          label="Connection"
          value={online ? 'Online' : 'Offline'}
          color={online ? colors.success : colors.danger}
        />
        <Row icon="time-outline" label="Waiting to upload" value={String(pendingCount)} />
        <Row
          icon="checkmark-done-outline"
          label="Last synced"
          value={syncState.lastSyncedAt ? new Date(syncState.lastSyncedAt).toLocaleTimeString() : canSync ? '—' : 'Not signed in'}
        />
        {syncState.error ? <Text style={{ color: colors.danger, marginVertical: 6 }}>{syncState.error}</Text> : null}
        {canSync ? (
          <Button title="Sync now" icon="sync" variant="secondary" loading={syncState.syncing} onPress={sync} style={{ marginTop: 8 }} />
        ) : null}
        <Text style={{ color: colors.subtext, fontSize: 11, marginTop: 8 }}>Server: {API_URL}</Text>
      </Card>

      <Label>Appearance</Label>
      <Card>
        <View style={styles.wrap}>
          {[
            ['system', 'System', 'phone-portrait-outline'],
            ['light', 'Light', 'sunny-outline'],
            ['dark', 'Dark', 'moon-outline'],
          ].map(([key, label, icon]) => (
            <Chip key={key} label={label} icon={icon} selected={mode === key} onPress={() => setMode(key)} />
          ))}
        </View>
        <Text style={{ color: colors.subtext, marginVertical: 6 }}>Accent color</Text>
        <View style={styles.wrap}>
          {Object.entries(ACCENTS).map(([key, color]) => (
            <Pressable
              key={key}
              onPress={() => setAccentKey(key)}
              style={[styles.swatch, { backgroundColor: color, borderColor: accentKey === key ? colors.text : 'transparent' }]}
            >
              {accentKey === key ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
            </Pressable>
          ))}
        </View>
      </Card>

      <Label>Reminders</Label>
      <Card>
        <Row icon="notifications-outline" label="Scheduled on this phone" value={String(scheduled)} />
        <Button title="Send a test reminder" icon="alarm-outline" variant="secondary" onPress={test} style={{ marginTop: 8 }} />
        <Button
          title="Ask for notification permission"
          variant="secondary"
          onPress={async () =>
            Alert.alert((await ensurePermission()) ? 'Notifications allowed' : 'Notifications blocked — enable them in phone settings')
          }
          style={{ marginTop: 8 }}
        />
      </Card>

      <Label>Home screen widget</Label>
      <Card>
        <Text style={{ color: colors.subtext }}>
          Widgets need a development build (they can&apos;t run inside Expo Go). See the README for how to add one later.
        </Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  rowLabel: { flex: 1, marginLeft: 10, fontSize: 15 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  swatch: { width: 38, height: 38, borderRadius: 19, marginRight: 12, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
});
