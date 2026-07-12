// firebase-config.js
import { initializeApp } from "";
import {
  getFirestore, collection, addDoc, getDocs, query, orderBy, limit, where
} from "";
import {
  getAuth, signInAnonymously, onAuthStateChanged
} from "";

const firebaseConfig = {
  apiKey: "حط مفتاح جوجل جيمناي هنا",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
  measurementId: ""
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

function ensureSignedIn() {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      if (user) {
        resolve(user);
      } else {
        signInAnonymously(auth)
          .then((cred) => resolve(cred.user))
          .catch(reject);
      }
    });
  });
}

export {
  app, db, auth,
  collection, addDoc, getDocs, query, orderBy, limit, where,
  ensureSignedIn
};