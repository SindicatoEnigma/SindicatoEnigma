
"use strict";

/* =====================================
   BIBLIOTECA PERSONAL
   SINDICATO ENIGMA
===================================== */


/* 1. REFERENCIAS A ELEMENTOS HTML */

const $ = (id) => document.getElementById(id);

const elementos = {

   panelAcceso: $("panelAcceso"),
formInicioSesion: $("formInicioSesion"),
correoAcceso: $("correoAcceso"),
contrasenaAcceso: $("contrasenaAcceso"),
mensajeAcceso: $("mensajeAcceso"),
contenidoBiblioteca: $("contenidoBiblioteca"),
btnCerrarSesion: $("btnCerrarSesion"),
   
    estadoConexion: $("estadoConexion"),

    busqueda: $("busqueda"),
    btnBuscar: $("btnBuscar"),

    btnRegistro: $("btnRegistro"),

   formularioRegistro: $("formularioRegistro"),
btnCerrarRegistro: $("btnCerrarRegistro"),
formLibro: $("formLibro"),

   
    titulo: $("titulo"),
    autor: $("autor"),
    editorial: $("editorial"),
    anio: $("anio"),
    isbn: $("isbn"),
    materia: $("materia"),
    genero: $("genero"),
    idioma: $("idioma"),
    clasificacion: $("clasificacion"),
    palabrasClave: $("palabrasClave"),
    ubicacion: $("ubicacion"),
    observaciones: $("observaciones"),


    totalLibros: $("totalLibros"),
    totalAutores: $("totalAutores"),
    totalCategorias: $("totalCategorias"),

    ordenLibros: $("ordenLibros"),
    listaLibros: $("listaLibros"), 

   panelFicha: $("panelFicha"),
contenidoFicha: $("contenidoFicha"),
btnVolverFicha: $("btnVolverFicha"),
   btnEditarFicha: $("btnEditarFicha"),
   btnEliminarFicha: $("btnEliminarFicha")
   
};


/* 2. ESTADO DE LA APLICACIÓN */

const biblioteca = {
    libros: [],
    busquedaActual: "",
    libroSeleccionado: null
};


/* 3. INICIALIZACIÓN */

function iniciarBiblioteca() {

    console.log("Biblioteca Personal iniciada.");

    elementos.estadoConexion.textContent =
        "Esperando inicio de sesión";

    actualizarEstadisticas();

    configurarEventos();

    verificarSesion();

}


/* 4. CONFIGURACIÓN DE EVENTOS */

function configurarEventos() {

    elementos.btnBuscar.addEventListener(
        "click",
        buscarLibros
    );

    elementos.busqueda.addEventListener(
        "keydown",
        (evento) => {

            if (evento.key === "Enter") {
                buscarLibros();
            }

        }
    );

    elementos.btnRegistro.addEventListener(
        "click",
        registrarLibro
    );


    elementos.ordenLibros.addEventListener(
        "change",
        mostrarLibros
    );

   elementos.btnCerrarRegistro.addEventListener(
    "click",
    cerrarFormulario
);

   elementos.btnVolverFicha.addEventListener(
    "click",
    cerrarFicha
);

   elementos.btnEditarFicha.addEventListener(
    "click",
    activarEdicion
);

   elementos.btnEliminarFicha.addEventListener(
    "click",
    eliminarLibro
);
   

elementos.formLibro.addEventListener(
    "submit",
    guardarLibro
);

   elementos.formInicioSesion.addEventListener(
    "submit",
    iniciarSesion
);

elementos.btnCerrarSesion.addEventListener(
    "click",
    cerrarSesion
);
   
}


/* 5. ACTUALIZAR ESTADÍSTICAS */

function actualizarEstadisticas() {

    const libros = biblioteca.libros;

    elementos.totalLibros.textContent =
        libros.length;

    const autores = new Set(
        libros.map(libro => libro.autor)
    );

    elementos.totalAutores.textContent =
        autores.size;

    const categorias = new Set(
        libros.map(libro => libro.materia)
    );

    elementos.totalCategorias.textContent =
        categorias.size;

}



