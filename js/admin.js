import { db, auth } from "./firebase-config.js";

import { obtenerPerfil } from "./auth.js";

import { obtenerMesas } from "./mesas.js";

import {
    obtenerComandas,
    ESTADOS_COMANDA
} from "./comandas.js";

import {
    collection,
    doc,
    getDocs,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Colección de usuarios
const coleccionUsuarios = collection(db, "usuarios");

// Roles permitidos
export const ROLES_USUARIO = Object.freeze({
    ADMIN: "admin",
    MOZO: "mozo",
    COCINA: "cocina"
});

// Verificar autorización del administrador
export async function verificarAccesoAdmin() {

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("Usuario no autenticado.");
    }

    const perfil = await obtenerPerfil(usuario.uid);

    if (
        auth.currentUser?.uid !== usuario.uid ||
        !perfil ||
        perfil.activo !== true ||
        perfil.rol !== ROLES_USUARIO.ADMIN
    ) {
        throw new Error("Acceso administrativo denegado.");
    }

    return perfil;

}

// Obtener todos los usuarios
export async function obtenerUsuarios() {

    await verificarAccesoAdmin();

    const snapshot = await getDocs(coleccionUsuarios);

    return snapshot.docs.map(documento => ({
        ...documento.data(),
        id: documento.id
    }));

}

// Activar o desactivar un usuario
export async function actualizarEstadoUsuario(uid, activo) {

    await verificarAccesoAdmin();

    if (typeof uid !== "string" || !uid.trim()) {
        throw new Error("Identificador de usuario no válido.");
    }

    if (typeof activo !== "boolean") {
        throw new Error("Estado de usuario no válido.");
    }

    if (uid === auth.currentUser?.uid && !activo) {
        throw new Error(
            "No puedes desactivar tu propia cuenta."
        );
    }

    const referencia = doc(db, "usuarios", uid);

    await runTransaction(db, async transaccion => {

        const snapshot = await transaccion.get(referencia);

        if (!snapshot.exists()) {
            throw new Error("El usuario no existe.");
        }

        transaccion.update(referencia, {
            activo: activo,
            actualizadoEn: serverTimestamp()
        });

    });

}

// Actualizar el rol de un usuario
export async function actualizarRolUsuario(uid, nuevoRol) {

    await verificarAccesoAdmin();

    if (typeof uid !== "string" || !uid.trim()) {
        throw new Error("Identificador de usuario no válido.");
    }

    if (!Object.values(ROLES_USUARIO).includes(nuevoRol)) {
        throw new Error("Rol de usuario no válido.");
    }

    if (uid === auth.currentUser?.uid) {
        throw new Error(
            "No puedes modificar tu propio rol."
        );
    }

    const referencia = doc(db, "usuarios", uid);

    await runTransaction(db, async transaccion => {

        const snapshot = await transaccion.get(referencia);

        if (!snapshot.exists()) {
            throw new Error("El usuario no existe.");
        }

        transaccion.update(referencia, {
            rol: nuevoRol,
            actualizadoEn: serverTimestamp()
        });

    });

}

// Consultar mesas desde administración
export async function obtenerMesasAdmin() {

    await verificarAccesoAdmin();

    return await obtenerMesas();

}

// Consultar comandas desde administración
export async function obtenerComandasAdmin() {

    await verificarAccesoAdmin();

    return await obtenerComandas();

}

// Generar indicadores administrativos
export async function obtenerIndicadoresAdmin() {

    await verificarAccesoAdmin();

    const [usuarios, mesas, comandas] = await Promise.all([
        obtenerUsuarios(),
        obtenerMesas(),
        obtenerComandas()
    ]);

    return {

        usuarios: {
            total: usuarios.length,

            activos: usuarios.filter(
                usuario => usuario.activo === true
            ).length,

            inactivos: usuarios.filter(
                usuario => usuario.activo !== true
            ).length,

            administradores: usuarios.filter(
                usuario => usuario.rol === "admin"
            ).length,

            mozos: usuarios.filter(
                usuario => usuario.rol === "mozo"
            ).length,

            cocina: usuarios.filter(
                usuario => usuario.rol === "cocina"
            ).length
        },

        mesas: {
            total: mesas.length,

            libres: mesas.filter(
                mesa => mesa.estado === "libre"
            ).length,

            ocupadas: mesas.filter(
                mesa => mesa.estado === "ocupada"
            ).length,

            reservadas: mesas.filter(
                mesa => mesa.estado === "reservada"
            ).length
        },

        comandas: {
            total: comandas.length,

            pendientes: comandas.filter(
                comanda =>
                    comanda.estado === ESTADOS_COMANDA.PENDIENTE
            ).length,

            preparando: comandas.filter(
                comanda =>
                    comanda.estado === ESTADOS_COMANDA.PREPARANDO
            ).length,

            listas: comandas.filter(
                comanda =>
                    comanda.estado === ESTADOS_COMANDA.LISTA
            ).length,

            entregadas: comandas.filter(
                comanda =>
                    comanda.estado === ESTADOS_COMANDA.ENTREGADA
            ).length,

            canceladas: comandas.filter(
                comanda =>
                    comanda.estado === ESTADOS_COMANDA.CANCELADA
            ).length
        }

    };

}
