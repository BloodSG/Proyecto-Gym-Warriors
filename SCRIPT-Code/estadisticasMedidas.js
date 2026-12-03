const graficaMedidas = document.querySelector("#measure-chart");
const estadoGraficaMedidas = document.querySelector("#measure-chart-status");
const selectorMedida = document.querySelector("#measure-chart-select");

let clienteDeGrafica = null;
let solicitudGrafica = 0;

const altoGrafica = 300;
const areaGrafica = {
    izquierda: 70,
    derecha: 880,
    arriba: 35,
    abajo: 225
};

function crearElementoSvg(nombre, atributos = {}) {
    const elemento = document.createElementNS("http://www.w3.org/2000/svg", nombre);
    Object.entries(atributos).forEach(([clave, valor]) => {
        elemento.setAttribute(clave, valor);
    });
    return elemento;
}

function formatoFecha(fecha) {
    const partesISO = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha);
    if (partesISO) {
        return `${partesISO[3]}/${partesISO[2]}/${partesISO[1]}`;
    }

    const partesLocal = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fecha);
    return partesLocal ? fecha : String(fecha);
}

function formatoValor(valor) {
    return Number(valor).toLocaleString("es-MX", { maximumFractionDigits: 2 });
}

function dibujarGrafica(registros, etiquetaMedida) {
    graficaMedidas.replaceChildren();

    const puntos = registros
        .map(registro => ({
            fecha: String(registro.fecha_registro),
            valor: Number(registro.valor)
        }))
        .filter(registro => Number.isFinite(registro.valor) && registro.valor > 0);

    if (puntos.length === 0) {
        estadoGraficaMedidas.textContent = `No hay mediciones válidas de ${etiquetaMedida} para este cliente.`;
        graficaMedidas.setAttribute("aria-label", `Sin datos de ${etiquetaMedida}`);
        return;
    }

    let minimo = Infinity;
    let maximo = -Infinity;
    puntos.forEach(punto => {
        minimo = Math.min(minimo, punto.valor);
        maximo = Math.max(maximo, punto.valor);
    });
    const margen = minimo === maximo
        ? Math.max(Math.abs(minimo) * 0.1, 1)
        : (maximo - minimo) * 0.12;
    const limiteInferior = Math.max(0, minimo - margen);
    const limiteSuperior = maximo + margen;
    const rango = limiteSuperior - limiteInferior || 1;
    const altura = areaGrafica.abajo - areaGrafica.arriba;
    const ancho = areaGrafica.derecha - areaGrafica.izquierda;
    const coordenadas = puntos.map((punto, indice) => ({
        ...punto,
        x: puntos.length === 1
            ? areaGrafica.izquierda + ancho / 2
            : areaGrafica.izquierda + (indice / (puntos.length - 1)) * ancho,
        y: areaGrafica.abajo - ((punto.valor - limiteInferior) / rango) * altura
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

    const indicesFechas = new Set();
    if (coordenadas.length <= 6) {
        coordenadas.forEach((_, indice) => indicesFechas.add(indice));
    } else {
        for (let indice = 0; indice <= 5; indice++) {
            indicesFechas.add(Math.round((indice / 5) * (coordenadas.length - 1)));
        }
    }

    indicesFechas.forEach(indice => {
        const punto = coordenadas[indice];
        const etiqueta = crearElementoSvg("text", {
            x: punto.x,
            y: altoGrafica - 20,
            "text-anchor": "middle"
        });
        etiqueta.textContent = formatoFecha(punto.fecha);
        etiquetas.appendChild(etiqueta);
    });

    const linea = crearElementoSvg("polyline", {
        class: "chart-line",
        points: coordenadas.map(punto => `${punto.x},${punto.y}`).join(" ")
    });
    const grupoPuntos = crearElementoSvg("g", { class: "chart-points" });

    coordenadas.forEach(punto => {
        const circulo = crearElementoSvg("circle", {
            cx: punto.x,
            cy: punto.y,
            r: 5
        });
        const titulo = crearElementoSvg("title");
        titulo.textContent = `${formatoFecha(punto.fecha)}: ${formatoValor(punto.valor)}`;
        circulo.appendChild(titulo);
        grupoPuntos.appendChild(circulo);
    });

    graficaMedidas.append(rejilla, etiquetas, linea, grupoPuntos);
    graficaMedidas.setAttribute(
        "aria-label",
        `Evolución de ${etiquetaMedida} en ${puntos.length} mediciones`
    );
    estadoGraficaMedidas.textContent = `${puntos.length} medición${puntos.length === 1 ? "" : "es"} de ${etiquetaMedida}.`;
}

async function cargarGraficaMedidas() {
    const numeroSolicitud = ++solicitudGrafica;
    graficaMedidas.replaceChildren();

    if (!clienteDeGrafica) {
        estadoGraficaMedidas.textContent = "Selecciona un cliente para ver su evolución.";
        graficaMedidas.setAttribute("aria-label", "Gráfica de evolución de medidas");
        return;
    }

    const opcionSeleccionada = selectorMedida.options[selectorMedida.selectedIndex];
    const etiquetaMedida = opcionSeleccionada.textContent;
    estadoGraficaMedidas.textContent = "Cargando mediciones...";

    try {
        const parametros = new URLSearchParams({
            id_usuario: clienteDeGrafica,
            medida: selectorMedida.value
        });
        const respuesta = await fetch(`../PHP-Code/estadisticasMedidas.php?${parametros.toString()}`);
        const resultado = await respuesta.json();

        if (!respuesta.ok || resultado.status !== "success") {
            throw new Error(resultado.mensaje || "No fue posible cargar la gráfica.");
        }

        if (numeroSolicitud !== solicitudGrafica) {
            return;
        }
        dibujarGrafica(resultado.datos || [], etiquetaMedida);
    } catch (error) {
        if (numeroSolicitud !== solicitudGrafica) {
            return;
        }
        estadoGraficaMedidas.textContent = error.message;
        graficaMedidas.setAttribute("aria-label", "No se pudo cargar la gráfica");
    }
}

document.addEventListener("medidas:cliente", evento => {
    clienteDeGrafica = evento.detail.id_usuario;
    cargarGraficaMedidas();
});

selectorMedida.addEventListener("change", cargarGraficaMedidas);