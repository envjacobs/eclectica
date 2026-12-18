import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  deleteField,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

window.__ecgFirebaseImports = {
  initializeApp,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  deleteField,
  serverTimestamp
};

const scripts = [
  'app-01-core-and-data.js',
  'app-02-card-rendering.js',
  'app-03-homepage-and-pages.js',
  'app-04-search-and-datasets.js',
  'app-05-storage-and-decks.js',
  'app-06-playtest-and-import.js',
  'app-07-ui-and-events.js',
  'app-08-initialization.js'
];

for (const source of scripts) {
  const moduleUrl = new URL(source, import.meta.url);
  moduleUrl.search = new URL(import.meta.url).search;
  await import(moduleUrl);
}

delete window.__ecgFirebaseImports;
