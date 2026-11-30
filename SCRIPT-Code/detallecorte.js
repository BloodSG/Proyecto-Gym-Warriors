const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});
const corteSeleccionado = new URLSearchParams(window.location.search).get("id_corte");
const cuerpoMovimientos = document.querySelector("tbody");
const textoDiferencia = document.getElementById("detalle-diferencia");

function ponerTexto(identificador, texto) {
    document.getElementById(identificador).textContent = texto;
}

function crearCeldaConEtiqueta(texto, claseEtiqueta) {
    const celda = document.createElement("td");
    const etiqueta = document.createElement("span");
    etiqueta.className = claseEtiqueta;
    etiqueta.textContent = texto;
    celda.appendChild(etiqueta);
    return celda;
}

function crearFilaMovimiento(movimiento) {
    const fila = document.createElement("tr");
    const celdaHora = document.createElement("td");
    celdaHora.textContent = movimiento.hora;
    const celdaMonto = document.createElement("td");
    celdaMonto.className = "num";
    celdaMonto.textContent = formatoMoneda.format(movimiento.monto);
    fila.append(
        celdaHora,
        crearCeldaConEtiqueta(movimiento.tipo, "tipo"),
        crearCeldaConEtiqueta(movimiento.metodo, "pago " + movimiento.metodo),
        celdaMonto
    );
    return fila;
}

function mostrarCorte(corte) {
    ponerTexto("detalle-fecha", new Date(corte.fecha + "T12:00:00").toLocaleDateString("es-MX"));
    ponerTexto("detalle-responsable", corte.responsable || "");
    ponerTexto("detalle-fondo", formatoMoneda.format(corte.fondo_inicial));
    ponerTexto("detalle-efectivo", formatoMoneda.format(corte.total_efectivo));
    ponerTexto("detalle-transferencias", formatoMoneda.format(corte.total_transferencias));
    ponerTexto("detalle-tarjeta", formatoMoneda.format(corte.total_tarjeta));
    ponerTexto("detalle-total", formatoMoneda.format(corte.total_dia));
    ponerTexto("detalle-esperado", formatoMoneda.format(corte.efectivo_esperado));
    ponerTexto("detalle-contado", formatoMoneda.format(corte.efectivo_contado));
    textoDiferencia.textContent = formatoMoneda.format(corte.diferencia);
    textoDiferencia.className = corte.diferencia === 0 ? "dif-ok" : "dif-mal";
}

cuerpoMovimientos.replaceChildren();

if (corteSeleccionado) {
    fetch("../PHP-Code/caja.php?action=detalle&id_corte=" + encodeURIComponent(corteSeleccionado))
        .then(respuesta => respuesta.json())
        .then(respuesta => {
            if (respuesta.redirect) {
                window.location.href = respuesta.redirect;
                return;
            }
            if (respuesta.status !== "success") {
                alert(respuesta.mensaje);
                return;
            }
            mostrarCorte(respuesta.corte);
            respuesta.movimientos.forEach(movimiento => {
                cuerpoMovimientos.appendChild(crearFilaMovimiento(movimiento));
            });
        })
        .catch((error) => {
            console.error(error);
            alert("No fue posible conectar con el servidor.");
        });
}