// Reporte de estadisticas - Fitness Warriors
// Consume el PHP, llena los KPIs y tablas por ID y dibuja las graficas con Chart.js

const URL_REPORTE = '../PHP-Code/obtener_reporte_estadisticas.php';

// Colores de las series, siempre en el mismo orden
const COLOR_SERIE_1 = '#b3dc54'; // verde lima del sistema
const COLOR_SERIE_2 = '#38bdf8'; // azul cielo
const COLOR_SERIE_3 = '#a78bfa'; // violeta
const COLOR_SERIE_4 = '#94a3b8'; // gris azulado
const COLOR_TEXTO = '#9fb0c3';
const COLOR_REJILLA = '#243044';
const COLOR_SUPERFICIE = '#131b28';

const graficas = {};

// ---------- Formatos ----------
function formatoMoneda(valor)
{
    return '$' + Number(valor || 0).toLocaleString('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatoNumero(valor)
{
    return Number(valor || 0).toLocaleString('es-MX');
}

function formatoFecha(texto)
{
    if (!texto)
    {
        return '';
    }
    const partes = texto.split('-');
    return partes[2] + '/' + partes[1] + '/' + partes[0];
}

// ---------- Utilidades del DOM ----------
function ponerTexto(id, texto)
{
    const elemento = document.getElementById(id);
    if (elemento)
    {
        elemento.textContent = texto;
    }
}

// Llena el tbody de la tabla con el ID indicado
function llenarTabla(idTabla, filas, columnas, mensajeVacio)
{
    const tabla = document.getElementById(idTabla);
    if (!tabla)
    {
        return;
    }
    const cuerpo = tabla.querySelector('tbody');
    cuerpo.innerHTML = '';

    if (filas.length === 0)
    {
        const filaVacia = document.createElement('tr');
        const celda = document.createElement('td');
        celda.colSpan = columnas.length;
        celda.textContent = mensajeVacio;
        filaVacia.appendChild(celda);
        cuerpo.appendChild(filaVacia);
        return;
    }

    filas.forEach(function (fila)
    {
        const tr = document.createElement('tr');
        columnas.forEach(function (columna)
        {
            const td = document.createElement('td');
            const valor = fila[columna.campo];
            td.textContent = columna.formato ? columna.formato(valor) : valor;
            tr.appendChild(td);
        });
        cuerpo.appendChild(tr);
    });
}

// ---------- Periodo ----------
function fechasIniciales()
{
    const parametros = new URLSearchParams(window.location.search);
    const anio = new Date().getFullYear();
    return {
        desde: parametros.get('desde') || anio + '-01-01',
        hasta: parametros.get('hasta') || anio + '-12-31'
    };
}

// ---------- Graficas ----------
function crearOpciones(config)
{
    const horizontal = config.horizontal || false;
    const moneda = config.moneda || false;
    const apilado = config.apilado || false;
    const leyenda = config.leyenda !== false;

    const ejeValor = {
        beginAtZero: true,
        stacked: apilado,
        grid: { color: COLOR_REJILLA },
        ticks: {
            color: COLOR_TEXTO,
            callback: function (valor)
            {
                return moneda ? formatoMoneda(valor) : formatoNumero(valor);
            }
        }
    };
    const ejeCategoria = {
        stacked: apilado,
        grid: { display: false },
        ticks: { color: COLOR_TEXTO }
    };

    return {
        indexAxis: horizontal ? 'y' : 'x',
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
            legend: {
                display: leyenda,
                position: 'bottom',
                labels: { color: COLOR_TEXTO, boxWidth: 12 }
            },
            tooltip: {
                callbacks: {
                    label: function (contexto)
                    {
                        const valor = horizontal ? contexto.parsed.x : contexto.parsed.y;
                        return contexto.dataset.label + ': ' +
                            (moneda ? formatoMoneda(valor) : formatoNumero(valor));
                    }
                }
            }
        },
        scales: horizontal ? { x: ejeValor, y: ejeCategoria } : { x: ejeCategoria, y: ejeValor }
    };
}

function crearSerie(etiqueta, datos, color, apilado)
{
    return {
        label: etiqueta,
        data: datos,
        backgroundColor: color,
        borderRadius: apilado ? 0 : 4,
        borderWidth: apilado ? 2 : 0,
        borderColor: COLOR_SUPERFICIE
    };
}

function crearGrafica(idCanvas, etiquetas, series, opciones)
{
    const lienzo = document.getElementById(idCanvas);
    if (!lienzo || typeof Chart === 'undefined')
    {
        return;
    }
    if (graficas[idCanvas])
    {
        graficas[idCanvas].destroy();
    }
    graficas[idCanvas] = new Chart(lienzo, {
        type: 'bar',
        data: { labels: etiquetas, datasets: series },
        options: opciones
    });
}

function pintarGraficas(datos)
{
    const kpis = datos.kpis;

    // Resumen general
    crearGrafica(
        'graficaResumen',
        ['Ventas registradas', 'Membresías activas', 'Comprobantes pendientes'],
        [crearSerie('Total', [kpis.ventas, kpis.membresias_activas, kpis.comprobantes_pendientes], COLOR_SERIE_1)],
        crearOpciones({ leyenda: false })
    );

    // Membresías
    crearGrafica(
        'graficaMembresias',
        datos.membresias.map(function (fila) { return fila.tipo; }),
        [
            crearSerie('Nuevas', datos.membresias.map(function (fila) { return fila.nuevas; }), COLOR_SERIE_1),
            crearSerie('Renovaciones', datos.membresias.map(function (fila) { return fila.renovaciones; }), COLOR_SERIE_2),
            crearSerie('Activas', datos.membresias.map(function (fila) { return fila.activas; }), COLOR_SERIE_3),
            crearSerie('Vencidas', datos.membresias.map(function (fila) { return fila.vencidas; }), COLOR_SERIE_4)
        ],
        crearOpciones({})
    );

    // Ingresos por fecha, membresías y productos apilados
    crearGrafica(
        'graficaIngresos',
        datos.ingresos.map(function (fila) { return formatoFecha(fila.fecha); }),
        [
            crearSerie('Membresías', datos.ingresos.map(function (fila) { return fila.membresias; }), COLOR_SERIE_1, true),
            crearSerie('Productos', datos.ingresos.map(function (fila) { return fila.productos; }), COLOR_SERIE_2, true)
        ],
        crearOpciones({ moneda: true, apilado: true })
    );

    // Ventas y productos: los 10 con mayor importe
    const topProductos = datos.ventas_productos.slice(0, 10);
    crearGrafica(
        'graficaVentas',
        topProductos.map(function (fila) { return fila.producto; }),
        [crearSerie('Importe', topProductos.map(function (fila) { return fila.importe; }), COLOR_SERIE_1)],
        crearOpciones({ horizontal: true, moneda: true, leyenda: false })
    );

    // Rutinas: las 10 con más asignaciones
    const topRutinas = datos.rutinas.slice(0, 10);
    crearGrafica(
        'graficaRutinas',
        topRutinas.map(function (fila) { return fila.rutina; }),
        [
            crearSerie('Asignaciones', topRutinas.map(function (fila) { return fila.asignaciones; }), COLOR_SERIE_1),
            crearSerie('Clientes', topRutinas.map(function (fila) { return fila.clientes; }), COLOR_SERIE_2)
        ],
        crearOpciones({ horizontal: true })
    );

    // Caja por fecha
    crearGrafica(
        'graficaCaja',
        datos.caja.map(function (fila) { return formatoFecha(fila.fecha); }),
        [
            crearSerie('Efectivo', datos.caja.map(function (fila) { return fila.efectivo; }), COLOR_SERIE_1),
            crearSerie('Transferencias', datos.caja.map(function (fila) { return fila.transferencias; }), COLOR_SERIE_2),
            crearSerie('Tarjeta', datos.caja.map(function (fila) { return fila.tarjeta; }), COLOR_SERIE_3)
        ],
        crearOpciones({ moneda: true })
    );
}

// ---------- Pintar el reporte ----------
function pintarReporte(datos)
{
    const kpis = datos.kpis;

    // Periodo en pantalla y en los filtros
    ponerTexto('reportePeriodo', formatoFecha(datos.periodo.desde) + ' al ' + formatoFecha(datos.periodo.hasta));
    document.getElementById('filtroDesde').value = datos.periodo.desde;
    document.getElementById('filtroHasta').value = datos.periodo.hasta;

    // Resumen general
    ponerTexto('reporteIngresos', formatoMoneda(kpis.ingresos));
    ponerTexto('reporteVentas', formatoNumero(kpis.ventas));
    ponerTexto('reporteMembresias', formatoNumero(kpis.membresias_activas));
    ponerTexto('reporteComprobantes', formatoNumero(kpis.comprobantes_pendientes));

    // Tabla de resumen
    const resumen = [
        { indicador: 'Ingresos del periodo', valor: formatoMoneda(kpis.ingresos) },
        { indicador: 'Ingresos por membresías', valor: formatoMoneda(kpis.ingresos_membresias) },
        { indicador: 'Ingresos por productos', valor: formatoMoneda(kpis.ingresos_productos) },
        { indicador: 'Ventas registradas', valor: formatoNumero(kpis.ventas) },
        { indicador: 'Unidades de productos vendidas', valor: formatoNumero(kpis.unidades_vendidas) },
        { indicador: 'Membresías activas', valor: formatoNumero(kpis.membresias_activas) },
        { indicador: 'Comprobantes pendientes', valor: formatoNumero(kpis.comprobantes_pendientes) },
        { indicador: 'Total de cortes de caja', valor: formatoMoneda(kpis.total_caja) }
    ];
    llenarTabla('tablaResumen', resumen, [
        { campo: 'indicador' },
        { campo: 'valor' }
    ], 'Sin datos para mostrar.');

    llenarTabla('tablaMembresias', datos.membresias, [
        { campo: 'tipo' },
        { campo: 'nuevas', formato: formatoNumero },
        { campo: 'renovaciones', formato: formatoNumero },
        { campo: 'activas', formato: formatoNumero },
        { campo: 'vencidas', formato: formatoNumero }
    ], 'Sin datos para mostrar.');

    llenarTabla('tablaIngresos', datos.ingresos, [
        { campo: 'fecha', formato: formatoFecha },
        { campo: 'membresias', formato: formatoMoneda },
        { campo: 'productos', formato: formatoMoneda },
        { campo: 'total', formato: formatoMoneda }
    ], 'Sin datos para mostrar.');

    llenarTabla('tablaVentas', datos.ventas_productos, [
        { campo: 'producto' },
        { campo: 'categoria' },
        { campo: 'unidades', formato: formatoNumero },
        { campo: 'importe', formato: formatoMoneda }
    ], 'Sin datos para mostrar.');

    llenarTabla('tablaRutinas', datos.rutinas, [
        { campo: 'rutina' },
        { campo: 'asignaciones', formato: formatoNumero },
        { campo: 'clientes', formato: formatoNumero }
    ], 'Sin datos para mostrar.');

    llenarTabla('tablaCaja', datos.caja, [
        { campo: 'fecha', formato: formatoFecha },
        { campo: 'fondo_inicial', formato: formatoMoneda },
        { campo: 'efectivo', formato: formatoMoneda },
        { campo: 'transferencias', formato: formatoMoneda },
        { campo: 'tarjeta', formato: formatoMoneda },
        { campo: 'total_dia', formato: formatoMoneda }
    ], 'Sin datos para mostrar.');

    pintarGraficas(datos);
}

function mostrarError(mensaje)
{
    const aviso = document.getElementById('reporteMensaje');
    if (aviso)
    {
        aviso.textContent = mensaje;
        aviso.hidden = false;
    }
}

// ---------- Carga ----------
async function cargarReporte()
{
    const desde = document.getElementById('filtroDesde').value;
    const hasta = document.getElementById('filtroHasta').value;
    const url = URL_REPORTE + '?desde=' + encodeURIComponent(desde) + '&hasta=' + encodeURIComponent(hasta);
    const aviso = document.getElementById('reporteMensaje');
    if (aviso)
    {
        aviso.hidden = true;
    }

    try
    {
        const respuesta = await fetch(url);
        const datos = await respuesta.json();
        if (!respuesta.ok || !datos.ok)
        {
            throw new Error(datos.mensaje || 'Error al consultar el reporte.');
        }
        pintarReporte(datos);
    }
    catch (error)
    {
        console.error(error);
        mostrarError('No se pudo cargar el reporte de estadísticas.');
    }
}

document.addEventListener('DOMContentLoaded', function ()
{
    const inicial = fechasIniciales();
    document.getElementById('filtroDesde').value = inicial.desde;
    document.getElementById('filtroHasta').value = inicial.hasta;

    document.getElementById('formFiltro').addEventListener('submit', function (evento)
    {
        evento.preventDefault();
        cargarReporte();
    });

    cargarReporte();
});
