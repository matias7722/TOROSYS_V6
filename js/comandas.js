import { db, auth } from "./firebase-config.js";

import {
    collection,
    doc,
    getDoc,
    getDocs,
    onSnapshot,
    query,
    where,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { ESTADOS_MESA } from "./mesas.js";

// Colección de comandas
const coleccionComandas = collection(db, "comandas");

// Estados permitidos
export const ESTADOS_COMANDA = Object.freeze({
    PENDIENTE: "pendiente",
    PREPARANDO: "preparando",
    LISTA: "lista",
    ENTREGADA: "entregada",
    CANCELADA: "cancelada"
});

// Transiciones permitidas
const TRANSICIONES = Object.freeze({
    pendiente: ["preparando", "cancelada"],
    preparando: ["lista", "cancelada"],
    lista: ["entregada"],
    entregada: [],
    cancelada: []
});

// Validar contador de comandas activas
function validarContadorMesa(mesa) {

    const contador = mesa.comandasActivas;

    if (
        !Number.isSafeInteger(contador) ||
        contador < 0
    ) {
        throw new Error(
            "El contador de comandas activas de la mesa no es válido."
        );
    }

    return contador;

}

// Registrar una nueva comanda
export async function crearComanda(
    idMesa,
    productos,
    observaciones = ""
) {

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("Usuario no autenticado.");
    }

    if (typeof idMesa !== "string" || !idMesa.trim()) {
        throw new Error("Debe seleccionar una mesa.");
    }

    if (!Array.isArray(productos) || productos.length === 0) {
        throw new Error("Debe agregar al menos un producto.");
    }

    const detalle = productos.map(producto => {

        const nombre = String(producto.nombre || "").trim();
        const cantidad = Number(producto.cantidad);
        const precio = Number(producto.precio);

        if (
            !nombre ||
            !Number.isInteger(cantidad) ||
            cantidad <= 0 ||
            !Number.isFinite(precio) ||
            precio < 0
        ) {
            throw new Error("Producto no válido.");
        }

        return {
            nombre,
            cantidad,
            precio,
            subtotal: Math.round(precio * cantidad * 100) / 100
        };

    });

    const total = Math.round(
        detalle.reduce(
            (acumulado, producto) =>
                acumulado + producto.subtotal,
            0
        ) * 100
    ) / 100;

    const referenciaMesa = doc(db, "mesas", idMesa);

    const referenciaComanda = doc(coleccionComandas);

    await runTransaction(db, async (transaccion) => {

        const mesa = await transaccion.get(referenciaMesa);

        if (!mesa.exists()) {
            throw new Error("La mesa no existe.");
        }

        const datosMesa = mesa.data();

        const estadoMesa = datosMesa.estado;

        if (
            estadoMesa !== ESTADOS_MESA.LIBRE &&
            estadoMesa !== ESTADOS_MESA.OCUPADA
        ) {
            throw new Error("La mesa no está disponible.");
        }

        const comandasActivas =
            validarContadorMesa(datosMesa);

        if (auth.currentUser?.uid !== usuario.uid) {
            throw new Error("La sesión del usuario ha cambiado.");
        }

        transaccion.set(referenciaComanda, {
            idMesa,
            mozoId: usuario.uid,
            productos: detalle,
            observaciones: String(observaciones).trim(),
            total,
            estado: ESTADOS_COMANDA.PENDIENTE,
            creadoEn: serverTimestamp(),
            actualizadoEn: serverTimestamp()
        });

        transaccion.update(referenciaMesa, {
            estado: ESTADOS_MESA.OCUPADA,
            comandasActivas: comandasActivas + 1,
            actualizadoEn: serverTimestamp()
        });

    });

    return referenciaComanda.id;

}

// Obtener una comanda por ID
export async function obtenerComanda(idComanda) {

    const referencia = doc(db, "comandas", idComanda);

    const snapshot = await getDoc(referencia);

    if (!snapshot.exists()) {
        throw new Error("La comanda no existe.");
    }

    return {
        ...snapshot.data(),
        id: snapshot.id
    };

}

// Obtener todas las comandas autorizadas
export async function obtenerComandas() {

    const snapshot = await getDocs(coleccionComandas);

    return snapshot.docs.map(documento => ({
        ...documento.data(),
        id: documento.id
    }));

}

// Obtener comandas de una mesa
export async function obtenerComandasPorMesa(idMesa) {

    const consulta = query(
        coleccionComandas,
        where("idMesa", "==", idMesa)
    );

    const snapshot = await getDocs(consulta);

    return snapshot.docs.map(documento => ({
        ...documento.data(),
        id: documento.id
    }));

}

// Escuchar comandas en tiempo real
export function escucharComandas(callback, onError) {

    return onSnapshot(

        coleccionComandas,

        (snapshot) => {

            const comandas = snapshot.docs.map(documento => ({
                ...documento.data(),
                id: documento.id
            }));

            callback(comandas);

        },

        (error) => {

            console.error(
                "Error al consultar las comandas:",
                error
            );

            if (typeof onError === "function") {
                onError(error);
            }

        }

    );

}

// Actualizar el estado de una comanda
export async function actualizarEstadoComanda(
    idComanda,
    nuevoEstado
) {

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("Usuario no autenticado.");
    }

    if (typeof idComanda !== "string" || !idComanda.trim()) {
        throw new Error("Identificador de comanda no válido.");
    }

    if (!Object.values(ESTADOS_COMANDA).includes(nuevoEstado)) {
        throw new Error("Estado de comanda no válido.");
    }

    const referencia = doc(db, "comandas", idComanda);

    await runTransaction(db, async (transaccion) => {

        const snapshot = await transaccion.get(referencia);

        if (!snapshot.exists()) {
            throw new Error("La comanda no existe.");
        }

        const comanda = snapshot.data();

        const estadoActual = comanda.estado;

        const permitidos = TRANSICIONES[estadoActual] || [];

        if (!permitidos.includes(nuevoEstado)) {
            throw new Error("Cambio de estado no permitido.");
        }

        const finalizaComanda =
            nuevoEstado === ESTADOS_COMANDA.ENTREGADA ||
            nuevoEstado === ESTADOS_COMANDA.CANCELADA;

        let referenciaMesa = null;
        let nuevoContador = null;

        // Consultar la mesa antes de realizar escrituras
        if (finalizaComanda) {

            referenciaMesa = doc(
                db,
                "mesas",
                comanda.idMesa
            );

            const mesa = await transaccion.get(referenciaMesa);

            if (!mesa.exists()) {
                throw new Error("La mesa asociada no existe.");
            }

            const comandasActivas =
                validarContadorMesa(mesa.data());

            if (comandasActivas <= 0) {
                throw new Error(
                    "Inconsistencia en el contador de comandas activas."
                );
            }

            nuevoContador = comandasActivas - 1;

        }

        if (auth.currentUser?.uid !== usuario.uid) {
            throw new Error("La sesión del usuario ha cambiado.");
        }

        // Actualizar la comanda
        transaccion.update(referencia, {
            estado: nuevoEstado,
            actualizadoEn: serverTimestamp()
        });

        // Actualizar el contador de la mesa
        if (finalizaComanda) {

            transaccion.update(referenciaMesa, {
                comandasActivas: nuevoContador,
                actualizadoEn: serverTimestamp()
            });

        }

    });

}
