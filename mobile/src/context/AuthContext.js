import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { request } from '../lib/api';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth:user';
const GUEST_KEY = 'auth:guest';

const AuthContext = createContext(null);

// status: 'loading' | 'signedOut' | 'signedIn' | 'guest'
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, token: null });

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await AsyncStorage.multiRemove([USER_KEY, GUEST_KEY]);
    setState({ status: 'signedOut', user: null, token: null });
  }, []);

  useEffect(() => {
    (async () => {
      const [token, rawUser, guest] = await Promise.all([
        SecureStore.getItemAsync(TOKEN_KEY),
        AsyncStorage.getItem(USER_KEY),
        AsyncStorage.getItem(GUEST_KEY),
      ]);
      if (token && rawUser) {
        // Offline-first: trust the saved session now, check it with the server in the background.
        setState({ status: 'signedIn', user: JSON.parse(rawUser), token });
        request('/auth/me', { token })
          .then(({ user }) => {
            AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
            setState((s) => (s.token === token ? { ...s, user } : s));
          })
          .catch((e) => e.status === 401 && signOut());
      } else if (guest === '1') {
        setState({ status: 'guest', user: null, token: null });
      } else {
        setState({ status: 'signedOut', user: null, token: null });
      }
    })();
  }, [signOut]);

  const finishLogin = useCallback(async ({ token, user }) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
    await AsyncStorage.removeItem(GUEST_KEY);
    setState({ status: 'signedIn', user, token });
  }, []);

  const login = useCallback(
    async (email, password) => finishLogin(await request('/auth/login', { method: 'POST', body: { email, password } })),
    [finishLogin]
  );

  const register = useCallback(
    async (name, email, password) =>
      finishLogin(await request('/auth/register', { method: 'POST', body: { name, email, password } })),
    [finishLogin]
  );

  const continueAsGuest = useCallback(async () => {
    await AsyncStorage.setItem(GUEST_KEY, '1');
    setState({ status: 'guest', user: null, token: null });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      // Local data is kept separately per account; guests share one local store.
      accountKey: state.status === 'signedIn' ? state.user.id : 'guest',
      login,
      register,
      signOut,
      continueAsGuest,
    }),
    [state, login, register, signOut, continueAsGuest]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
