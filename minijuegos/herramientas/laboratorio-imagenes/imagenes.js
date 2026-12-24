
const entrada1 = document.getElementById("imagen1");
const entrada2 = document.getElementById("imagen2");

const estado = document.getElementById("estado");

let archivo1 = null;
let archivo2 = null;

let datos1 = null;
let datos2 = null;

let url1 = null;
let url2 = null;

let informe1 = "";
let informe2 = "";
let informeComparacion = "";

// Nombres legibles para los grupos de metadatos.
const nombresGrupos = {
  file: "Información del archivo",
  jfif: "Información JPEG",
  pngFile: "Información PNG",
  pngText: "Textos PNG",
  png: "Información PNG",
  exif: "EXIF - Datos de captura",
  iptc: "IPTC - Información editorial",
  xmp: "XMP - Información descriptiva",
  icc: "ICC - Perfil de color",
  gps: "GPS - Geolocalización",
  riff: "WebP - Información RIFF",
  gif: "GIF - Información",
  photoshop: "Photoshop",
  makerNotes: "Notas del fabricante",

    mpf: "MPF - Imágenes múltiples",
  mpfImage: "MPF - Información de imágenes adicionales",
  Thumbnail: "Miniatura incrustada",
  metadataRange: "Rangos de metadatos",
  
  composite: "Datos calculados"
};

// Convierte valores de metadatos a texto seguro.
function convertirValor(valor) {
  if (valor === null || valor === undefined) {
    return "No disponible";
  }

  if (Array.isArray(valor)) {
    return valor.map(convertirValor).join(", ");
  }

  if (typeof valor === "object") {
    if ("description" in valor && valor.description !== undefined) {
      return String(valor.description);
    }

    if ("value" in valor) {
      return convertirValor(valor.value);
    }

    return JSON.stringify(valor);
  }

  return String(valor);
}

// Obtiene el valor legible de una etiqueta.
function obtenerValor(etiqueta) {
  if (
    etiqueta &&
    typeof etiqueta === "object" &&
    "description" in etiqueta &&
    etiqueta.description !== undefined
  ) {
    return convertirValor(etiqueta.description);
  }

  if (
    etiqueta &&
    typeof etiqueta === "object" &&
    "value" in etiqueta
  ) {
    return convertirValor(etiqueta.value);
  }

  return convertirValor(etiqueta);
}

// Formatea el tamaño del archivo.
function formatearTamano(bytes) {
  if (bytes < 1024) {
    return bytes + " bytes";
  }

  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(2) + " KB";
  }

  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

// Evita mostrar valores binarios o información interna enorme.
function esDatoUtil(clave, valor) {
  const prohibidos = [
    "image",
    "base64",
    "_raw",
    "rawData",
    "buffer"
  ];

  if (prohibidos.includes(clave)) {
    return false;
  }

  if (
    valor instanceof ArrayBuffer ||
    ArrayBuffer.isView(valor)
  ) {
    return false;
  }

  return true;
}

// Construye una fila segura de la tabla.
function crearFila(tabla, nombre, valor) {
  const fila = document.createElement("tr");

  const celdaNombre = document.createElement("th");
  celdaNombre.textContent = nombre;

  const celdaValor = document.createElement("td");
  celdaValor.textContent = valor;

  fila.appendChild(celdaNombre);
  fila.appendChild(celdaValor);

  tabla.appendChild(fila);
}

// Crea un apartado de metadatos.
function crearGrupo(contenedor, titulo, elementos) {
  const grupo = document.createElement("div");
  grupo.className = "grupo-metadata";

  const encabezado = document.createElement("h3");
  encabezado.textContent = titulo;

  const tabla = document.createElement("table");
  tabla.className = "tabla-metadata";

  const cuerpo = document.createElement("tbody");

  for (const [nombre, valor] of elementos) {
    crearFila(cuerpo, nombre, valor);
  }

  tabla.appendChild(cuerpo);
  grupo.appendChild(encabezado);
  grupo.appendChild(tabla);

  contenedor.appendChild(grupo);
}

