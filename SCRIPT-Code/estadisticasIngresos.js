const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});
const graficaPastel = document.querySelector(".pastel");
const filasLeyenda = document.querySelectorAll(".leyenda li");
const tarjetaIngresos = document.querySelector(".tarjeta-modulo");
const cajaPastel = document.querySelector(".pastel-box");
const mensajeIngresos = document.createElement("p");
tarjetaIngresos.insertBefore(mensajeIngresos, cajaPastel);

const nombresMetodos = ["Efectivo", "Transferencia", "Tarjeta"];
const colorSinDatos = "var(--card)";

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

function ponerFilaMetodo(fila, nombre, monto, porcentaje) {
    fila.querySelector(".monto").textContent = formatoMoneda.format(monto);
    fila.querySelector(".pct").textContent = porcentaje + "%";
    fila.title = nombre + ": " + porcentaje + "% · " + formatoMoneda.format(monto);
}

function limpiarGrafica() {
    nombresMetodos.forEach((nombre, posicion) => {
        ponerFilaMetodo(filasLeyenda[posicion], nombre, 0, 0);
    });
    filasLeyenda[3].querySelector("strong").textContent = formatoMoneda.format(0);
    graficaPastel.style.background = colorSinDatos;
    graficaPastel.setAttribute("aria-label", "Sin ingresos en el periodo");
}

function mostrarMensaje(mensaje) {
    mensajeIngresos.textContent = mensaje;
    mensajeIngresos.hidden = mensaje === "";
}

function mostrarIngresos(respuesta) {
    const efectivo = respuesta.por_metodo.efectivo;
    const transferencia = respuesta.por_metodo.transferencia;
    const tarjeta = respuesta.por_metodo.tarjeta;

    ponerFilaMetodo(filasLeyenda[0], "Efectivo", efectivo.monto, efectivo.porcentaje);
    ponerFilaMetodo(filasLeyenda[1], "Transferencia", transferencia.monto, transferencia.porcentaje);
    ponerFilaMetodo(filasLeyenda[2], "Tarjeta", tarjeta.monto, tarjeta.porcentaje);
    filasLeyenda[3].querySelector("strong").textContent = formatoMoneda.format(respuesta.total);

    const finEfectivo = efectivo.porcentaje;
    const finTransferencia = efectivo.porcentaje + transferencia.porcentaje;
    graficaPastel.style.background = "conic-gradient(var(--lime) 0 " + finEfectivo + "%, " +
        "var(--blue) " + finEfectivo + "% " + finTransferencia + "%, " +
        "#d5dbe8 " + finTransferencia + "% 100%)";
    graficaPastel.setAttribute(
        "aria-label",
        "Efectivo " + efectivo.porcentaje + "%, transferencia " + transferencia.porcentaje +
        "%, tarjeta " + tarjeta.porcentaje + "%"
    );
}

async function cargarIngresos(filtroAplicado) {
    const fechas = obtenerFechasFiltro(filtroAplicado);
    limpiarGrafica();

    if ((fechas.fechaDesde && !fechas.fechaHasta) || (!fechas.fechaDesde && fechas.fechaHasta)) {
        mostrarMensaje("Selecciona ambas fechas (Desde y Hasta) para filtrar.");
        return;
    }
    if (fechas.fechaDesde && fechas.fechaDesde > fechas.fechaHasta) {
        mostrarMensaje("La fecha inicial no puede ser mayor que la fecha final.");
        return;
    }

    mostrarMensaje("Cargando ingresos...");

    const parametros = new URLSearchParams();
    if (fechas.fechaDesde) {
        parametros.set("fecha_desde", fechas.fechaDesde);
        parametros.set("fecha_hasta", fechas.fechaHasta);
    }

    try {
        const respuestaHttp = await fetch("../PHP-Code/estadisticasIngresos.php?" + parametros.toString());
        const respuesta = await respuestaHttp.json();

        if (respuesta.redirect) {
            window.top.location.href = respuesta.redirect;
            return;
        }
        if (!respuestaHttp.ok || respuesta.status !== "success") {
            mostrarMensaje(respuesta.mensaje || "No fue posible cargar los ingresos.");
            return;
        }
        if (!respuesta.hay_datos) {
            mostrarMensaje("No hay ingresos en este periodo.");
            return;
        }

        mostrarIngresos(respuesta);
        mostrarMensaje("");
    } catch (error) {
        console.error("Error al cargar los ingresos:", error);
        mostrarMensaje("No fue posible conectar con el servidor.");
    }
}

cargarIngresos();

if (window.parent && window.parent !== window) {
    window.addEventListener("message", evento => {
        if (evento.origin !== window.location.origin || evento.source !== window.parent) {
            return;
        }

        if (!evento.data || evento.data.tipo !== "filtrar-estadisticas-caja") {
            return;
        }

        cargarIngresos({
            fechaDesde: evento.data.fechaDesde || "",
            fechaHasta: evento.data.fechaHasta || ""
        });

        const marcoBarras = document.querySelector(".ingresos-estadisticas-frame");
        if (marcoBarras && marcoBarras.contentWindow) {
            marcoBarras.contentWindow.postMessage(evento.data, window.location.origin);
        }
    });
}