async function cargarLibros() {

    try {

        const { data, error } = await window.supabaseClient
            .from("books")
            .select(`
                id,
                title,
                publisher,
                publication_year,
                isbn,
                language,
                genre,
                dewey_classification,
                keywords,
                observations,
                created_at,
                book_authors (
                    authors (name)
                ),
                book_categories (
                    categories (name)
                ),
                copies (location)
            `)
            .order("created_at", { ascending: false });

        if (error) {
            throw error;
        }

        biblioteca.libros = data.map(libro => ({

            id: libro.id,
            titulo: libro.title,
            autor: (libro.book_authors || [])
                .map(relacion => relacion.authors?.name)
                .filter(Boolean)
                .join(", "),

            editorial: libro.publisher || "",
            anio: libro.publication_year,
            isbn: libro.isbn || "",
            materia: (libro.book_categories || [])
                .map(relacion => relacion.categories?.name)
                .filter(Boolean)
                .join(", "),

            genero: libro.genre || "",
            idioma: libro.language || "",
            clasificacion: libro.dewey_classification || "",

            palabrasClave: (libro.keywords || []).join(", "),

            ubicacion: (libro.copies || [])
                .map(copia => copia.location)
                .filter(Boolean)
                .join(", "),

            observaciones: libro.observations || "",
            fechaRegistro: libro.created_at

        }));

        actualizarEstadisticas();
        mostrarLibros();

        console.log("Colección recuperada:", biblioteca.libros);

    } catch (error) {

        console.error("Error al cargar los libros:", error);

        alert("No se pudo recuperar la colección: " + error.message);

    }

}



/* 6. MOSTRAR LIBROS */

function mostrarLibros() {

    const contenedor = elementos.listaLibros;

    contenedor.innerHTML = "";

    const orden = elementos.ordenLibros.value;

    const libros = [...biblioteca.libros];

    if (orden === "titulo") {

        libros.sort((a, b) =>
            a.titulo.localeCompare(b.titulo)
        );

    }

    if (orden === "autor") {

        libros.sort((a, b) =>
            a.autor.localeCompare(b.autor)
        );

    }

    if (orden === "reciente") {

        libros.reverse();

    }

    if (libros.length === 0) {

        contenedor.innerHTML = `
            <p class="mensajeVacio">
                Todavía no hay libros registrados.
            </p>
        `;

        return;

    }

    /*libros.forEach(libro => {

        const tarjeta = document.createElement("article");

        tarjeta.className = "tarjeta";

        tarjeta.innerHTML = `
            <h3>${libro.titulo}</h3>
            <p>${libro.autor}</p>
            <span>${libro.materia}</span>
        `;

        contenedor.appendChild(tarjeta);

    }); */

   libros.forEach(libro => {

    contenedor.appendChild(crearTarjeta(libro));

});

}


/* 7. BUSCADOR */

/* CREAR TARJETA DE LIBRO */

function crearTarjeta(libro) {

    const tarjeta = document.createElement("article");
    tarjeta.className = "tarjeta tarjetaInteractiva";

    tarjeta.setAttribute("role", "button");
    tarjeta.setAttribute("tabindex", "0");

    const titulo = document.createElement("h3");
    titulo.textContent = libro.titulo;

    const autor = document.createElement("p");
    autor.textContent = libro.autor;

    const materia = document.createElement("span");
    materia.textContent = libro.materia || "Sin categoría";

    tarjeta.append(titulo, autor, materia);

    tarjeta.addEventListener("click", () => {
        mostrarFicha(libro.id);
    });

    tarjeta.addEventListener("keydown", (evento) => {

        if (evento.key === "Enter" || evento.key === " ") {
            evento.preventDefault();
            mostrarFicha(libro.id);
        }

    });

    return tarjeta;

}


/* MOSTRAR FICHA BIBLIOGRÁFICA */