// Convierte todos los grupos de metadatos en filas.
function extraerGrupos(datos) {
  const grupos = [];

  for (const [clave, grupo] of Object.entries(datos)) {
    if (
      !grupo ||
      typeof grupo !== "object" ||
      Array.isArray(grupo)
    ) {
      continue;
    }

    const elementos = [];

    for (const [nombre, etiqueta] of Object.entries(grupo)) {
      if (!esDatoUtil(nombre, etiqueta)) {
        continue;
      }

      elementos.push([
        nombre,
        formatearEtiqueta(etiqueta)
      ]);
    }

    if (elementos.length > 0) {
      grupos.push({
        clave,
        titulo: nombresGrupos[clave] || clave,
        elementos
      });
    }
  }

  return grupos;
}

function formatearEtiqueta(etiqueta) {
  if (!etiqueta || typeof etiqueta !== "object") {
    return convertirValor(etiqueta);
  }

  const partes = [];

  if (etiqueta.id !== undefined) {
    partes.push("ID: " + etiqueta.id);
  }

  if (etiqueta.description !== undefined) {
    partes.push(
      "Descripción: " + convertirValor(etiqueta.description)
    );
  }

  if (etiqueta.value !== undefined) {
    partes.push(
      "Valor original: " + convertirValor(etiqueta.value)
    );
  }

  if (etiqueta.computed !== undefined) {
    partes.push(
      "Valor calculado: " + convertirValor(etiqueta.computed)
    );
  }

  if (
    etiqueta.attributes &&
    typeof etiqueta.attributes === "object"
  ) {
    partes.push(
      "Atributos: " + JSON.stringify(etiqueta.attributes)
    );
  }

  if (partes.length === 0) {
    return convertirValor(etiqueta);
  }

  return partes.join(" | ");
}


// Interpreta comentarios EXIF que contienen JSON.
function interpretarUserComment(etiqueta) {
  const valor = obtenerValor(etiqueta);

  if (typeof valor !== "string") {
    return null;
  }

  let texto = valor.trim();

  // Algunos comentarios EXIF contienen prefijos de codificación.
  texto = texto.replace(/^(ASCII|UNICODE|JIS|UNDEFINED)\0*/i, "").trim();

  // Comprueba si el contenido parece JSON.
  if (!texto.startsWith("{") && !texto.startsWith("[")) {
    return null;
  }

  try {
    const objeto = JSON.parse(texto);

    if (!objeto || typeof objeto !== "object") {
      return null;
    }

    const elementos = [];

    function recorrerObjeto(datos, prefijo = "") {
      for (const [clave, contenido] of Object.entries(datos)) {
        const nombre = prefijo
          ? prefijo + " / " + clave
          : clave;

        if (
          contenido &&
          typeof contenido === "object" &&
          !Array.isArray(contenido)
        ) {
          recorrerObjeto(contenido, nombre);
        } else if (Array.isArray(contenido)) {
          elementos.push([
            nombre,
            contenido.map(convertirValor).join(", ")
          ]);
        } else {
          elementos.push([
            nombre,
            convertirValor(contenido)
          ]);
        }
      }
    }

    recorrerObjeto(objeto);

    return elementos;

  } catch (error) {
    return null;
  }
}


// Obtiene las dimensiones mediante el navegador.
function obtenerDimensiones(url) {
  return new Promise(resolve => {
    const imagen = new Image();

    imagen.onload = () => {
      resolve({
        ancho: imagen.naturalWidth,
        alto: imagen.naturalHeight
      });
    };

    imagen.onerror = () => {
      resolve(null);
    };

    imagen.src = url;
  });
}

