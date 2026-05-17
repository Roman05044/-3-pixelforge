/**
 * Клієнтська служба авторизації користувача на базі Firebase SDK та власного бекенду.
 * 
 * Основні процеси у файлі:
 * 1. Ініціалізація та конфігурація з'єднання з сервісами Firebase Auth.
 * 2. Автентифікація через Google Sign-In за допомогою popup-вікна Google OAuth.
 * 3. Отримання Firebase ID Token та відправлення його на Auth Service бекенду для отримання JWT-токену.
 * 4. Збереження отриманих даних користувача та JWT-токену в Zustand-магазині (`useAuthStore`).
 * 5. Реалізація розширеного демонстраційного режиму (mock login) для розробки за відсутності конфігурації Firebase.
 * 6. Забезпечення виходу користувача (Sign Out) з акаунту Firebase та очищення локальних даних.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { useAuthStore } from '../stores/authStore';
import api from './api';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'demo-api-key',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'pixelforge-app.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'pixelforge-app',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export async function loginWithGoogle() {
  const store = useAuthStore.getState();
  store.setLoading(true);

  try {
    const result = await signInWithPopup(auth, googleProvider);
    const idToken = await result.user.getIdToken();

    const response = await api.post('/auth/login', { firebaseToken: idToken });

    store.login(response.data.token, response.data.user);
    return response.data.user;
  } catch (error: any) {
    console.error('Google login error:', error);
    store.setLoading(false);

    if (error.code === 'auth/configuration-not-found' || error.code === 'auth/invalid-api-key') {
      console.warn('⚠️ Firebase не налаштовано. Використовується демо-режим.');
      const demoUser = {
        id: 'demo-user-001',
        email: 'demo@pixelforge.app',
        displayName: 'Demo User',
        photoURL: '',
      };
      store.login('demo-token', demoUser);
      return demoUser;
    }

    throw error;
  }
}

export async function logoutUser() {
  try {
    await signOut(auth);
  } catch {
    // catch block left intentionally empty
  }
  useAuthStore.getState().logout();
}

export { auth };
