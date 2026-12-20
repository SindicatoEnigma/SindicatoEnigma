
"use strict";

/* =====================================
   BIBLIOTECA PERSONAL
   SINDICATO ENIGMA
===================================== */


/* 1. REFERENCIAS A ELEMENTOS HTML */

const $ = (id) => document.getElementById(id);

const elementos = {
    estadoConexion: $("estadoConexion"),

    busqueda: $("busqueda"),
    btnBuscar: $("btnBuscar"),

    btnRegistro: $("btnRegistro"),
    btnEscanear: $("btnEscanear"),

   formularioRegistro: $("formularioRegistro"),
btnCerrarRegistro: $("btnCerrarRegistro"),
formLibro: $("formLibro"),

    totalLibros: $("totalLibros"),
    totalAutores: $("totalAutores"),
    totalCategorias: $("totalCategorias"),

    ordenLibros: $("ordenLibros"),
    listaLibros: $("listaLibros")
};


/* 2. ESTADO DE LA APLICACIÓN */

const biblioteca = {
    libros: [],
    busquedaActual: ""
};


/* 3. INICIALIZACIÓN */

function iniciarBiblioteca() {

    console.log("Biblioteca Personal iniciada.");

    elementos.estadoConexion.textContent =
        "Modo de prueba";

    actualizarEstadisticas();

    mostrarLibros();

    configurarEventos();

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

    elementos.btnEscanear.addEventListener(
        "click",
        escanearLibro
    );

    elementos.ordenLibros.addEventListener(
        "change",
        mostrarLibros
    );

   elementos.btnCerrarRegistro.addEventListener(
    "click",
    cerrarFormulario
);

elementos.formLibro.addEventListener(
    "submit",
    guardarLibro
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
    tarjeta.className = "tarjeta";

    const titulo = document.createElement("h3");
    titulo.textContent = libro.titulo;

    const autor = document.createElement("p");
    autor.textContent = libro.autor;

    const materia = document.createElement("span");
    materia.textContent = libro.materia || "Sin categoría";

    tarjeta.append(titulo, autor, materia);

    return tarjeta;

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


/* GUARDAR LIBRO */

function guardarLibro(evento) {

    evento.preventDefault();

    const libro = {

        id: "TEMP-" + Date.now(),

        titulo: $("titulo").value.trim(),

        autor: $("autor").value.trim(),

        editorial: $("editorial").value.trim(),

        anio: $("anio").value.trim(),

        isbn: $("isbn").value.trim(),

        materia: $("materia").value.trim(),

        genero: $("genero").value.trim(),

        idioma: $("idioma").value.trim(),

        clasificacion: $("clasificacion").value.trim(),

        palabrasClave: $("palabrasClave").value.trim(),

        ubicacion: $("ubicacion").value.trim(),

        observaciones: $("observaciones").value.trim(),

        fechaRegistro: new Date().toISOString()

    };


    // Comprobar campos obligatorios

    if (!libro.titulo || !libro.autor) {

        alert("El título y el autor son obligatorios.");

        return;

    }


    // Agregar libro a la colección temporal

    biblioteca.libros.push(libro);


    // Actualizar interfaz

    actualizarEstadisticas();

    mostrarLibros();


    // Cerrar y limpiar formulario

    cerrarFormulario();


    alert("¡Libro registrado correctamente!");

}



/* 10. ESCÁNER PROVISIONAL */

function escanearLibro() {

    alert(
        "El módulo de reconocimiento fotográfico se desarrollará próximamente."
    );

}


/* 11. INICIAR PROGRAMA */

iniciarBiblioteca();

