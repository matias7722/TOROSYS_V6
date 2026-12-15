
 // =============================================
 // TOROSYS V6.0
 // Sistema de Gestión del Restaurante TOROTORO
 // Sprint 3 - Autenticación y control de roles
 // =============================================

import { auth, db } from "./firebase-config.js";

import {
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

// Paneles según el rol del usuario
const paneles = new Map([
    ["admin", "admin.html"],
    ["mozo", "mozo.html"],
    ["cocina", "cocina.html"]
]);

// Obtener perfil del usuario
export async function obtenerPerfil(uid) {
    const referencia = doc(db, "usuarios", uid);
    const documento = await getDoc(referencia);

    if (!documento.exists()) {
        throw new Error("El usuario no tiene un perfil registrado.");
    }

    const perfil = documento.data();

    if (perfil.activo !== true) {
        throw new Error("El usuario se encuentra desactivado.");
    }

    if (!paneles.has(perfil.rol)) {
        throw new Error("El usuario no tiene un rol válido.");
    }

    return perfil;
}

// Iniciar sesión
export async function iniciarSesion(correo, contrasena) {
    const credencial = await signInWithEmailAndPassword(
        auth,
        correo.trim(),
        contrasena
    );

    try {
        const perfil = await obtenerPerfil(credencial.user.uid);

        window.location.replace(paneles.get(perfil.rol));

        return perfil;

    } catch (error) {
        await signOut(auth);
        throw error;
    }
}

// Cerrar sesión
export async function cerrarSesion() {
    await signOut(auth);
    window.location.replace("index.html");
}

// Proteger páginas según el rol autorizado
export function protegerPagina(rolPermitido) {
    return onAuthStateChanged(auth, async (usuario) => {

        if (!usuario) {
            window.location.replace("index.html");
            return;
        }

        try {
            const perfil = await obtenerPerfil(usuario.uid);

            if (perfil.rol !== rolPermitido) {
                window.location.replace(paneles.get(perfil.rol));
                return;
            }

            console.log("Acceso autorizado:", perfil.rol);

        } catch (error) {
            console.error("Acceso denegado:", error);
            await cerrarSesion();
        }
    });
}