function mostrarFicha(id) {

    const libro = biblioteca.libros.find(
        libro => libro.id === id
    );

    if (!libro) {
        alert("No se encontró la información del libro.");
        return;
    }
   biblioteca.libroSeleccionado = libro;

    const contenedor = elementos.contenidoFicha;

    contenedor.innerHTML = "";

    // Título del expediente
    const titulo = document.createElement("h2");
    titulo.textContent = libro.titulo;

    contenedor.appendChild(titulo);

    // Datos bibliográficos
    const datos = [
        ["Autor", libro.autor],
        ["Editorial", libro.editorial],
        ["Año de publicación", libro.anio],
        ["ISBN", libro.isbn],
        ["Categoría", libro.materia],
        ["Género", libro.genero],
        ["Idioma", libro.idioma],
        ["Clasificación Dewey", libro.clasificacion],
        ["Palabras clave", libro.palabrasClave],
        ["Ubicación física", libro.ubicacion],
        ["Observaciones", libro.observaciones],
        [
            "Fecha de registro",
            libro.fechaRegistro
                ? new Date(libro.fechaRegistro).toLocaleDateString("es-MX")
                : ""
        ]
    ];

    // Construir los campos de la ficha
    const ficha = document.createElement("dl");

    datos.forEach(([etiqueta, valor]) => {

        const termino = document.createElement("dt");
        termino.textContent = etiqueta;

        const descripcion = document.createElement("dd");
        descripcion.textContent =
            valor !== null && valor !== undefined && valor !== ""
                ? valor
                : "No especificado";

        ficha.append(termino, descripcion);

    });

    contenedor.appendChild(ficha);

    // Cambiar de colección a ficha
    elementos.listaLibros.classList.add("oculto");
    elementos.panelFicha.classList.remove("oculto");

}



/* ACTIVAR FORMULARIO DE EDICIÓN */

function activarEdicion() {

    const libro = biblioteca.libroSeleccionado;

    if (!libro) {
        alert("No hay ningún libro seleccionado.");
        return;
    }

    const contenedor = elementos.contenidoFicha;
    contenedor.innerHTML = "";

    const encabezado = document.createElement("h2");
    encabezado.textContent = "Editar libro";

    const formulario = document.createElement("form");
    formulario.id = "formEdicion";

    const campos = [
        ["Título", "titulo"],
        ["Autor", "autor"],
        ["Editorial", "editorial"],
        ["Año de publicación", "anio"],
        ["ISBN", "isbn"],
        ["Categoría", "materia"],
        ["Género", "genero"],
        ["Idioma", "idioma"],
        ["Clasificación Dewey", "clasificacion"],
        ["Palabras clave", "palabrasClave"],
        ["Ubicación física", "ubicacion"],
        ["Observaciones", "observaciones"]
    ];

    campos.forEach(([etiqueta, nombre]) => {

        const grupo = document.createElement("div");

        const label = document.createElement("label");
        label.textContent = etiqueta;
        label.htmlFor = "edicion_" + nombre;

        let campo;

        if (nombre === "observaciones") {
            campo = document.createElement("textarea");
            campo.rows = 4;
        } else {
            campo = document.createElement("input");
            campo.type = nombre === "anio" ? "number" : "text";
        }

        campo.id = "edicion_" + nombre;
        campo.name = nombre;
        campo.value = libro[nombre] ?? "";

        if (nombre === "titulo" || nombre === "autor") {
            campo.required = true;
        }

        if (nombre === "anio") {
            campo.min = 1;
            campo.max = 2100;
        }

        grupo.append(label, campo);
        formulario.appendChild(grupo);

    });

    const botonGuardar = document.createElement("button");
    botonGuardar.type = "submit";
    botonGuardar.textContent = "Guardar cambios";

    const botonCancelar = document.createElement("button");
    botonCancelar.type = "button";
    botonCancelar.textContent = "Cancelar";

    botonCancelar.addEventListener("click", () => {
        mostrarFicha(libro.id);
    });

    formulario.append(botonGuardar, botonCancelar);

    formulario.addEventListener("submit", guardarEdicion);

    contenedor.append(encabezado, formulario);

}



/* GUARDAR MODIFICACIONES DEL LIBRO */

