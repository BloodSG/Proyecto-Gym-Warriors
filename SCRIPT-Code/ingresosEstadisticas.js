const formatoMonedaBarras = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0
});
const nombresMeses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const maxMeses = 12;

const rejillaBarras = document.getElementById("barrasIngresosGrid");
const plantillaMes = document.getElementById("tplColumnaIngresoMes");
const tarjetaBarras = document.querySelector(".ingresos-card");
const mensajeBarras = document.createElement("p");
mensajeBarras.style.cssText = "margin:12px 0;font-size:14px;opacity:.8;";
tarjetaBarras.insertBefore(mensajeBarras, document.getElementById("graficaIngresosMensuales"));

function obtenerFechasBarras(filtroAplicado) {
    if (filtroAplicado) {
        return filtroAplicado;
    }

    try {
        // Esta página está dentro de estadisticasingresos.html, que a su vez está dentro de la principal.
        const principal = window.parent.parent;
        const fechaDesde = principal.document.getElementById("date-from");
        const fechaHasta = principal.document.getElementById("date-to");
        return {
            fechaDesde: fechaDesde ? fechaDesde.value : "",
            fechaHasta: fechaHasta ? fechaHasta.value : ""
        };
    } catch (error) {
        const parametros = new URLSearchParams(window.location.search);
        return {
            fechaDesde: parametros.get("fecha_desde") || "",
            fechaHasta: parametros.get("fecha_hasta") || ""
        };
    }
}

function mostrarMensajeBarras(mensaje) {
    mensajeBarras.textContent = mensaje;
    mensajeBarras.hidden = mensaje === "";
}

function nombreMes(mesTexto, variosAnios) {
    const partes = mesTexto.split("-");
    const nombre = nombresMeses[parseInt(partes[1], 10) - 1] || mesTexto;
    return variosAnios ? nombre + " " + partes[0].slice(2) : nombre;
}

function dibujarBarras(meses) {
    rejillaBarras.innerHTML = "";
    const lista = meses.slice(-maxMeses);
    const variosAnios = new Set(lista.map(m => m.mes.slice(0, 4))).size > 1;
    const maximo = Math.max(1, ...lista.map(m => m.total));

    lista.forEach(dato => {
        const columna = plantillaMes.content.firstElementChild.cloneNode(true);
        const etiqueta = nombreMes(dato.mes, variosAnios);
        const alturaTotal = (dato.total / maximo) * 100;
        const pctVentas = dato.total > 0 ? (dato.ventas / dato.total) * 100 : 0;
        const pctMembresias = dato.total > 0 ? (dato.membresias / dato.total) * 100 : 0;

        columna.dataset.mes = etiqueta;
        columna.dataset.membresias = dato.membresias;
        columna.dataset.ventas = dato.ventas;
        columna.dataset.total = dato.total;
        columna.querySelector('[data-field="total"]').textContent = formatoMonedaBarras.format(dato.total);
        columna.querySelector('[data-field="mes"]').textContent = etiqueta;
        columna.querySelector(".barra-pila").style.height = alturaTotal + "%";

        const segVentas = columna.querySelector('[data-field="seg-ventas"]');
        segVentas.style.height = pctVentas + "%";
        segVentas.title = "Ventas: " + formatoMonedaBarras.format(dato.ventas);

        const segMembresias = columna.querySelector('[data-field="seg-membresias"]');
        segMembresias.style.height = pctMembresias + "%";
        segMembresias.title = "Membresías: " + formatoMonedaBarras.format(dato.membresias);

        rejillaBarras.appendChild(columna);
    });
}

async function cargarBarras(filtroAplicado) {
    const fechas = obtenerFechasBarras(filtroAplicado);
    rejillaBarras.innerHTML = "";

    if ((fechas.fechaDesde && !fechas.fechaHasta) || (!fechas.fechaDesde && fechas.fechaHasta)) {
        mostrarMensajeBarras("Selecciona ambas fechas (Desde y Hasta) para filtrar.");
        return;
    }
    if (fechas.fechaDesde && fechas.fechaDesde > fechas.fechaHasta) {
        mostrarMensajeBarras("La fecha inicial no puede ser mayor que la fecha final.");
        return;
    }

    mostrarMensajeBarras("Cargando ingresos mensuales...");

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
            mostrarMensajeBarras(respuesta.mensaje || "No fue posible cargar los ingresos mensuales.");
            return;
        }
        if (!respuesta.hay_datos || !respuesta.por_mes || respuesta.por_mes.length === 0) {
            mostrarMensajeBarras("No hay ingresos en este periodo.");
            return;
        }

        dibujarBarras(respuesta.por_mes);
        mostrarMensajeBarras("");
    } catch (error) {
        console.error("Error al cargar los ingresos mensuales:", error);
        mostrarMensajeBarras("No fue posible conectar con el servidor.");
    }
}

cargarBarras();

window.addEventListener("message", evento => {
    if (evento.origin !== window.location.origin || evento.source !== window.parent) {
        return;
    }
    if (!evento.data || evento.data.tipo !== "filtrar-estadisticas-caja") {
        return;
    }

    cargarBarras({
        fechaDesde: evento.data.fechaDesde || "",
        fechaHasta: evento.data.fechaHasta || ""
    });
});