const graficaMedidas = document.querySelector("#measure-chart");
const estadoGraficaMedidas = document.querySelector("#measure-chart-status");
const leyendaGraficaMedidas = document.querySelector("#measure-chart-legend");
const encabezadoTablaMedidas = document.querySelector("#measure-chart-table-head");
const cuerpoTablaMedidas = document.querySelector("#measure-chart-table-body");
const selectorMedida = document.querySelector("#measure-chart-select");
const ultimaMedidaCliente = document.querySelector("#measure-chart-last");
const esVistaCliente = document.body.dataset.measureMode === "cliente";

let clienteDeGrafica = null;
let solicitudGrafica = 0;

const altoGrafica = 300;
const areaGrafica = {
    izquierda: 70,
    derecha: 880,
    arriba: 35,
    abajo: 225
};
const coloresGrafica = [
    "#4d9fff", "#b2dc52", "#f59e0b", "#a855f7", "#34d399",
    "#f43f5e", "#22d3ee", "#fb923c", "#e879f9", "#a3e635",
    "#818cf8", "#facc15", "#2dd4bf", "#fb7185", "#c084fc"
];

function crearElementoSvg(nombre, atributos = {}) {
    const elemento = document.createElementNS("http://www.w3.org/2000/svg", nombre);
    Object.entries(atributos).forEach(([clave, valor]) => {
        elemento.setAttribute(clave, valor);
    });
    return elemento;
}

function fechaATimestamp(fecha) {
    const texto = String(fecha);
    let partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto);
    if (partes) {
        return Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
    }

    partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
    if (partes) {
        return Date.UTC(Number(partes[3]), Number(partes[2]) - 1, Number(partes[1]));
    }

    return NaN;
}

function formatoFecha(fecha) {
    const timestamp = fechaATimestamp(fecha);
    if (!Number.isFinite(timestamp)) {
        return String(fecha);
    }
    return new Date(timestamp).toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "2-digit",
        year: "2-digit",
        timeZone: "UTC"
    });
}

function formatoValor(valor) {
    return Number(valor).toLocaleString("es-MX", { maximumFractionDigits: 2 });
}

function prepararSeries(series, compararTodas) {
    return series.map(serie => {
        const puntos = serie.datos
            .map(registro => ({
                fecha: String(registro.fecha_registro),
                timestamp: fechaATimestamp(registro.fecha_registro),
                valorOriginal: Number(registro.valor)
            }))
            .filter(punto => Number.isFinite(punto.valorOriginal) && punto.valorOriginal > 0)
            .sort((a, b) => a.timestamp - b.timestamp);

        const valorBase = puntos.length > 0 ? puntos[0].valorOriginal : null;
        return {
            ...serie,
            puntos: puntos.map(punto => ({
                ...punto,
                valorGrafica: compararTodas
                    ? (punto.valorOriginal / valorBase) * 100
                    : punto.valorOriginal
            }))
        };
    }).filter(serie => serie.puntos.length > 0);
}

function dibujarLeyenda(series) {
    leyendaGraficaMedidas.replaceChildren();

    series.forEach((serie, indice) => {
        const elemento = document.createElement("span");
        elemento.className = "chart-legend-item";

        const color = document.createElement("span");
        color.className = "chart-legend-color";
        color.style.backgroundColor = coloresGrafica[indice % coloresGrafica.length];

        const nombre = document.createElement("span");
        nombre.textContent = serie.nombre;

        elemento.append(color, nombre);
        leyendaGraficaMedidas.appendChild(elemento);
    });
}

function mostrarMensajeTabla(mensaje) {
    encabezadoTablaMedidas.replaceChildren();
    cuerpoTablaMedidas.replaceChildren();

    const fila = document.createElement("tr");
    const celda = document.createElement("td");
    celda.textContent = mensaje;
    fila.appendChild(celda);
    cuerpoTablaMedidas.appendChild(fila);
}

function dibujarTablaMedidas(series) {
    encabezadoTablaMedidas.replaceChildren();
    cuerpoTablaMedidas.replaceChildren();

    if (series.length === 0) {
        mostrarMensajeTabla("No hay mediciones registradas para mostrar.");
        return;
    }

    const filaEncabezado = document.createElement("tr");
    const encabezadoFecha = document.createElement("th");
    encabezadoFecha.scope = "col";
    encabezadoFecha.textContent = "Fecha de registro";
    filaEncabezado.appendChild(encabezadoFecha);

    series.forEach(serie => {
        const encabezado = document.createElement("th");
        encabezado.scope = "col";
        encabezado.textContent = serie.nombre;
        filaEncabezado.appendChild(encabezado);
    });
    encabezadoTablaMedidas.appendChild(filaEncabezado);

    const cantidadRegistros = Math.max(...series.map(serie => serie.datos.length));
    for (let indice = 0; indice < cantidadRegistros; indice++) {
        const fila = document.createElement("tr");
        const registroConFecha = series
            .map(serie => serie.datos[indice])
            .find(registro => registro);
        const celdaFecha = document.createElement("td");
        celdaFecha.textContent = registroConFecha
            ? formatoFecha(registroConFecha.fecha_registro)
            : "—";
        fila.appendChild(celdaFecha);

        series.forEach(serie => {
            const celda = document.createElement("td");
            const registro = serie.datos[indice];
            const valor = registro ? Number(registro.valor) : NaN;
            celda.textContent = Number.isFinite(valor) && valor > 0
                ? formatoValor(valor)
                : "Sin medida";
            fila.appendChild(celda);
        });
        cuerpoTablaMedidas.appendChild(fila);
    }
}