async function guardarEdicion(evento) {

    evento.preventDefault();

    const libro = biblioteca.libroSeleccionado;

    if (!libro) {
        alert("No hay ningún libro seleccionado.");
        return;
    }

    const formulario = evento.currentTarget;

    const obtener = (nombre) =>
        formulario.elements.namedItem(nombre).value.trim();

    const titulo = obtener("titulo");
    const autor = obtener("autor");

    const anioTexto = obtener("anio");
    const anio = anioTexto === "" ? null : Number(anioTexto);

    if (!titulo || !autor) {
        alert("El título y el autor son obligatorios.");
        return;
    }

    if (anio !== null && (
        !Number.isInteger(anio) ||
        anio < 1 ||
        anio > 2100
    )) {
        alert("Introduce un año válido.");
        return;
    }

    const palabras = obtener("palabrasClave")
        .split(",")
        .map(palabra => palabra.trim())
        .filter(Boolean);

    const datos = {

        p_book_id: libro.id,
        p_title: titulo,
        p_author: autor,
        p_publisher: obtener("editorial"),
        p_publication_year: anio,
        p_isbn: obtener("isbn"),
        p_category: obtener("materia"),
        p_genre: obtener("genero"),
        p_language: obtener("idioma") || "Español",
        p_dewey: obtener("clasificacion"),
        p_keywords: palabras,
        p_location: obtener("ubicacion"),
        p_observations: obtener("observaciones")

    };

    try {

        const { data, error } = await window.supabaseClient
            .rpc("update_book", datos);

        if (error) {
            throw error;
        }

        console.log("Libro actualizado:", data);

        await cargarLibros();

        mostrarFicha(libro.id);

        alert("¡Libro actualizado correctamente!");

    } catch (error) {

        console.error("Error al actualizar el libro:", error);

        alert("No se pudieron guardar los cambios: " + error.message);

    }

}


async function eliminarLibro() {

    const libro = biblioteca.libroSeleccionado;

    if (!libro) {
        alert("No hay ningún libro seleccionado.");
        return;
    }

    const confirmar = confirm(
        `¿Estás seguro de que deseas eliminar "${libro.titulo}"? Esta acción no se puede deshacer.`
    );

    if (!confirmar) {
        return;
    }

    try {

        const { data, error } = await window.supabaseClient.rpc(
            "delete_book",
            {
                p_book_id: libro.id
            }
        );

        if (error) {
            throw error;
        }

        if (data !== true) {
            throw new Error("No se pudo confirmar la eliminación.");
        }

        biblioteca.libroSeleccionado = null;

        await cargarLibros();

        cerrarFicha();

        alert("¡Libro eliminado correctamente!");

    } catch (error) {

        console.error("Error al eliminar libro:", error);

        alert(
            "No se pudo eliminar el libro. Revisa la consola para conocer el error."
        );

    }
}



function buscarLibros() {

    const termino = elementos.busqueda.value
        .trim()
        .toLowerCase();

    biblioteca.busquedaActual = termino;

    const resultados = biblioteca.libros.filter(libro => {

        const texto = [
            libro.titulo,
            libro.autor,
            libro.materia,
            libro.palabrasClave
        ].join(" ").toLowerCase();

        return texto.includes(termino);

    });

    mostrarResultados(resultados);

}


/* 8. MOSTRAR RESULTADOS */

function mostrarResultados(resultados) {

    const contenedor = elementos.listaLibros;

    contenedor.innerHTML = "";

    if (resultados.length === 0) {

        contenedor.innerHTML = `
            <p class="mensajeVacio">
                No se encontraron libros.
            </p>
        `;

        return;

    }

    /*resultados.forEach(libro => {

        const tarjeta = document.createElement("article");

        tarjeta.className = "tarjeta";

        tarjeta.innerHTML = `
            <h3>${libro.titulo}</h3>
            <p>${libro.autor}</p>
            <span>${libro.materia}</span>
        `;

        contenedor.appendChild(tarjeta);

    });   */
   resultados.forEach(libro => {

    contenedor.appendChild(crearTarjeta(libro));

});

}


/* 9. REGISTRO PROVISIONAL */


/* ABRIR FORMULARIO */

function registrarLibro() {

    elementos.formularioRegistro.classList.remove("oculto");

    elementos.formLibro.reset();

    elementos.titulo.focus();

}


/* CERRAR FORMULARIO */

function cerrarFormulario() {

    elementos.formularioRegistro.classList.add("oculto");

    elementos.formLibro.reset();

}

/* CERRAR FICHA BIBLIOGRÁFICA */

function cerrarFicha() {

    elementos.panelFicha.classList.add("oculto");

    elementos.listaLibros.classList.remove("oculto");

}


/* GUARDAR LIBRO */


