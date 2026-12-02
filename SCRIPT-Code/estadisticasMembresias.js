import {autorizacion,obtenerEstadisticasMembresias} from "./api.js";

const usuario= await autorizacion();
if(!usuario || usuario.status!=="success")
{
    window.top.location.replace("../HTML-Code/loginView.html");
}

/* contenedores para la grafica de dona */
const contenedorGraficaDona=document.getElementById("grafica-dona");
const contenedorPorcentajesDona=document.getElementById("porcentajes_dona");
const contenedorTotalClientes=document.getElementById("total-clientes");
const contenedorClavesDona=document.getElementById("dona_claves");

/* contenedores para la tabla de membresias */
const contenedorTabla=document.getElementById("cuerpo-leyenda");

/* contenedores para la grafica de barras */
const contenedorBarras=document.getElementById("grafica-barras-mes");

/* contenedores para la tabla meses */
const contenedorTablaRenovacion=document.getElementById("tabla_renovaciones");

const coloresDona=["#b2dc52", "#4d9fff", "#f59e0b", "#a855f7", "#34d399", "#f43f5e"];

function obtenerFechasFiltro()
{
    let fechaInicio="";
    let fechaFin="";

    if(window.parent && window.parent!==window)
    {
        const inputInicio=window.parent.document.getElementById("date-from");
        const inputFin=window.parent.document.getElementById("date-to");

        if(inputInicio && inputInicio.value)
        {
            fechaInicio=inputInicio.value;
        }
        if(inputFin && inputFin.value)
        {
            fechaFin=inputFin.value;
        }
    }

    return {
        fechaInicio: fechaInicio,
        fechaFin: fechaFin
    };
}

function pintarDonaYTabla(porTipo, total)
{
    contenedorTotalClientes.innerHTML=total;

    if(!porTipo || porTipo.length==0)
    {
        contenedorGraficaDona.innerHTML=`<circle cx="120" cy="120" r="76" fill="none" stroke="#232c40" stroke-width="28"></circle>`;
        contenedorPorcentajesDona.innerHTML=``;
        contenedorClavesDona.innerHTML=``;
        contenedorTabla.innerHTML=`<tr><td colspan="3">No hay membresias registradas</td></tr>`;
        return;
    }

    let mayorCantidad=0;
    porTipo.forEach(item =>
    {
        if(item["cantidad"] > mayorCantidad)
        {
            mayorCantidad=item["cantidad"];
        }
    });

    const circunferencia=2 * Math.PI * 76;
    let acumulado=0;
    let circulosHtml=``;
    let porcentajesHtml=``;
    let clavesHtml=``;
    let tablaHtml=``;

    porTipo.forEach((item, indice) =>
    {
        const color=coloresDona[indice % coloresDona.length];
        const nombre=item["nombre_tipo"];
        const cantidad=item["cantidad"];
        const porcentaje=item["porcentaje"];

        clavesHtml+=`<span class="clave_pill" style="color: ${color}; border-color: ${color};">${nombre}</span>`;

        let claseFila=``;
        let badgeMayor=``;
        if(cantidad==mayorCantidad && mayorCantidad > 0)
        {
            claseFila=` class="fila_mayor"`;
            badgeMayor=` <span class="badge_mayor">Mayor</span>`;
        }

        tablaHtml+=`
        <tr${claseFila}>
            <td style="color: ${color}; font-weight: 700;">
                <span class="punto_color" style="background-color: ${color};"></span>
                ${nombre}${badgeMayor}
            </td>
            <td>${cantidad}</td>
            <td>${porcentaje}%</td>
        </tr>`;

        if(total > 0 && cantidad > 0)
        {
            const largo=(cantidad / total) * circunferencia;
            circulosHtml+=`<circle cx="120" cy="120" r="76" fill="none" stroke="${color}" stroke-width="28" stroke-dasharray="${largo.toFixed(2)} ${circunferencia.toFixed(2)}" stroke-dashoffset="${(-acumulado).toFixed(2)}"></circle>`;

            // Se ubica la etiqueta al centro del arco partiendo desde arriba (-90 grados) por la rotacion del SVG
            const fraccionInicio=acumulado / circunferencia;
            const fraccionMitad=fraccionInicio + ((cantidad / total) / 2);
            const angulo=(-Math.PI / 2) + (fraccionMitad * 2 * Math.PI);
            const posX=120 + (76 * Math.cos(angulo));
            const posY=120 + (76 * Math.sin(angulo));

            porcentajesHtml+=`<span class="dona_etiqueta" style="left: ${posX.toFixed(1)}px; top: ${posY.toFixed(1)}px; transform: translate(-50%, -50%);">${porcentaje}%</span>`;

            acumulado=acumulado + largo;
        }
    });

    if(total==0)
    {
        circulosHtml=`<circle cx="120" cy="120" r="76" fill="none" stroke="#232c40" stroke-width="28"></circle>`;
    }

    contenedorGraficaDona.innerHTML=circulosHtml;
    contenedorPorcentajesDona.innerHTML=porcentajesHtml;
    contenedorClavesDona.innerHTML=clavesHtml;
    contenedorTabla.innerHTML=tablaHtml;
}

