import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Config sourced directly from our provisioned applet configuration
const firebaseConfig = {
  apiKey: "AIzaSyDAyubgdUSv1LB7bPoLyp1_SF8lMdhokpw",
  authDomain: "gen-lang-client-0924323899.firebaseapp.com",
  projectId: "gen-lang-client-0924323899",
  storageBucket: "gen-lang-client-0924323899.firebasestorage.app",
  messagingSenderId: "905605910102",
  appId: "1:905605910102:web:d9f0afcbffed5682ff75f7"
};

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize Auth
export const auth = getAuth(app);

// Initialize Firestore targeting our custom database ID
export const db = getFirestore(app, "ai-studio-webdotagency-be7610f7-4b4d-40fb-95db-239c2619d8da");