// Carga una imagen y extrae su metadata.
async function analizarArchivo(archivo) {
  if (!window.ExifReader) {
    throw new Error(
      "No se encontró ExifReader. Revisa la carpeta librerias."
    );
  }

  const buffer = await archivo.arrayBuffer();

  const datos = ExifReader.load(buffer, {
  expanded: true,
  includeUnknown: true,
  computed: true
});

  const url = URL.createObjectURL(archivo);
  const dimensiones = await obtenerDimensiones(url);

  return {
    datos,
    url,
    dimensiones,
    archivo
  };
}

// Convierte coordenadas GPS en un enlace de búsqueda de mapa.
function obtenerEnlaceGPS(gps) {
  if (
    !gps ||
    typeof gps.Latitude !== "number" ||
    typeof gps.Longitude !== "number"
  ) {
    return null;
  }

  return {
    latitud: gps.Latitude,
    longitud: gps.Longitude,
    enlace: "https://www.google.com/maps?q=" +
      encodeURIComponent(gps.Latitude + "," + gps.Longitude)
  };
}

// Muestra el resumen del archivo.
function generarResumen(resultado) {
  const archivo = resultado.archivo;
  const dimensiones = resultado.dimensiones;

  return [
    ["Nombre", archivo.name],
    ["Formato MIME", archivo.type || "No identificado"],
    ["Tamaño", formatearTamano(archivo.size)],
    ["Última modificación registrada", new Date(archivo.lastModified).toLocaleString("es-MX")],
    ["Ancho", dimensiones ? dimensiones.ancho + " px" : "No disponible"],
    ["Alto", dimensiones ? dimensiones.alto + " px" : "No disponible"],
    ["Resolución", dimensiones
      ? dimensiones.ancho + " × " + dimensiones.alto
      : "No disponible"]
  ];
}

// Genera el informe completo.
function generarInforme(resultado, contenedor) {
  contenedor.innerHTML = "";

  const datos = resultado.datos;
  const resumen = generarResumen(resultado);

  crearGrupo(
    contenedor,
    "Propiedades generales",
    resumen
  );

  const gps = obtenerEnlaceGPS(datos.gps);

  if (gps) {
    const coordenadas = document.createElement("div");
    coordenadas.className = "grupo-metadata";

    const titulo = document.createElement("h3");
    titulo.textContent = "Geolocalización GPS";

    const texto = document.createElement("p");
    texto.className = "coordenadas";
    texto.textContent =
      "Latitud: " + gps.latitud +
      " | Longitud: " + gps.longitud;

    const enlace = document.createElement("a");
    enlace.href = gps.enlace;
    enlace.target = "_blank";
    enlace.rel = "noopener noreferrer";
    enlace.textContent = "Consultar coordenadas en Google Maps";

    coordenadas.appendChild(titulo);
    coordenadas.appendChild(texto);
    coordenadas.appendChild(enlace);

    contenedor.appendChild(coordenadas);
  } else {
    crearGrupo(
      contenedor,
      "Geolocalización GPS",
      [["Resultado", "No se encontraron coordenadas GPS."]]
    );
  }

  
  // Interpretación de comentarios EXIF estructurados.
  const comentarioEXIF = datos.exif?.UserComment;

  if (comentarioEXIF) {
    const interpretacion = interpretarUserComment(comentarioEXIF);

    if (interpretacion && interpretacion.length > 0) {
      crearGrupo(
        contenedor,
        "Interpretación de procedencia y edición",
        interpretacion
      );
    }
  }


  const grupos = extraerGrupos(datos);

  for (const grupo of grupos) {
    crearGrupo(
      contenedor,
      grupo.titulo,
      grupo.elementos
    );
  }

  if (grupos.length === 0) {
    crearGrupo(
      contenedor,
      "Metadatos",
      [["Resultado", "No se encontraron grupos de metadatos compatibles."]]
    );
  }

  return [
    "LABORATORIO DE IMÁGENES - SINDICATO ENIGMA",
    ...resumen.map(item => item[0] + ": " + item[1]),

    
    ...(comentarioEXIF
      ? interpretarUserComment(comentarioEXIF)?.flatMap(item => [
          "Procedencia y edición - " + item[0] + ": " + item[1]
        ]) || []
      : []),

    
    gps
      ? "GPS: " + gps.latitud + ", " + gps.longitud
      : "GPS: No disponible",
    ...grupos.flatMap(grupo => [
      "",
      grupo.titulo,
      ...grupo.elementos.map(item => item[0] + ": " + item[1])
    ])
  ].join("\n");
}

