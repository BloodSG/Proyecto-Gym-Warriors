const cuerpoHistorial = document.getElementById("historial-cortes");
const filaVacia = cuerpoHistorial.querySelector(".fila-vacia");
const textoVacio = filaVacia.querySelector(".vacio");
const parametrosUrl = new URLSearchParams(window.location.search);
const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

function crearCelda(texto, clase) {
    const celda = document.createElement("td");
    celda.textContent = texto;
    if (clase) {
        celda.className = clase;
    }
    return celda;
}

function crearEnlace(texto, idCorte, clase) {
    const enlace = document.createElement("a");
    enlace.href = "detallecorte.html?id_corte=" + encodeURIComponent(idCorte);
    enlace.textContent = texto;
    if (clase) {
        enlace.className = clase;
    }
    return enlace;
}

function crearFila(corte) {
    const fila = document.createElement("tr");
    const fechaVisible = new Date(corte.fecha + "T12:00:00").toLocaleDateString("es-MX");
    const celdaFecha = document.createElement("td");
    celdaFecha.appendChild(crearEnlace(fechaVisible, corte.id_corte));
    const celdaAccion = document.createElement("td");
    celdaAccion.appendChild(crearEnlace("Ver detalle", corte.id_corte, "btn-sec btn-detalle"));
    const claseDiferencia = corte.diferencia === 0 ? "num dif-ok" : "num dif-mal";
    fila.append(
        celdaFecha,
        crearCelda(corte.responsable || ""),
        crearCelda(formatoMoneda.format(corte.total_dia), "num"),
        crearCelda(formatoMoneda.format(corte.diferencia), claseDiferencia),
        celdaAccion
    );
    return fila;
}

function mostrarSinCortes(mensaje) {
    textoVacio.textContent = mensaje;
    filaVacia.hidden = false;
}

cuerpoHistorial.querySelectorAll("tr:not(.fila-vacia)").forEach(fila => fila.remove());
filaVacia.hidden = true;

const parametrosConsulta = new URLSearchParams({ action: "historial" });
if (parametrosUrl.get("fecha_desde")) {
    parametrosConsulta.set("fecha_desde", parametrosUrl.get("fecha_desde"));
}
if (parametrosUrl.get("fecha_hasta")) {
    parametrosConsulta.set("fecha_hasta", parametrosUrl.get("fecha_hasta"));
}

fetch("../PHP-Code/caja.php?" + parametrosConsulta.toString())
    .then(respuesta => respuesta.json())
    .then(respuesta => {
        if (respuesta.redirect) {
            window.location.href = respuesta.redirect;
            return;
        }
        if (respuesta.status !== "success") {
            mostrarSinCortes(respuesta.mensaje);
            return;
        }
        respuesta.cortes.forEach(corte => {
            cuerpoHistorial.insertBefore(crearFila(corte), filaVacia);
        });
        filaVacia.hidden = respuesta.cortes.length > 0;
    })
    .catch((error) => {
        console.error(error);
        mostrarSinCortes("No fue posible conectar con el servidor.");
    });