import { initializeApp } from 'firebase/app'
import { getFirestore }  from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyDxJoN1o1jS44rWAFfQzpflJNgWd5OskPg",
  authDomain: "dasboardkinerjaniaga.firebaseapp.com",
  projectId: "dasboardkinerjaniaga",
  storageBucket: "dasboardkinerjaniaga.firebasestorage.app",
  messagingSenderId: "325321111399",
  appId: "1:325321111399:web:7d151c439ce6ad42d361c2",
  measurementId: "G-1RZTV8QN93"
}

export const app = initializeApp(firebaseConfig)
export const db  = getFirestore(app)
export default app
