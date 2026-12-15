
import { db, auth } from "./firebase-config.js";

import {
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    runTransaction,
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

// Validar identificador de mesa
function validarIdMesa(idMesa) {

    if (
        typeof idMesa !== "string" ||
        !idMesa.trim()
    ) {
        throw new Error(
            "Identificador de mesa no válido."
        );
    }

}

// Validar contador de comandas activas
function validarContadorMesa(mesa) {

    const contador = mesa.comandasActivas;

    if (
        !Number.isSafeInteger(contador) ||
        contador < 0
    ) {
        throw new Error(
            "El contador de comandas activas no es válido."
        );
    }

    return contador;

}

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

    validarIdMesa(idMesa);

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

    if (typeof callback !== "function") {
        throw new Error("Callback no válido.");
    }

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

// Verificar si una mesa puede liberarse
export function puedeLiberarMesa(mesa) {

    return Boolean(
        mesa &&
        mesa.estado === ESTADOS_MESA.OCUPADA &&
        Number.isSafeInteger(mesa.comandasActivas) &&
        mesa.comandasActivas === 0
    );

}

// Liberar una mesa de manera segura
export async function liberarMesa(idMesa) {

    validarIdMesa(idMesa);

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("Usuario no autenticado.");
    }

    const referencia = doc(db, "mesas", idMesa);

    await runTransaction(db, async (transaccion) => {

        const snapshot = await transaccion.get(referencia);

        if (!snapshot.exists()) {
            throw new Error("La mesa no existe.");
        }

        const mesa = snapshot.data();

        if (mesa.estado !== ESTADOS_MESA.OCUPADA) {
            throw new Error(
                "Solo se pueden liberar mesas ocupadas."
            );
        }

        const comandasActivas =
            validarContadorMesa(mesa);

        if (comandasActivas > 0) {
            throw new Error(
                "No se puede liberar la mesa porque tiene comandas activas."
            );
        }

        if (auth.currentUser?.uid !== usuario.uid) {
            throw new Error(
                "La sesión del usuario ha cambiado."
            );
        }

        transaccion.update(referencia, {
            estado: ESTADOS_MESA.LIBRE,
            actualizadoEn: serverTimestamp()
        });

    });

}

// Actualizar el estado de una mesa
export async function actualizarEstadoMesa(
    idMesa,
    estado
) {

    validarIdMesa(idMesa);

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("Usuario no autenticado.");
    }

    if (!Object.values(ESTADOS_MESA).includes(estado)) {
        throw new Error("Estado de mesa no válido.");
    }

    // Aplicar liberación segura
    if (estado === ESTADOS_MESA.LIBRE) {

        await liberarMesa(idMesa);

        return;

    }

    const referencia = doc(db, "mesas", idMesa);

    await runTransaction(db, async (transaccion) => {

        const snapshot = await transaccion.get(referencia);

        if (!snapshot.exists()) {
            throw new Error("La mesa no existe.");
        }

        const mesa = snapshot.data();

        const comandasActivas =
            validarContadorMesa(mesa);

        if (
            estado === ESTADOS_MESA.RESERVADA &&
            comandasActivas > 0
        ) {
            throw new Error(
                "No se puede reservar una mesa con comandas activas."
            );
        }

        if (auth.currentUser?.uid !== usuario.uid) {
            throw new Error(
                "La sesión del usuario ha cambiado."
            );
        }

        transaccion.update(referencia, {
            estado,
            actualizadoEn: serverTimestamp()
        });

    });

}
