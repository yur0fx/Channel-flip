// Source of assets/firebase.js, the only file that talks to Firebase. Rebuild after changing it:
//   npm i firebase esbuild && npx esbuild tools/account/firebase-src.js --bundle --minify --format=esm --target=es2020 --outfile=assets/firebase.js
import { initializeApp } from "firebase/app";
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, onAuthStateChanged,
  GoogleAuthProvider, EmailAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, deleteUser, reauthenticateWithCredential, reauthenticateWithPopup
} from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, deleteDoc, runTransaction, serverTimestamp } from "firebase/firestore/lite";

export function connect(config) {
  const { emulator, ...options } = config, app = initializeApp(options);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  const db = getFirestore(app);
  if (emulator) { connectAuthEmulator(auth, emulator.auth, { disableWarnings: true }); connectFirestoreEmulator(db, "localhost", emulator.store); }
  const mine = () => doc(db, "users", auth.currentUser.uid);
  return {
    onUser: cb => onAuthStateChanged(auth, u => cb(u && { uid: u.uid, email: u.email || "", google: !u.providerData.some(p => p.providerId === "password") })),
    google: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signIn: (e, p) => signInWithEmailAndPassword(auth, e, p),
    signUp: (e, p) => createUserWithEmailAndPassword(auth, e, p),
    reset: e => sendPasswordResetEmail(auth, e),
    signOut: () => signOut(auth),
    // reads the saved document, lets `merge` combine it with this device's data, and writes the result, all or nothing
    sync: merge => runTransaction(db, async tx => {
      const ref = mine(), snap = await tx.get(ref), next = merge(snap.exists() ? snap.data() : null);
      if (next.changed) tx.set(ref, { ...next.data, updated: serverTimestamp() });
      return next;
    }),
    async remove(password) {
      const u = auth.currentUser;
      if (password !== undefined) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
      else await reauthenticateWithPopup(u, new GoogleAuthProvider());
      await deleteDoc(mine());
      await deleteUser(u);
    }
  };
}
