const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});
const parametrosUrl = new URLSearchParams(window.location.search);
const fechaDesde = parametrosUrl.get("fecha_desde") || "";
const fechaHasta = parametrosUrl.get("fecha_hasta") || "";
const textoPeriodo = document.querySelector(".page-heading div > p:nth-of-type(2)");

const secciones = [
    { id: "resumen", clave: "resumen", columnas: 4, filaTexto: indicador => [
        indicador.indicador,
        textoValorIndicador(indicador.indicador, indicador.valor),
        textoValorIndicador(indicador.indicador, indicador.periodo_anterior),
        textoVariacion(indicador.variacion)
    ] },
    { id: "membresias", clave: "membresias", columnas: 5, filaTexto: fila => [
        fila.tipo, fila.nuevas, fila.renovaciones, fila.activas, fila.vencidas
    ] },
    { id: "ingresos", clave: "ingresos", columnas: 4, filaTexto: fila => [
        textoFecha(fila.fecha),
        formatoMoneda.format(fila.membresias),
        formatoMoneda.format(fila.productos),
        formatoMoneda.format(fila.total)
    ] },
    { id: "ventas", clave: "ventas", columnas: 4, filaTexto: fila => [
        fila.producto, fila.categoria, fila.unidades, formatoMoneda.format(fila.importe)
    ] },
    { id: "rutinas", clave: "rutinas", columnas: 4, filaTexto: fila => [
        fila.rutina, fila.asignaciones, fila.clientes, fila.periodo
    ] },
    { id: "caja", clave: "caja", columnas: 4, filaTexto: fila => [
        textoFecha(fila.fecha),
        formatoMoneda.format(fila.efectivo_esperado),
        formatoMoneda.format(fila.efectivo_contado),
        formatoMoneda.format(fila.diferencia)
    ] }
];

function textoFecha(fecha) {
    return new Date(fecha + "T12:00:00").toLocaleDateString("es-MX");
}

function textoValorIndicador(indicador, valor) {
    return indicador === "Ingresos del mes" ? formatoMoneda.format(valor) : String(valor);
}

function textoVariacion(variacion) {
    return (variacion > 0 ? "+" : "") + variacion + "%";
}

function cuerpoDeSeccion(identificador) {
    return document.querySelector("#" + identificador + " tbody");
}

function ponerMensaje(cuerpo, columnas, mensaje) {
    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.colSpan = columnas;
    celda.className = "empty-row";
    celda.textContent = mensaje;
    fila.appendChild(celda);
    cuerpo.replaceChildren(fila);
}

function ponerFilas(cuerpo, columnas, filas, crearTextos) {
    if (filas.length === 0) {
        ponerMensaje(cuerpo, columnas, "Aún no hay datos para mostrar.");
        return;
    }
    const filasHtml = filas.map(fila => {
        const filaTabla = document.createElement("tr");
        crearTextos(fila).forEach(texto => {
            const celda = document.createElement("td");
            celda.textContent = texto;
            filaTabla.appendChild(celda);
        });
        return filaTabla;
    });
    cuerpo.replaceChildren(...filasHtml);
}

function mostrarMensajeEnTodas(mensaje) {
    secciones.forEach(seccion => {
        ponerMensaje(cuerpoDeSeccion(seccion.id), seccion.columnas, mensaje);
    });
}

async function cargarTablas() {
    if ((fechaDesde && !fechaHasta) || (!fechaDesde && fechaHasta)) {
        mostrarMensajeEnTodas("Selecciona ambas fechas (Desde y Hasta) para filtrar.");
        return;
    }

    if (textoPeriodo) {
        textoPeriodo.textContent = "Periodo seleccionado: " +
            (fechaDesde ? textoFecha(fechaDesde) + " al " + textoFecha(fechaHasta) : "todo el historial");
    }
    mostrarMensajeEnTodas("Cargando datos...");

    const parametros = new URLSearchParams();
    if (fechaDesde) {
        parametros.set("fecha_desde", fechaDesde);
        parametros.set("fecha_hasta", fechaHasta);
    }

    try {
        const respuestaHttp = await fetch("../PHP-Code/estadisticasTabla.php?" + parametros.toString());
        const respuesta = await respuestaHttp.json();

        if (respuesta.redirect) {
            window.top.location.href = respuesta.redirect;
            return;
        }
        if (!respuestaHttp.ok || respuesta.status !== "success") {
            mostrarMensajeEnTodas(respuesta.mensaje || "No fue posible cargar las estadísticas.");
            return;
        }

        secciones.forEach(seccion => {
            ponerFilas(
                cuerpoDeSeccion(seccion.id),
                seccion.columnas,
                respuesta[seccion.clave],
                seccion.filaTexto
            );
        });
    } catch (error) {
        console.error("Error al cargar las estadísticas en tabla:", error);
        mostrarMensajeEnTodas("No fue posible conectar con el servidor.");
    }
}

cargarTablas();