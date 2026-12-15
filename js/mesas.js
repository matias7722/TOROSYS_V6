
import { db } from "./firebase-config.js";

import {
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    updateDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Colección de mesas
const coleccionMesas = collection(db, "mesas");

// Estados permitidos
export const ESTADOS_MESA = Object.freeze({
    LIBRE: "libre",
    OCUPADA: "ocupada",
    RESERVADA: "reservada"
});

// Obtener todas las mesas
export async function obtenerMesas() {

    const snapshot = await getDocs(coleccionMesas);

    return snapshot.docs.map(documento => ({
        ...documento.data(),
        id: documento.id
    }));

}

// Obtener una mesa por su ID
export async function obtenerMesa(idMesa) {

    const referencia = doc(db, "mesas", idMesa);

    const snapshot = await getDoc(referencia);

    if (!snapshot.exists()) {
        throw new Error("La mesa no existe.");
    }

    return {
        ...snapshot.data(),
        id: snapshot.id
    };

}

// Escuchar cambios en tiempo real
export function escucharMesas(callback, onError) {

    return onSnapshot(
        coleccionMesas,

        (snapshot) => {

            const mesas = snapshot.docs.map(documento => ({
                ...documento.data(),
                id: documento.id
            }));

            callback(mesas);

        },

        (error) => {

            console.error(
                "Error al consultar las mesas:",
                error
            );

            if (typeof onError === "function") {
                onError(error);
            }

        }
    );

}

// Actualizar el estado de una mesa
export async function actualizarEstadoMesa(
    idMesa,
    estado
) {

    if (!Object.values(ESTADOS_MESA).includes(estado)) {
        throw new Error("Estado de mesa no válido.");
    }

    const referencia = doc(db, "mesas", idMesa);

    await updateDoc(referencia, {
        estado: estado,
        actualizadoEn: serverTimestamp()
    });

}

