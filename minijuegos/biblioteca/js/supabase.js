
"use strict";

/* =====================================
   CONEXIÓN CON SUPABASE
   SINDICATO ENIGMA
===================================== */

const SUPABASE_URL = "https://fezjtqfxjrgwslyzcczp.supabase.co";

const SUPABASE_KEY = "sb_publishable_rJWwFqjUQQksAwlR3r0z9w_jcrL5cbr";

/* CREAR CLIENTE */

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

/* DIAGNÓSTICO VISUAL */

async function comprobarConexion() {

    const estado = document.getElementById("estadoConexion");
    const diagnostico = document.getElementById("diagnostico");

    try {

        estado.textContent = "Comprobando...";

        const { data, error } = await window.supabaseClient
            .from("books")
            .select("id")
            .limit(1);

        if (error) {
            throw error;
        }

        estado.textContent = "Conectado";

        diagnostico.textContent =
            "Conexión correcta con Supabase.";

        diagnostico.className = "diagnostico exito";

        console.log("Supabase conectado correctamente.");

    } catch (error) {

        estado.textContent = "Error de conexión";

        diagnostico.textContent =
            "No se pudo consultar la base de datos: " + error.message;

        diagnostico.className = "diagnostico error";

        console.error(error);

    }

}

/* INICIAR COMPROBACIÓN */

window.comprobarConexion = comprobarConexion;