function dibujarGrafica(series, compararTodas) {
    graficaMedidas.replaceChildren();
    leyendaGraficaMedidas.replaceChildren();
    dibujarTablaMedidas(series);
    if (ultimaMedidaCliente) {
        ultimaMedidaCliente.textContent = compararTodas ? "Comparación de todas" : "--";
    }

    const seriesValidas = prepararSeries(series, compararTodas);
    if (seriesValidas.length === 0) {
        if (ultimaMedidaCliente) {
            ultimaMedidaCliente.textContent = "--";
        }
        estadoGraficaMedidas.textContent = "No hay mediciones válidas para graficar.";
        graficaMedidas.setAttribute("aria-label", "Sin datos para mostrar");
        return;
    }

    let minimo = Infinity;
    let maximo = -Infinity;
    let fechaMinima = Infinity;
    let fechaMaxima = -Infinity;
    let totalPuntos = 0;

    seriesValidas.forEach(serie => {
        serie.puntos.forEach(punto => {
            minimo = Math.min(minimo, punto.valorGrafica);
            maximo = Math.max(maximo, punto.valorGrafica);
            fechaMinima = Math.min(fechaMinima, punto.timestamp);
            fechaMaxima = Math.max(fechaMaxima, punto.timestamp);
            totalPuntos++;
        });
    });

    const margen = minimo === maximo
        ? Math.max(Math.abs(minimo) * 0.1, 1)
        : (maximo - minimo) * 0.12;
    const limiteInferior = Math.max(0, minimo - margen);
    const limiteSuperior = maximo + margen;
    const rango = limiteSuperior - limiteInferior || 1;
    const altura = areaGrafica.abajo - areaGrafica.arriba;
    const ancho = areaGrafica.derecha - areaGrafica.izquierda;
    const rangoFechas = fechaMaxima - fechaMinima;
    const coordenadasSeries = seriesValidas.map((serie, indice) => ({
        ...serie,
        color: coloresGrafica[indice % coloresGrafica.length],
        coordenadas: serie.puntos.map(punto => ({
            ...punto,
            x: rangoFechas === 0
                ? areaGrafica.izquierda + ancho / 2
                : areaGrafica.izquierda + ((punto.timestamp - fechaMinima) / rangoFechas) * ancho,
            y: areaGrafica.abajo - ((punto.valorGrafica - limiteInferior) / rango) * altura
        }))
    }));

    const rejilla = crearElementoSvg("g", { class: "chart-grid" });
    const etiquetas = crearElementoSvg("g", { class: "chart-axis-labels" });

    for (let indice = 0; indice <= 4; indice++) {
        const fraccion = indice / 4;
        const y = areaGrafica.arriba + fraccion * altura;
        const valor = limiteSuperior - fraccion * rango;
        rejilla.appendChild(crearElementoSvg("line", {
            x1: areaGrafica.izquierda,
            y1: y,
            x2: areaGrafica.derecha,
            y2: y
        }));

        const etiqueta = crearElementoSvg("text", {
            x: areaGrafica.izquierda - 10,
            y: y + 4,
            "text-anchor": "end"
        });
        etiqueta.textContent = formatoValor(valor);
        etiquetas.appendChild(etiqueta);
    }

    const fechasUnicas = [];
    for (let i = 0; i < coordenadasSeries.length; i++)
    {
        const listaPuntos = coordenadasSeries[i].coordenadas;
        for (let j = 0; j < listaPuntos.length; j++)
        {
            const ts = listaPuntos[j].timestamp;
            if (!fechasUnicas.includes(ts))
            {
                fechasUnicas.push(ts);
            }
        }
    }
    fechasUnicas.sort(function (a, b)
    {
        return a - b;
    });

    const indicesFechas = [];
    const maxEtiquetas = 12;
    if (fechasUnicas.length <= maxEtiquetas)
    {
        for (let indice = 0; indice < fechasUnicas.length; indice++)
        {
            indicesFechas.push(indice);
        }
    }
    else
    {
        for (let indice = 0; indice < maxEtiquetas; indice++)
        {
            const pos = Math.round((indice / (maxEtiquetas - 1)) * (fechasUnicas.length - 1));
            if (!indicesFechas.includes(pos))
            {
                indicesFechas.push(pos);
            }
        }
    }

    for (let i = 0; i < indicesFechas.length; i++)
    {
        const indice = indicesFechas[i];
        const timestamp = fechasUnicas[indice];
        let x = areaGrafica.izquierda + (ancho / 2);
        if (rangoFechas !== 0)
        {
            x = areaGrafica.izquierda + (((timestamp - fechaMinima) / rangoFechas) * ancho);
        }

        const etiqueta = crearElementoSvg("text", {
            x: x,
            y: altoGrafica - 20,
            "text-anchor": "middle"
        });
        etiqueta.textContent = new Date(timestamp).toLocaleDateString("es-MX", {
            day: "2-digit",
            month: "2-digit",
            timeZone: "UTC"
        });
        etiquetas.appendChild(etiqueta);
    }

    graficaMedidas.appendChild(rejilla);
    graficaMedidas.appendChild(etiquetas);

    coordenadasSeries.forEach(serie => {
        const linea = crearElementoSvg("polyline", {
            class: "chart-line",
            points: serie.coordenadas.map(punto => `${punto.x},${punto.y}`).join(" "),
            style: `stroke:${serie.color}`
        });
        const grupoPuntos = crearElementoSvg("g", { class: "chart-points" });

        serie.coordenadas.forEach(punto => {
            const circulo = crearElementoSvg("circle", {
                cx: punto.x,
                cy: punto.y,
                r: 5,
                style: `fill:${serie.color}`
            });
            const titulo = crearElementoSvg("title");
            const valor = compararTodas
                ? `${formatoValor(punto.valorOriginal)} (índice ${formatoValor(punto.valorGrafica)}, base 100)`
                : formatoValor(punto.valorOriginal);
            titulo.textContent = `${serie.nombre} — ${formatoFecha(punto.fecha)}: ${valor}`;
            circulo.appendChild(titulo);
            grupoPuntos.appendChild(circulo);
        });

        graficaMedidas.append(linea, grupoPuntos);
    });

    dibujarLeyenda(coordenadasSeries);
    graficaMedidas.setAttribute(
        "aria-label",
        compararTodas
            ? `Comparación normalizada de ${coordenadasSeries.length} medidas en ${totalPuntos} registros`
            : `Evolución de ${coordenadasSeries[0].nombre} en ${totalPuntos} registros`
    );
    if (compararTodas)
    {
        estadoGraficaMedidas.textContent = "";
    }
    else
    {
        let palabraMedicion = "mediciones";
        if (totalPuntos === 1)
        {
            palabraMedicion = "medición";
        }
        estadoGraficaMedidas.textContent = totalPuntos + " " + palabraMedicion + " de " + coordenadasSeries[0].nombre + ".";
    }
    if (ultimaMedidaCliente && !compararTodas) {
        const ultimoPunto = coordenadasSeries[0].puntos[coordenadasSeries[0].puntos.length - 1];
        ultimaMedidaCliente.textContent = `${formatoValor(ultimoPunto.valorOriginal)} — ${formatoFecha(ultimoPunto.fecha)}`;
    }
}

