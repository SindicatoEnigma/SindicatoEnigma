
"use strict";

/* =====================================
   CONEXIÓN CON SUPABASE
   SINDICATO ENIGMA
===================================== */

// Dirección del proyecto
const SUPABASE_URL = "https://fezjtqfxjrgwslyzcczp.supabase.co";

// Clave pública
const SUPABASE_KEY = "sb_publishable_rJWwFqjUQQksAwlR3r0z9w_jcrL5cbr";

// Crear conexión
window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("Conexión con Supabase inicializada.");
