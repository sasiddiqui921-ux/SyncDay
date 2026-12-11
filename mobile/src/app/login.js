import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button } from '../components/ui';
import { API_URL } from '../lib/api';

export default function LoginScreen() {
  const { status, login, register, continueAsGuest } = useAuth();
  const { colors } = useTheme();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (status === 'signedIn') return <Redirect href="/" />;

  const submit = async () => {
    setError('');
    if (!email.trim() || !password) return setError('Enter your email and password');
    setBusy(true);
    try {
      if (mode === 'login') await login(email.trim(), password);
      else await register(name.trim(), email.trim(), password);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const input = [styles.input, { backgroundColor: colors.input, color: colors.text }];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={[styles.logo, { backgroundColor: colors.accent }]}>
            <Ionicons name="calendar" size={36} color="#FFFFFF" />
          </View>
          <Text style={[styles.brand, { color: colors.accent }]}>SyncDay</Text>
          <Text style={[styles.title, { color: colors.text }]}>{mode === 'login' ? 'Welcome back' : 'Create account'}</Text>
          <Text style={{ color: colors.subtext, marginBottom: 24, textAlign: 'center' }}>
            Your events sync to every phone you log in on.
          </Text>

          {mode === 'register' ? (
            <TextInput style={input} placeholder="Name" placeholderTextColor={colors.subtext} value={name} onChangeText={setName} />
          ) : null}
          <TextInput
            style={input}
            placeholder="Email"
            placeholderTextColor={colors.subtext}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={input}
            placeholder="Password (6+ characters)"
            placeholderTextColor={colors.subtext}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />
          {error ? <Text style={{ color: colors.danger, marginBottom: 12 }}>{error}</Text> : null}

          <Button title={mode === 'login' ? 'Log in' : 'Sign up'} onPress={submit} loading={busy} />

          <Pressable onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} style={{ padding: 14 }}>
            <Text style={{ color: colors.accent, textAlign: 'center', fontWeight: '600' }}>
              {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Log in'}
            </Text>
          </Pressable>

          {status !== 'guest' ? (
            <Button title="Continue without account" variant="secondary" onPress={continueAsGuest} />
          ) : null}
          <Text style={{ color: colors.subtext, fontSize: 11, textAlign: 'center', marginTop: 24 }}>Server: {API_URL}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, justifyContent: 'center', flexGrow: 1 },
  logo: { width: 72, height: 72, borderRadius: 20, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 16 },
  brand: { fontSize: 16, fontWeight: '800', textAlign: 'center', letterSpacing: 1, marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  input: { borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, fontSize: 16, marginBottom: 12 },
});
