const urlEstadisticasRutinas = "../PHP-Code/estadisticasRutinas.php";
const resumenBody = document.getElementById("resumen-rutinas-body");
const rutinasBody = document.getElementById("rutinas-activas-body");
const contadorActivas = document.getElementById("contador-activas");
const segmentoVigente = document.getElementById("segmento-vigente");
const segmentoSinRutina = document.getElementById("segmento-sin-rutina");
const textoVigente = document.getElementById("texto-vigente");
const textoSinRutina = document.getElementById("texto-sin-rutina");

function agregarCelda(fila, texto, clase) {
    const celda = document.createElement("td");
    celda.textContent = texto;
    if (clase) celda.className = clase;
    fila.appendChild(celda);
    return celda;
}

function mostrarResumen(resumen) {
    const conRutina = Number(resumen.clientes_con_rutina) || 0;
    const sinRutina = Number(resumen.clientes_sin_rutina) || 0;
    const porcentajeCon = Number(resumen.porcentaje_con_rutina) || 0;
    const porcentajeSin = Number(resumen.porcentaje_sin_rutina) || 0;

    segmentoVigente.style.width = porcentajeCon + "%";
    segmentoSinRutina.style.width = porcentajeSin + "%";
    segmentoVigente.setAttribute(
        "aria-label",
        `${conRutina} clientes con rutina vigente (${porcentajeCon.toFixed(1)}%)`
    );
    segmentoSinRutina.setAttribute(
        "aria-label",
        `${sinRutina} clientes sin rutina vigente (${porcentajeSin.toFixed(1)}%)`
    );
    textoVigente.textContent = porcentajeCon >= 18
        ? `${conRutina} (${porcentajeCon.toFixed(1)}%)`
        : "";
    textoSinRutina.textContent = porcentajeSin >= 18
        ? `${sinRutina} (${porcentajeSin.toFixed(1)}%)`
        : "";

    resumenBody.replaceChildren();
    const filas = [
        {
            etiqueta: "Con rutina vigente",
            cantidad: conRutina,
            porcentaje: porcentajeCon,
            tipo: "vigente"
        },
        {
            etiqueta: "Sin rutina vigente",
            cantidad: sinRutina,
            porcentaje: porcentajeSin,
            tipo: "sin_rutina"
        }
    ];
    const indiceMayor = conRutina === sinRutina
        ? -1
        : conRutina > sinRutina ? 0 : 1;

    filas.forEach((dato, indice) => {
        const fila = document.createElement("tr");
        if (indice === indiceMayor) fila.className = "fila_destacada";

        const celdaEtiqueta = agregarCelda(
            fila,
            "",
            dato.tipo === "vigente" ? "texto_vigente" : "texto_sin_rutina"
        );
        const punto = document.createElement("span");
        punto.className = "punto_color color_" + dato.tipo;
        celdaEtiqueta.appendChild(punto);
        celdaEtiqueta.appendChild(document.createTextNode(dato.etiqueta));
        if (indice === indiceMayor) {
            const badge = document.createElement("span");
            badge.className = "badge_mayor";
            badge.textContent = "Mayor";
            celdaEtiqueta.appendChild(badge);
        }

        agregarCelda(fila, String(dato.cantidad), "");
        agregarCelda(fila, dato.porcentaje.toFixed(1) + "%", "");
        resumenBody.appendChild(fila);
    });

    contadorActivas.textContent =
        `${Number(resumen.asignaciones_vigentes) || 0} asignaciones vigentes`;
}

function mostrarRutinas(rutinas) {
    rutinasBody.replaceChildren();

    if (rutinas.length === 0) {
        const fila = document.createElement("tr");
        agregarCelda(fila, "No hay rutinas vigentes asignadas.", "");
        fila.firstElementChild.colSpan = 3;
        rutinasBody.appendChild(fila);
        return;
    }

    rutinas.forEach((rutina) => {
        const fila = document.createElement("tr");
        agregarCelda(fila, rutina.nombre_rutina || "Rutina sin nombre", "texto_vigente");
        agregarCelda(fila, String(Number(rutina.ejercicios) || 0), "");
        agregarCelda(fila, String(Number(rutina.clientes_asignados) || 0), "");
        rutinasBody.appendChild(fila);
    });
}

async function cargarEstadisticasRutinas() {
    try {
        const respuesta = await fetch(urlEstadisticasRutinas);
        let resultado;
        try {
            resultado = await respuesta.json();
        } catch (error) {
            throw new Error("El servidor devolvio una respuesta invalida.");
        }
        if (!respuesta.ok || !resultado.estado) {
            throw new Error(resultado.mensaje || "No se pudieron cargar las estadisticas.");
        }

        mostrarResumen(resultado.datos.resumen);
        mostrarRutinas(resultado.datos.rutinas);
    } catch (error) {
        contadorActivas.textContent = "No disponible";
        const filaResumen = document.createElement("tr");
        agregarCelda(filaResumen, error.message, "");
        filaResumen.firstElementChild.colSpan = 3;
        resumenBody.replaceChildren(filaResumen);

        const filaRutinas = document.createElement("tr");
        agregarCelda(filaRutinas, error.message, "");
        filaRutinas.firstElementChild.colSpan = 3;
        rutinasBody.replaceChildren(filaRutinas);
    }
}

cargarEstadisticasRutinas();