// Selección de imagen principal.
entrada1.addEventListener("change", () => {
  archivo1 = entrada1.files[0] || null;
  datos1 = null;

  document.getElementById("resultados1").hidden = true;
  document.getElementById("comparacion").hidden = true;

  document.getElementById("analizar1").disabled = !archivo1;

  document.getElementById("nombre1").textContent =
    archivo1 ? archivo1.name : "Ninguna imagen seleccionada";

  const vista = document.getElementById("vista1");
  const mensaje = document.getElementById("sinVista1");

  if (url1) {
    URL.revokeObjectURL(url1);
    url1 = null;
  }

  vista.style.display = "none";
  mensaje.style.display = "block";

  if (archivo1) {
    url1 = URL.createObjectURL(archivo1);
    vista.src = url1;

    vista.onload = () => {
      vista.style.display = "block";
      mensaje.style.display = "none";
    };
  }
});

// Selección de segunda imagen.
entrada2.addEventListener("change", () => {
  archivo2 = entrada2.files[0] || null;
  datos2 = null;

  document.getElementById("resultados2").hidden = true;
  document.getElementById("comparacion").hidden = true;

  document.getElementById("analizar2").disabled = !archivo2;

  document.getElementById("nombre2").textContent =
    archivo2 ? archivo2.name : "Ninguna imagen seleccionada";

  const vista = document.getElementById("vista2");
  const mensaje = document.getElementById("sinVista2");

  if (url2) {
    URL.revokeObjectURL(url2);
    url2 = null;
  }

  vista.style.display = "none";
  mensaje.style.display = "block";

  if (archivo2) {
    url2 = URL.createObjectURL(archivo2);
    vista.src = url2;

    vista.onload = () => {
      vista.style.display = "block";
      mensaje.style.display = "none";
    };
  }
});

// Analiza la primera imagen.
document.getElementById("analizar1").addEventListener("click", async () => {
  if (!archivo1) return;

  try {
    estado.textContent = "Analizando imagen principal...";

    const resultado = await analizarArchivo(archivo1);
    datos1 = resultado;

    informe1 = generarInforme(
      resultado,
      document.getElementById("contenido1")
    );

    document.getElementById("resultados1").hidden = false;
    estado.textContent = "Análisis de imagen principal terminado.";

    if (datos2) compararImagenes();

  } catch (error) {
    estado.textContent = "Error: " + error.message;
  }
});

// Analiza la segunda imagen.
document.getElementById("analizar2").addEventListener("click", async () => {
  if (!archivo2) return;

  try {
    estado.textContent = "Analizando segunda imagen...";

    const resultado = await analizarArchivo(archivo2);
    datos2 = resultado;

    informe2 = generarInforme(
      resultado,
      document.getElementById("contenido2")
    );

    document.getElementById("resultados2").hidden = false;
    estado.textContent = "Análisis de segunda imagen terminado.";

    if (datos1) compararImagenes();

  } catch (error) {
    estado.textContent = "Error: " + error.message;
  }
});

// Convierte los metadatos en un objeto comparable.
function prepararComparacion(datos) {
  const resultado = {};

  for (const [grupo, valores] of Object.entries(datos)) {
    if (!valores || typeof valores !== "object") continue;

    for (const [nombre, valor] of Object.entries(valores)) {
      if (!esDatoUtil(nombre, valor)) continue;

      resultado[grupo + "." + nombre] = obtenerValor(valor);
    }
  }

  return resultado;
}

