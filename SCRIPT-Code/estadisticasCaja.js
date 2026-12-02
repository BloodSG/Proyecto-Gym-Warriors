const cuerpoTabla = document.getElementById("cuerpo-estadisticas-caja");
const mensajeTabla = document.getElementById("mensaje-estadisticas-caja");
const totalDiferencias = document.getElementById("total-diferencias");
const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

function obtenerFechasFiltro(filtroAplicado) {
    if (filtroAplicado) {
        return filtroAplicado;
    }

    if (window.parent && window.parent !== window) {
        const fechaDesde = window.parent.document.getElementById("date-from");
        const fechaHasta = window.parent.document.getElementById("date-to");
        return {
            fechaDesde: fechaDesde ? fechaDesde.value : "",
            fechaHasta: fechaHasta ? fechaHasta.value : ""
        };
    }

    const parametros = new URLSearchParams(window.location.search);
    return {
        fechaDesde: parametros.get("fecha_desde") || "",
        fechaHasta: parametros.get("fecha_hasta") || ""
    };
}

function crearCelda(texto, clase) {
    const celda = document.createElement("td");
    celda.textContent = texto;
    if (clase) {
        celda.className = clase;
    }
    return celda;
}

function crearFila(corte) {
    const fila = document.createElement("tr");
    const fecha = new Date(corte.fecha + "T12:00:00").toLocaleDateString("es-MX");
    const diferencia = Number(corte.diferencia);
    let estado = "Exacto";
    let clase = "exacto";
    let diferenciaVisible = formatoMoneda.format(diferencia);

    if (diferencia > 0) {
        estado = "Sobrante";
        clase = "sobrante";
        diferenciaVisible = "+" + formatoMoneda.format(diferencia);
    } else if (diferencia < 0) {
        estado = "Faltante";
        clase = "faltante";
    }

    const celdaEstado = document.createElement("td");
    celdaEstado.className = "estado-celda";
    const badge = document.createElement("span");
    badge.className = "badge_estado badge_" + clase;
    badge.textContent = estado;
    celdaEstado.appendChild(badge);

    fila.append(
        crearCelda(corte.id_corte),
        crearCelda(fecha),
        crearCelda(formatoMoneda.format(Number(corte.efectivo_esperado))),
        crearCelda(formatoMoneda.format(Number(corte.efectivo_contado))),
        celdaEstado,
        crearCelda(diferenciaVisible, "diff_" + clase)
    );
    return fila;
}

function mostrarError(mensaje) {
    mensajeTabla.textContent = mensaje;
    mensajeTabla.hidden = false;
    cuerpoTabla.replaceChildren();
    totalDiferencias.textContent = "—";
    totalDiferencias.className = "";
}

async function cargarEstadisticas(filtroAplicado) {
    const fechas = obtenerFechasFiltro(filtroAplicado);
    if ((fechas.fechaDesde && !fechas.fechaHasta) || (!fechas.fechaDesde && fechas.fechaHasta)) {
        mostrarError("Selecciona ambas fechas (Desde y Hasta) para filtrar.");
        return;
    }
    if (fechas.fechaDesde && fechas.fechaDesde > fechas.fechaHasta) {
        mostrarError("La fecha inicial no puede ser mayor que la fecha final.");
        return;
    }

    mensajeTabla.textContent = "Cargando cortes de caja...";
    mensajeTabla.hidden = false;
    cuerpoTabla.replaceChildren();
    totalDiferencias.textContent = "—";
    totalDiferencias.className = "";

    const parametros = new URLSearchParams({ action: "estadisticas" });
    if (fechas.fechaDesde) {
        parametros.set("fecha_desde", fechas.fechaDesde);
        parametros.set("fecha_hasta", fechas.fechaHasta);
    }

    try {
        const respuestaHttp = await fetch("../PHP-Code/estadisticasCaja.php?" + parametros.toString());
        const respuesta = await respuestaHttp.json();

        if (respuesta.redirect) {
            window.top.location.href = respuesta.redirect;
            return;
        }
        if (!respuestaHttp.ok || respuesta.status !== "success") {
            mostrarError(respuesta.mensaje || "No fue posible cargar las estadísticas de caja.");
            return;
        }

        respuesta.cortes.forEach(corte => cuerpoTabla.appendChild(crearFila(corte)));
        const total = Number(respuesta.diferencia_total);
        totalDiferencias.textContent = total > 0
            ? "+" + formatoMoneda.format(total)
            : formatoMoneda.format(total);
        totalDiferencias.className = total > 0
            ? "diff_sobrante"
            : total < 0 ? "diff_faltante" : "diff_exacto";
        mensajeTabla.textContent = respuesta.cortes.length
            ? ""
            : "No hay cortes de caja en este periodo.";
        mensajeTabla.hidden = respuesta.cortes.length > 0;
    } catch (error) {
        console.error("Error al cargar las estadísticas de caja:", error);
        mostrarError("No fue posible conectar con el servidor.");
    }
}

cargarEstadisticas();

if (window.parent && window.parent !== window) {
    window.addEventListener("message", evento => {
        if (evento.origin !== window.location.origin || evento.source !== window.parent) {
            return;
        }

        if (!evento.data || evento.data.tipo !== "filtrar-estadisticas-caja") {
            return;
        }

        cargarEstadisticas({
            fechaDesde: evento.data.fechaDesde || "",
            fechaHasta: evento.data.fechaHasta || ""
        });
    });
}