function pintarBarrasYTabla(porMes)
{
    if(!porMes || porMes.length==0)
    {
        contenedorBarras.setAttribute("viewBox", "0 0 760 260");
        contenedorBarras.innerHTML=`<text x="380" y="130" class="barra_eje_x">No hay datos en este rango de fechas</text>`;
        contenedorTablaRenovacion.innerHTML=`<tr><td colspan="3">No hay datos en este rango de fechas</td></tr>`;
        return;
    }

    let maxValor=0;
    let maxTotalMes=0;

    porMes.forEach(mes =>
    {
        if(mes["nuevos"] > maxValor)
        {
            maxValor=mes["nuevos"];
        }
        if(mes["renovaciones"] > maxValor)
        {
            maxValor=mes["renovaciones"];
        }

        const sumaMes=mes["nuevos"] + mes["renovaciones"];
        if(sumaMes > maxTotalMes)
        {
            maxTotalMes=sumaMes;
        }
    });

    let paso=Math.ceil(maxValor / 4);
    if(paso < 1)
    {
        paso=1;
    }
    const techo=paso * 4;

    let anchoSvg=760;
    const anchoNecesario=90 + (porMes.length * 112);
    if(anchoNecesario > anchoSvg)
    {
        anchoSvg=anchoNecesario;
    }
    contenedorBarras.setAttribute("viewBox", `0 0 ${anchoSvg} 260`);

    const finLinea=anchoSvg - 20;
    let svgHtml=`
        <line x1="48" y1="30" x2="${finLinea}" y2="30" class="barra_grid_line"></line>
        <text x="40" y="34" class="barra_eje_y">${techo}</text>

        <line x1="48" y1="75" x2="${finLinea}" y2="75" class="barra_grid_line"></line>
        <text x="40" y="79" class="barra_eje_y">${paso * 3}</text>

        <line x1="48" y1="120" x2="${finLinea}" y2="120" class="barra_grid_line"></line>
        <text x="40" y="124" class="barra_eje_y">${paso * 2}</text>

        <line x1="48" y1="165" x2="${finLinea}" y2="165" class="barra_grid_line"></line>
        <text x="40" y="169" class="barra_eje_y">${paso}</text>

        <line x1="48" y1="210" x2="${finLinea}" y2="210" class="barra_eje_base"></line>
        <text x="40" y="214" class="barra_eje_y">0</text>`;

    let tablaMesesHtml=``;

    porMes.forEach((mes, indice) =>
    {
        const xBase=82 + (indice * 112);
        const xNuevos=xBase;
        const xRenov=xBase + 26;
        const xCentro=xBase + 24;

        const altoNuevos=(mes["nuevos"] / techo) * 180;
        const yNuevos=210 - altoNuevos;

        const altoRenov=(mes["renovaciones"] / techo) * 180;
        const yRenov=210 - altoRenov;

        svgHtml+=`
        <g class="grupo_mes">
            <rect x="${xNuevos}" y="${yNuevos.toFixed(1)}" width="22" height="${altoNuevos.toFixed(1)}" rx="3" class="barra_nuevos"></rect>
            <text x="${xNuevos + 11}" y="${(yNuevos - 6).toFixed(1)}" class="barra_valor_texto">${mes["nuevos"]}</text>

            <rect x="${xRenov}" y="${yRenov.toFixed(1)}" width="22" height="${altoRenov.toFixed(1)}" rx="3" class="barra_renovaciones"></rect>
            <text x="${xRenov + 11}" y="${(yRenov - 6).toFixed(1)}" class="barra_valor_texto">${mes["renovaciones"]}</text>

            <text x="${xCentro}" y="234" class="barra_eje_x">${mes["mes_corto"]}</text>
        </g>`;

        let claseFila=``;
        let claseNombre=``;
        let badgeMayor=``;
        const sumaMes=mes["nuevos"] + mes["renovaciones"];

        if(sumaMes==maxTotalMes && maxTotalMes > 0)
        {
            claseFila=` class="fila_mayor"`;
            claseNombre=` class="nombre_guerrero"`;
            badgeMayor=` <span class="badge_mayor">Mayor</span>`;
        }

        tablaMesesHtml+=`
        <tr${claseFila}>
            <td${claseNombre}>${mes["mes"]}${badgeMayor}</td>
            <td class="col_nuevos">${mes["nuevos"]}</td>
            <td class="col_renovaciones">${mes["renovaciones"]}</td>
        </tr>`;
    });

    contenedorBarras.innerHTML=svgHtml;
    contenedorTablaRenovacion.innerHTML=tablaMesesHtml;
}

