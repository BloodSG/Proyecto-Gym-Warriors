const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

const formatoPiezas = new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: 2
});

const selectorOrden = document.getElementById("orden");
const listaCantidad = document.querySelector(".top5.por-cantidad");
const listaMonto = document.querySelector(".top5.por-monto");
const cuerpoInventario = document.querySelector("table tbody");

function obtenerFechasFiltro() {
    let fechaInicio = "";
    let fechaFin = "";

    try {
        if (window.parent && window.parent !== window && window.parent.document) {
            const docPadre = window.parent.document;
            const inputInicio = docPadre.getElementById("date-from");
            const inputFin = docPadre.getElementById("date-to");

            if (inputInicio && inputInicio.value) {
                fechaInicio = inputInicio.value;
            }
            if (inputFin && inputFin.value) {
                fechaFin = inputFin.value;
            }
        }
    } catch (_) {
        // Ignora si el padre no es accesible en algún contexto
    }

    return {
        fechaInicio: fechaInicio,
        fechaFin: fechaFin
    };
}

function formatearPiezas(cantidad) {
    return `${formatoPiezas.format(cantidad)} pzas`;
}

function alternarListaOrden() {
    const modo = selectorOrden ? selectorOrden.value : "cantidad";
    if (listaCantidad) {
        listaCantidad.style.display = modo === "cantidad" ? "" : "none";
    }
    if (listaMonto) {
        listaMonto.style.display = modo === "monto" ? "" : "none";
    }
}

function crearItemTop(item, priorizarMonto) {
    const li = document.createElement("li");

    const spanNombre = document.createElement("span");
    spanNombre.className = "nombre";
    spanNombre.textContent = item.nombre;

    const divPista = document.createElement("div");
    divPista.className = "pista";

    const divBarra = document.createElement("div");
    divBarra.className = "barra";
    divBarra.style.setProperty("--w", `${item.ancho}%`);
    divPista.appendChild(divBarra);

    const spanValor = document.createElement("span");
    spanValor.className = "valor";

    const fuerte = document.createElement("strong");
    if (priorizarMonto) {
        fuerte.textContent = formatoMoneda.format(item.monto);
        spanValor.append(fuerte, ` · ${formatearPiezas(item.cantidad)}`);
    } else {
        fuerte.textContent = formatearPiezas(item.cantidad);
        spanValor.append(fuerte, ` · ${formatoMoneda.format(item.monto)}`);
    }

    li.append(spanNombre, divPista, spanValor);
    return li;
}

function renderizarTop(contenedor, items, priorizarMonto, mensajeVacio) {
    if (!contenedor) return;
    contenedor.replaceChildren();

    if (!items || items.length === 0) {
        const liVacio = document.createElement("li");
        liVacio.className = "vacio";
        liVacio.textContent = mensajeVacio;
        contenedor.appendChild(liVacio);
        return;
    }

    items.forEach(item => {
        contenedor.appendChild(crearItemTop(item, priorizarMonto));
    });
}

function renderizarInventarioBajo(productos) {
    if (!cuerpoInventario) return;
    cuerpoInventario.replaceChildren();

    if (!productos || productos.length === 0) {
        const filaVacia = document.createElement("tr");
        filaVacia.className = "fila-vacia";

        const celdaVacia = document.createElement("td");
        celdaVacia.className = "vacio";
        celdaVacia.colSpan = 3;
        celdaVacia.textContent = "Todo el inventario está en buen nivel";

        filaVacia.appendChild(celdaVacia);
        cuerpoInventario.appendChild(filaVacia);
        return;
    }

    productos.forEach(prod => {
        const fila = document.createElement("tr");
        fila.className = prod.stock === 0 ? "stock-cero" : "stock-bajo";

        const celdaNombre = document.createElement("td");
        celdaNombre.textContent = prod.nombre;

        const celdaCategoria = document.createElement("td");
        celdaCategoria.textContent = prod.categoria;

        const celdaStock = document.createElement("td");
        celdaStock.className = "num piezas";
        celdaStock.textContent = String(prod.stock);

        fila.append(celdaNombre, celdaCategoria, celdaStock);
        cuerpoInventario.appendChild(fila);
    });
}

function cargarEstadisticas() {
    const fechas = obtenerFechasFiltro();
    const params = new URLSearchParams();

    if (fechas.fechaInicio) {
        params.set("fecha_desde", fechas.fechaInicio);
    }
    if (fechas.fechaFin) {
        params.set("fecha_hasta", fechas.fechaFin);
    }

    const queryString = params.toString();
    const url = "../PHP-Code/estadisticas_ventas.php" + (queryString ? "?" + queryString : "");

    fetch(url)
        .then(respuesta => respuesta.json())
        .then(data => {
            if (data.status !== "success") {
                const msg = data.mensaje || "Sin datos";
                renderizarTop(listaCantidad, [], false, msg);
                renderizarTop(listaMonto, [], true, msg);
                renderizarInventarioBajo([]);
                return;
            }

            renderizarTop(listaCantidad, data.top_cantidad, false, "Sin ventas registradas en el periodo.");
            renderizarTop(listaMonto, data.top_monto, true, "Sin ventas registradas en el periodo.");
            renderizarInventarioBajo(data.bajo_inventario);
            alternarListaOrden();
        })
        .catch(error => {
            console.error(error);
            renderizarTop(listaCantidad, [], false, "No se pudieron cargar las estadísticas.");
            renderizarTop(listaMonto, [], true, "No se pudieron cargar las estadísticas.");
        });
}

function conectarEventosFiltro() {
    try {
        if (!window.parent || window.parent === window || !window.parent.document) return;

        const docPadre = window.parent.document;
        const botonAplicar = docPadre.querySelector(".date-filter .filter-button, .filter-button");
        const formularioFecha = docPadre.querySelector(".date-filter");
        const inputInicio = docPadre.getElementById("date-from");
        const inputFin = docPadre.getElementById("date-to");

        if (botonAplicar && !botonAplicar.dataset.ventasClickBound) {
            botonAplicar.dataset.ventasClickBound = "1";
            botonAplicar.addEventListener("click", () => {
                cargarEstadisticas();
            });
        }

        if (formularioFecha && !formularioFecha.dataset.ventasSubmitBound) {
            formularioFecha.dataset.ventasSubmitBound = "1";
            formularioFecha.addEventListener("submit", (e) => {
                e.preventDefault();
                cargarEstadisticas();
            });
        }

        [inputInicio, inputFin].forEach(campo => {
            if (campo && !campo.dataset.ventasChangeBound) {
                campo.dataset.ventasChangeBound = "1";
                campo.addEventListener("change", () => {
                    cargarEstadisticas();
                });
            }
        });

        const iframe = docPadre.querySelector('iframe[name="contenidoEstadisticas"]');
        if (iframe && !iframe.dataset.ventasLoadBound) {
            iframe.dataset.ventasLoadBound = "1";
            iframe.addEventListener("load", () => {
                cargarEstadisticas();
            });
        }
    } catch (_) {
        // Ignora errores de acceso entre marcos si ocurren
    }
}

if (selectorOrden) {
    selectorOrden.addEventListener("change", alternarListaOrden);
}

window.addEventListener("pageshow", () => {
    conectarEventosFiltro();
    cargarEstadisticas();
});

alternarListaOrden();
conectarEventosFiltro();
cargarEstadisticas();