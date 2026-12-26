import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithCustomToken,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { getFirebaseAuth, googleProvider, isFirebaseReady } from '../lib/firebase.js';
import { apiFetch } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [favouriteIds, setFavouriteIds] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const syncServerProfile = useCallback(async (fbUser) => {
    if (!fbUser) {
      setProfile(null);
      setFavouriteIds([]);
      setNotifications([]);
      setUnreadCount(0);
      setIsAdmin(false);
      return;
    }
    try {
      const tokenRes = await fbUser.getIdTokenResult();
      const data = await apiFetch('/api/auth-sync-profile', { method: 'POST', body: {} });
      setProfile(data.profile);
      setFavouriteIds(data.favouriteIds || []);
      setIsAdmin(Boolean(data.profile?.isAdmin || tokenRes.claims?.admin));

      const notif = await apiFetch('/api/notifications-list');
      setNotifications(notif.notifications || []);
      setUnreadCount(notif.unreadCount || 0);
    } catch {
      setProfile({
        uid: fbUser.uid,
        email: fbUser.email || '',
        name: fbUser.displayName || fbUser.email || 'User',
        photoURL: fbUser.photoURL || '',
      });
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseReady()) {
      setLoading(false);
      return;
    }
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      await syncServerProfile(fbUser);
      setLoading(false);
    });
    return () => unsub();
  }, [syncServerProfile]);

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    const cred = await signInWithPopup(auth, googleProvider);
    await syncServerProfile(cred.user);
    return cred.user;
  }, [syncServerProfile]);

  const signInWithOtpCustomToken = useCallback(
    async (customToken) => {
      const auth = getFirebaseAuth();
      const cred = await signInWithCustomToken(auth, customToken);
      await syncServerProfile(cred.user);
      return cred.user;
    },
    [syncServerProfile]
  );

  const signOut = useCallback(async () => {
    if (!isFirebaseReady()) return;
    await firebaseSignOut(getFirebaseAuth());
    setUser(null);
    setProfile(null);
    setFavouriteIds([]);
    setNotifications([]);
    setUnreadCount(0);
    setIsAdmin(false);
  }, []);

  const toggleFavourite = useCallback(
    async (spaceId) => {
      if (!user) {
        const err = new Error('Please sign in to save favourites.');
        err.needsAuth = true;
        throw err;
      }
      const res = await apiFetch('/api/favourites-toggle', {
        method: 'POST',
        body: { spaceId },
      });
      setFavouriteIds((prev) =>
        res.saved ? [...new Set([...prev, spaceId])] : prev.filter((id) => id !== spaceId)
      );
      return res.saved;
    },
    [user]
  );

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch('/api/notifications-list');
      setNotifications(res.notifications || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      // ignore background refresh error
    }
  }, [user]);

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    await apiFetch('/api/notifications-list', { method: 'POST', body: { markAll: true } });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin,
        favouriteIds,
        notifications,
        unreadCount,
        signInWithGoogle,
        signInWithOtpCustomToken,
        signOut,
        toggleFavourite,
        refreshNotifications,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