async function guardarLibro(evento) {
    evento.preventDefault();

    // Obtener y preparar los datos del formulario
    const titulo = elementos.titulo.value.trim();
    const autor = elementos.autor.value.trim();

    const anioTexto = elementos.anio.value.trim();
    const anio = anioTexto === "" ? null : Number(anioTexto);

    // Validar los campos obligatorios
    if (!titulo || !autor) {
        alert("El título y el autor son obligatorios.");
        return;
    }

    if (anio !== null && (
        !Number.isInteger(anio) || anio < 1 || anio > 2100
    )) {
        alert("Introduce un año de publicación válido.");
        return;
    }

    // Convertir palabras clave en un arreglo
    const palabras = elementos.palabrasClave.value
        .split(",")
        .map(palabra => palabra.trim())
        .filter(palabra => palabra !== "");

    // Preparar los datos para Supabase
    const datosLibro = {
        p_title: titulo,
        p_author: autor,
        p_publisher: elementos.editorial.value.trim(),
        p_publication_year: anio,
        p_isbn: elementos.isbn.value.trim(),
        p_category: elementos.materia.value.trim(),
        p_genre: elementos.genero.value.trim(),
        p_language: elementos.idioma.value.trim() || "Español",
        p_dewey: elementos.clasificacion.value.trim(),
        p_keywords: palabras,
        p_location: elementos.ubicacion.value.trim(),
        p_observations: elementos.observaciones.value.trim()
    };

    try {
        // Enviar el libro a Supabase
        const { data, error } = await window.supabaseClient
            .rpc("register_book", datosLibro);

        if (error) {
            throw error;
        }

        console.log("Libro registrado. ID:", data);

        alert("¡Libro registrado correctamente!");

        cerrarFormulario();
       await cargarLibros();

    } catch (error) {
        console.error("Error al registrar el libro:", error);
        alert("No se pudo registrar el libro: " + error.message);
    }
}


        



/* 10. ESCÁNER PROVISIONAL */





/* =====================================
   AUTENTICACIÓN DE USUARIOS
===================================== */

/* COMPROBAR SI YA EXISTE UNA SESIÓN */

async function verificarSesion() {

    const { data, error } =
        await window.supabaseClient.auth.getSession();

    if (error) {
        elementos.mensajeAcceso.textContent =
            "Error: " + error.message;
        return;
    }

    if (data.session) {
        mostrarBiblioteca();
    } else {
        mostrarAcceso();
    }

}


/* MOSTRAR FORMULARIO DE ACCESO */

function mostrarAcceso() {

    elementos.panelAcceso.classList.remove("oculto");

    elementos.contenidoBiblioteca.classList.add("oculto");

    elementos.estadoConexion.textContent =
        "Sesión no iniciada";

    elementos.mensajeAcceso.textContent =
        "Introduce tus credenciales.";

}


/* INICIAR SESIÓN */

async function iniciarSesion(evento) {

    evento.preventDefault();

    const correo = elementos.correoAcceso.value.trim();

    const contrasena =
        elementos.contrasenaAcceso.value;

    elementos.mensajeAcceso.textContent =
        "Verificando credenciales...";

    const { data, error } =
        await window.supabaseClient.auth.signInWithPassword({
            email: correo,
            password: contrasena
        });

    if (error) {

        elementos.mensajeAcceso.textContent =
            "No se pudo iniciar sesión: " + error.message;

        return;

    }

    elementos.formInicioSesion.reset();

    mostrarBiblioteca();

}


/* MOSTRAR BIBLIOTECA AUTENTICADA */

async function mostrarBiblioteca() {

    elementos.panelAcceso.classList.add("oculto");

    elementos.contenidoBiblioteca.classList.remove("oculto");

    elementos.estadoConexion.textContent =
        "Verificando permisos...";

    await window.comprobarConexion();

    await cargarLibros();

}


/* CERRAR SESIÓN */

async function cerrarSesion() {

    const { error } =
        await window.supabaseClient.auth.signOut();

    if (error) {

        alert("No se pudo cerrar sesión: " + error.message);

        return;

    }

    biblioteca.libros = [];

    actualizarEstadisticas();

    mostrarAcceso();

    elementos.formInicioSesion.reset();

    elementos.busqueda.value = "";

    mostrarLibros();

}


/* 11. INICIAR PROGRAMA */

iniciarBiblioteca();

