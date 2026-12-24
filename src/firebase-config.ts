import type { FirebaseOptions } from 'firebase/app'

/**
 * The Firebase project that shares the movie list. These values are public by design: firestore.rules
 * decides what a visitor may change. With null, each device keeps its own list.
 */
export const firebaseConfig: FirebaseOptions | null = import.meta.env.VITE_FIRESTORE_EMULATOR
  ? { projectId: 'demo-wheel', apiKey: 'demo' }
  : {
      apiKey: 'AIzaSyAMdSeu_CntvExbijhtXaCCg-pluS18GJc',
      authDomain: 'xmas-wheel-701a2.firebaseapp.com',
      projectId: 'xmas-wheel-701a2',
      storageBucket: 'xmas-wheel-701a2.firebasestorage.app',
      messagingSenderId: '802781630682',
      appId: '1:802781630682:web:c7bedf53c6c08924d9d5e3',
    }
