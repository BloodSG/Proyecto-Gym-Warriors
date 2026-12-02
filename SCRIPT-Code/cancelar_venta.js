const urlCancelacion = "../PHP-Code/cancelar_venta.php";
const tablaVentas = document.getElementById("tabla-ventas-body");
const modalCancelacion = document.getElementById("modalCancelar");
const formularioCancelacion = document.getElementById("formCancelarVenta");
const campoMotivo = document.getElementById("motivoCancelacion");
const botonConfirmar = document.getElementById("btnConfirmarCancelacion");
let idVentaSeleccionada = "";

async function leerRespuesta(respuesta) {
    const resultado = await respuesta.json();
    if (!respuesta.ok || !resultado.estado) {
        throw new Error(resultado.mensaje || "Ocurrio un error al procesar la solicitud.");
    }
    return resultado;
}

function agregarCelda(fila, texto, clase) {
    const celda = document.createElement("td");
    celda.textContent = texto;
    if (clase) celda.className = clase;
    fila.appendChild(celda);
    return celda;
}

function mostrarVentas(ventas) {
    tablaVentas.replaceChildren();

    if (ventas.length === 0) {
        const fila = document.createElement("tr");
        agregarCelda(fila, "No hay ventas registradas.", "");
        fila.firstElementChild.colSpan = 7;
        tablaVentas.appendChild(fila);
        return;
    }

    ventas.forEach((venta) => {
        const fila = document.createElement("tr");
        const estado = String(venta.estado || "").toLowerCase();
        const etiquetaEstado = estado === "completada"
            ? "Completada"
            : estado === "cancelada"
                ? "Cancelada"
                : estado || "Pendiente";

        agregarCelda(fila, "#" + venta.id_venta, "col-id");
        agregarCelda(fila, venta.cliente || "Venta sin cliente", "col-cliente");
        agregarCelda(fila, venta.concepto || "Sin conceptos", "col-concepto");
        agregarCelda(fila, "$" + Number(venta.total).toFixed(2), "col-total");
        agregarCelda(fila, venta.fecha || "", "col-fecha");

        const celdaEstado = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = "badge " + (estado || "pendiente");
        badge.textContent = etiquetaEstado;
        celdaEstado.appendChild(badge);
        fila.appendChild(celdaEstado);

        const celdaAccion = document.createElement("td");
        celdaAccion.className = "col-acciones";
        if (estado === "completada" || estado === "pendiente") {
            const boton = document.createElement("button");
            boton.type = "button";
            boton.className = "btn-cancelar-venta";
            boton.dataset.idVenta = venta.id_venta;
            boton.textContent = "Cancelar venta";
            celdaAccion.appendChild(boton);
        } else {
            const nota = document.createElement("span");
            nota.className = "texto-auxiliar";
            nota.textContent = "N/A";
            celdaAccion.appendChild(nota);
        }
        fila.appendChild(celdaAccion);
        tablaVentas.appendChild(fila);
    });
}

async function cargarVentas() {
    try {
        const respuesta = await fetch(urlCancelacion);
        const resultado = await leerRespuesta(respuesta);
        mostrarVentas(resultado.datos || []);
    } catch (error) {
        const fila = document.createElement("tr");
        agregarCelda(fila, error.message, "");
        fila.firstElementChild.colSpan = 7;
        tablaVentas.replaceChildren(fila);
    }
}

tablaVentas.addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-id-venta]");
    if (!boton) return;

    idVentaSeleccionada = boton.dataset.idVenta;
    campoMotivo.value = "";
    modalCancelacion.showPopover();
    campoMotivo.focus();
});

formularioCancelacion.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!idVentaSeleccionada || !formularioCancelacion.reportValidity()) return;

    botonConfirmar.disabled = true;
    try {
        const respuesta = await fetch(urlCancelacion, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                id_venta: idVentaSeleccionada,
                motivo: campoMotivo.value.trim()
            })
        });
        const resultado = await leerRespuesta(respuesta);
        modalCancelacion.hidePopover();
        formularioCancelacion.reset();
        idVentaSeleccionada = "";
        alert(resultado.mensaje);
        await cargarVentas();
    } catch (error) {
        alert(error.message);
    } finally {
        botonConfirmar.disabled = false;
    }
});

cargarVentas();
