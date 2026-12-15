
// ==================================================
// TOROSYS V6.0
// Sistema de Gestión del Restaurante TOROTORO
// Sprint 3 - Configuración de Firebase
// ==================================================

// Importación de los servicios de Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Configuración del proyecto Firebase
const firebaseConfig = {
    apiKey: "AIzaSyD3ej1Kl_ZEuFm9YZ-L-qo2o9g6qnblWew",
    authDomain: "torosys-v6.firebaseapp.com",
    projectId: "torosys-v6",
    storageBucket: "torosys-v6.firebasestorage.app",
    messagingSenderId: "269247651009",
    appId: "1:269247651009:web:bd2012fd9d428c59d74840"
};

// Inicialización de Firebase
const app = initializeApp(firebaseConfig);

// Inicialización de Authentication
const auth = getAuth(app);

// Inicialización de Cloud Firestore
const db = getFirestore(app);

// Exportación de servicios
export { app, auth, db };