// Compara los metadatos de ambas imágenes.
function compararImagenes() {
  if (!datos1 || !datos2) return;

  const primero = prepararComparacion(datos1.datos);
  const segundo = prepararComparacion(datos2.datos);

  const claves = new Set([
    ...Object.keys(primero),
    ...Object.keys(segundo)
  ]);

  const coincidencias = [];
  const diferencias = [];

  for (const clave of claves) {
    const existe1 = Object.hasOwn(primero, clave);
    const existe2 = Object.hasOwn(segundo, clave);

    if (existe1 && existe2 && primero[clave] === segundo[clave]) {
      coincidencias.push([
        clave,
        primero[clave]
      ]);
    } else {
      diferencias.push([
        clave,
        existe1 ? primero[clave] : "No presente",
        existe2 ? segundo[clave] : "No presente"
      ]);
    }
  }

  const contenedor = document.getElementById("contenidoComparacion");
  contenedor.innerHTML = "";

  const tablaCoincidencias = document.createElement("table");
  tablaCoincidencias.className = "tabla-metadata";

  const cuerpoCoincidencias = document.createElement("tbody");

  crearFila(cuerpoCoincidencias, "Coincidencias", "");

  for (const [clave, valor] of coincidencias) {
    crearFila(cuerpoCoincidencias, clave, valor);
  }

  tablaCoincidencias.appendChild(cuerpoCoincidencias);

  const grupoCoincidencias = document.createElement("div");
  grupoCoincidencias.className = "grupo-metadata";

  const tituloCoincidencias = document.createElement("h3");
  tituloCoincidencias.textContent =
    "Datos coincidentes (" + coincidencias.length + ")";

  grupoCoincidencias.appendChild(tituloCoincidencias);
  grupoCoincidencias.appendChild(tablaCoincidencias);
  contenedor.appendChild(grupoCoincidencias);

  const grupoDiferencias = document.createElement("div");
  grupoDiferencias.className = "grupo-metadata";

  const tituloDiferencias = document.createElement("h3");
  tituloDiferencias.textContent =
    "Datos diferentes o ausentes (" + diferencias.length + ")";

  const tablaDiferencias = document.createElement("table");
  tablaDiferencias.className = "tabla-metadata";

  const cuerpoDiferencias = document.createElement("tbody");

  crearFila(
    cuerpoDiferencias,
    "Campo",
    "Imagen principal | Segunda imagen"
  );

  for (const [clave, valor1, valor2] of diferencias) {
    crearFila(
      cuerpoDiferencias,
      clave,
      valor1 + " | " + valor2
    );
  }

  tablaDiferencias.appendChild(cuerpoDiferencias);

  grupoDiferencias.appendChild(tituloDiferencias);
  grupoDiferencias.appendChild(tablaDiferencias);
  contenedor.appendChild(grupoDiferencias);

  informeComparacion = [
    "COMPARACIÓN DE IMÁGENES - SINDICATO ENIGMA",
    "",
    "COINCIDENCIAS",
    ...coincidencias.map(item => item[0] + ": " + item[1]),
    "",
    "DIFERENCIAS O DATOS AUSENTES",
    ...diferencias.map(item =>
      item[0] + ": " + item[1] + " | " + item[2]
    )
  ].join("\n");

  document.getElementById("comparacion").hidden = false;
  estado.textContent = "Comparación terminada.";
}

// Copia segura de informes.
async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    estado.textContent = "Informe copiado correctamente.";
  } catch (error) {
    estado.textContent = "No se pudo copiar el informe.";
  }
}

document.getElementById("copiar1").addEventListener("click", () => {
  copiarTexto(informe1);
});

document.getElementById("copiar2").addEventListener("click", () => {
  copiarTexto(informe2);
});

document.getElementById("copiarComparacion").addEventListener("click", () => {
  copiarTexto(informeComparacion);
});