async function cargarGraficaMedidas() {
    const numeroSolicitud = ++solicitudGrafica;
    graficaMedidas.replaceChildren();
    leyendaGraficaMedidas.replaceChildren();

    if (!esVistaCliente && !clienteDeGrafica) {
        estadoGraficaMedidas.textContent = "Selecciona un cliente para ver su evolución.";
        graficaMedidas.setAttribute("aria-label", "Gráfica de evolución de medidas");
        mostrarMensajeTabla("Selecciona un cliente para consultar sus medidas.");
        if (ultimaMedidaCliente) {
            ultimaMedidaCliente.textContent = "--";
        }
        return;
    }

    const medida = selectorMedida.value;
    estadoGraficaMedidas.textContent = "Cargando mediciones...";
    mostrarMensajeTabla("Cargando mediciones...");
    if (ultimaMedidaCliente) {
        ultimaMedidaCliente.textContent = "--";
    }

    try {
        const parametros = new URLSearchParams({ medida: medida });
        if (esVistaCliente) {
            parametros.set("modo", "cliente");
        } else {
            parametros.set("id_usuario", clienteDeGrafica);
        }
        const respuesta = await fetch(`../PHP-Code/estadisticasMedidas.php?${parametros.toString()}`);
        const resultado = await respuesta.json();

        if (!respuesta.ok || resultado.status !== "success") {
            throw new Error(resultado.mensaje || "No fue posible cargar la gráfica.");
        }

        if (numeroSolicitud !== solicitudGrafica) {
            return;
        }
        dibujarGrafica(resultado.series || [], medida === "todas");
    } catch (error) {
        if (numeroSolicitud !== solicitudGrafica) {
            return;
        }
        estadoGraficaMedidas.textContent = error.message;
        graficaMedidas.setAttribute("aria-label", "No se pudo cargar la gráfica");
        mostrarMensajeTabla("No se pudieron cargar las mediciones.");
        if (ultimaMedidaCliente) {
            ultimaMedidaCliente.textContent = "--";
        }
    }
}

document.addEventListener("medidas:cliente", evento => {
    clienteDeGrafica = evento.detail.id_usuario;
    cargarGraficaMedidas();
});

selectorMedida.addEventListener("change", cargarGraficaMedidas);

if (esVistaCliente) {
    cargarGraficaMedidas();
}