async function cargarEstadisticas()
{
    const fechas=obtenerFechasFiltro();

    if((fechas.fechaInicio!=="" && fechas.fechaFin==="") || (fechas.fechaInicio==="" && fechas.fechaFin!==""))
    {
        alert("Selecciona ambas fechas (Desde y Hasta) para filtrar");
        return;
    }

    if(fechas.fechaInicio!=="" && fechas.fechaFin!=="" && fechas.fechaInicio > fechas.fechaFin)
    {
        alert("La fecha inicial no puede ser mayor que la fecha final");
        return;
    }

    contenedorGraficaDona.innerHTML=`<circle cx="120" cy="120" r="76" fill="none" stroke="#232c40" stroke-width="28"></circle>`;
    contenedorPorcentajesDona.innerHTML=``;
    contenedorTotalClientes.innerHTML=`0`;
    contenedorClavesDona.innerHTML=`<span class="clave_pill">Cargando datos :D</span>`;
    contenedorTabla.innerHTML=`<tr><td colspan="3">Cargando datos :D</td></tr>`;
    contenedorBarras.setAttribute("viewBox", "0 0 760 260");
    contenedorBarras.innerHTML=`<text x="380" y="130" class="barra_eje_x">Cargando datos :D</text>`;
    contenedorTablaRenovacion.innerHTML=`<tr><td colspan="3">Cargando datos :D</td></tr>`;

    try
    {
        const resultado= await obtenerEstadisticasMembresias(fechas.fechaInicio, fechas.fechaFin);
        if(!resultado)
        {
            return;
        }

        if(resultado.status=="success" && resultado.data)
        {
            pintarDonaYTabla(resultado.data["por_tipo"], resultado.data["total"]);
            pintarBarrasYTabla(resultado.data["por_mes"]);
        }
        else
        {
            alert(resultado.mensaje);
            contenedorTabla.innerHTML=`<tr><td colspan="3">${resultado.mensaje}</td></tr>`;
            contenedorTablaRenovacion.innerHTML=`<tr><td colspan="3">${resultado.mensaje}</td></tr>`;
        }
    }
    catch(error)
    {
        alert(error.message);
        contenedorTabla.innerHTML=`<tr><td colspan="3">Error al cargar los datos</td></tr>`;
        contenedorTablaRenovacion.innerHTML=`<tr><td colspan="3">Error al cargar los datos</td></tr>`;
    }
}

if(usuario && usuario.status==="success")
{
    if(window.parent && window.parent!==window)
    {
        const botonAplicar=window.parent.document.querySelector(".filter-button");
        if(botonAplicar)
        {
            const alAplicarFiltro=() =>
            {
                cargarEstadisticas();
            };

            botonAplicar.addEventListener("click", alAplicarFiltro);
            window.addEventListener("pagehide", () =>
            {
                botonAplicar.removeEventListener("click", alAplicarFiltro);
            });
        }
    }

    await cargarEstadisticas();
}
