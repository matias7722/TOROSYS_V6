
import { auth } from "./firebase-config.js";

import { obtenerPerfil } from "./auth.js";

import {
    ESTADOS_COMANDA,
    escucharComandas,
    actualizarEstadoComanda
} from "./comandas.js";

// Estados gestionados por cocina
const ESTADOS_COCINA = Object.freeze([
    ESTADOS_COMANDA.PENDIENTE,
    ESTADOS_COMANDA.PREPARANDO,
    ESTADOS_COMANDA.LISTA
]);

// Verificar autorización del usuario
async function verificarAccesoCocina() {

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("Usuario no autenticado.");
    }

    const perfil = await obtenerPerfil(usuario.uid);

    if (
        auth.currentUser?.uid !== usuario.uid ||
        !perfil ||
        perfil.activo !== true ||
        perfil.rol !== "cocina"
    ) {
        throw new Error("Acceso no autorizado a cocina.");
    }

    return perfil;

}

// Organizar comandas por estado
export function clasificarComandas(comandas) {

    return {
        pendientes: comandas.filter(
            comanda =>
                comanda.estado === ESTADOS_COMANDA.PENDIENTE
        ),

        preparando: comandas.filter(
            comanda =>
                comanda.estado === ESTADOS_COMANDA.PREPARANDO
        ),

        listas: comandas.filter(
            comanda =>
                comanda.estado === ESTADOS_COMANDA.LISTA
        )
    };

}

// Escuchar comandas de cocina en tiempo real
export async function escucharComandasCocina(
    callback,
    onError
) {

    if (typeof callback !== "function") {
        throw new Error("Callback no válido.");
    }

    await verificarAccesoCocina();

    const uid = auth.currentUser.uid;

    return escucharComandas(

        (comandas) => {

            if (auth.currentUser?.uid !== uid) {
                return;
            }

            const comandasActivas = comandas.filter(
                comanda =>
                    ESTADOS_COCINA.includes(comanda.estado)
            );

            const clasificadas =
                clasificarComandas(comandasActivas);

            callback(clasificadas);

        },

        (error) => {

            console.error(
                "Error al recibir comandas de cocina:",
                error
            );

            if (typeof onError === "function") {
                onError(error);
            }

        }

    );

}

// Iniciar preparación de una comanda
export async function iniciarPreparacion(idComanda) {

    await verificarAccesoCocina();

    if (typeof idComanda !== "string" || !idComanda.trim()) {
        throw new Error("Identificador de comanda no válido.");
    }

    await actualizarEstadoComanda(
        idComanda,
        ESTADOS_COMANDA.PREPARANDO
    );

}

// Marcar una comanda como lista
export async function marcarComandaLista(idComanda) {

    await verificarAccesoCocina();

    if (typeof idComanda !== "string" || !idComanda.trim()) {
        throw new Error("Identificador de comanda no válido.");
    }

    await actualizarEstadoComanda(
        idComanda,
        ESTADOS_COMANDA.LISTA
    );

}

// Obtener indicadores del panel de cocina
export function obtenerIndicadoresCocina(comandas) {

    const clasificadas = clasificarComandas(comandas);

    return {
        pendientes: clasificadas.pendientes.length,

        preparando: clasificadas.preparando.length,

        listas: clasificadas.listas.length,

        total:
            clasificadas.pendientes.length +
            clasificadas.preparando.length +
            clasificadas.listas.length
    };

}

