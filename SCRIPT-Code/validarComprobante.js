import {listaPagos,autorizacion,verComprobante,rechazarComprobante,aceptarComprobante} from "./api.js";

const usuario= await autorizacion();
if(!usuario || usuario.status!=="success")
{
    window.location.replace("../HTML-Code/loginView.html");
}

const contenedorBusqueda=document.getElementById("search-client");
const filtroEstado=document.getElementById("filter-status");
const filtroFecha=document.getElementById("filter-date");
const contenedorPagosPendientes=document.getElementById("pagos_pendiente");
const contenedorTabla=document.getElementById("tabla_pagos");

let listaCompleta=[];

function pintarTabla(datos)
{
    contenedorTabla.innerHTML=``;

    if(datos.length==0)
    {
        contenedorTabla.innerHTML=`<tr><td colspan="6">No hay comprobantes para mostrar</td></tr>`;
        return;
    }

    let tablahtml=``;

    datos.forEach(venta =>
    {
        let concepto="Pago de ";
        if(venta["id_membresia"])
        {
            concepto+="| membresía ";
        }
        if(venta["id_producto"])
        {
            concepto+="| producto.";
        }

        let fecha="";
        if(venta["fecha_subida"])
        {
            fecha=venta["fecha_subida"].split(" ")[0];
        }
        else if(venta["fecha_pago"])
        {
            fecha=venta["fecha_pago"].split(" ")[0];
        }

        let tipoArchivo="IMG";
        if(venta["ruta_archivo"] && venta["ruta_archivo"].toLowerCase().includes(".pdf"))
        {
            tipoArchivo="PDF";
        }

        let botonComprobante=`<button type="button" class="proof-button" data-id="${venta['id_comprobante']}"><span>${tipoArchivo}</span>Ver archivo</button>`;
        let estado=``;
        let acciones=``;

        if(venta["estado_comprobante"]=="aprobado")
        {
            estado=`<span class="status-badge accepted">Aceptado</span>`;
            acciones=`<span class="completed-label">Validado</span>`;
        }
        else if(venta["estado_comprobante"]=="rechazado")
        {
            estado=`<span class="status-badge rejected">Negado</span>`;
            acciones=`<span class="status-badge rejected">Cancelado</span>`;
        }
        else
        {
            estado=`<span class="status-badge pending">Pendiente</span>`;
            acciones=`
                <div class="action-buttons">
                    <button type="button" class="approve-button" data-id="${venta['id_comprobante']}">Aceptar</button>
                    <button type="button" class="reject-button" data-id="${venta['id_comprobante']}">Negar</button>
                </div>`;
        }

        tablahtml+=`
        <tr>
            <td>${venta["nombre_completo"]}<span class="cell-date">${fecha}</span></td>
            <td><strong>${concepto}</strong></td>
            <td><strong>$${venta["monto"]}</strong></td>
            <td>${botonComprobante}</td>
            <td>${estado}</td>
            <td>${acciones}</td>
        </tr>`;
    });

    contenedorTabla.innerHTML=tablahtml;
}

function filtrarTabla()
{
    const texto=contenedorBusqueda.value.trim().toLowerCase();
    const estadoSeleccionado=filtroEstado.value;
    const fechaSeleccionada=filtroFecha.value;

    let resultados=[];

    listaCompleta.forEach(venta =>
    {
        let coincideTexto=true;
        let coincideEstado=true;
        let coincideFecha=true;

        if(texto!=="")
        {
            let nombre="";
            let folio="";
            if(venta["nombre_completo"])
            {
                nombre=venta["nombre_completo"].toLowerCase();
            }
            if(venta["id_venta"])
            {
                folio=venta["id_venta"].toLowerCase();
            }

            if(nombre.includes(texto) || folio.includes(texto))
            {
                coincideTexto=true;
            }
            else
            {
                coincideTexto=false;
            }
        }

        if(estadoSeleccionado!=="todos")
        {
            if(venta["estado_comprobante"]!==estadoSeleccionado)
            {
                coincideEstado=false;
            }
        }

        if(fechaSeleccionada!=="")
        {
            let fechaVenta="";
            if(venta["fecha_subida"])
            {
                fechaVenta=venta["fecha_subida"].split(" ")[0];
            }
            else if(venta["fecha_pago"])
            {
                fechaVenta=venta["fecha_pago"].split(" ")[0];
            }

            if(fechaVenta!==fechaSeleccionada)
            {
                coincideFecha=false;
            }
        }

        if(coincideTexto && coincideEstado && coincideFecha)
        {
            resultados.push(venta);
        }
    });

    pintarTabla(resultados);
}

async function cargarTabla()
{
    const listaVentas= await listaPagos();
    if(!listaVentas)
    {
        return;
    }

    if(listaVentas.status=="success" && listaVentas.data)
    {
        listaCompleta=listaVentas.data;

        let pendientes=0;
        listaCompleta.forEach(venta =>
        {
            if(venta["estado_comprobante"]!="aprobado" && venta["estado_comprobante"]!="rechazado")
            {
                pendientes++;
            }
        });
        contenedorPagosPendientes.innerHTML=`${pendientes} pendientes`;

        filtrarTabla();
    }
    else if(listaVentas.status=="success")
    {
        listaCompleta=[];
        contenedorPagosPendientes.innerHTML=`0 pendientes`;
        contenedorTabla.innerHTML=`<tr><td colspan="6">${listaVentas.mensaje}</td></tr>`;
    }
    else
    {
        contenedorPagosPendientes.innerHTML=`0 pendientes`;
        contenedorTabla.innerHTML=`<tr><td colspan="6">Ha ocurrido un error, vuelva a intentarlo</td></tr>`;
    }
}

contenedorBusqueda.addEventListener("input", () =>
{
    filtrarTabla();
});

filtroEstado.addEventListener("change", () =>
{
    filtrarTabla();
});

filtroFecha.addEventListener("change", () =>
{
    filtrarTabla();
});

contenedorTabla.addEventListener("click", async (e)=>
{
    const botonVer=e.target.closest('.proof-button');
    if(botonVer)
    {
        const idComp=botonVer.dataset.id;
        let urlArchivo= await verComprobante(idComp);
        if(urlArchivo && urlArchivo.data)
        {
            const datos=urlArchivo.data;
            const ruta=`../${datos["ruta_archivo"]}`;
            window.open(ruta, '_blank', 'noopener,noreferrer');
        }
        return;
    }

    const botonAceptar=e.target.closest('.approve-button');
    if(botonAceptar)
    {
        const idComp=botonAceptar.dataset.id;
        if(!confirm("¿Seguro que deseas aceptar este comprobante?"))
        {
            return;
        }

        botonAceptar.disabled=true;
        try
        {
            const respuesta= await aceptarComprobante(idComp);
            if(respuesta)
            {
                alert(respuesta.mensaje);
                if(respuesta.status=="success")
                {
                    await cargarTabla();
                    return;
                }
            }
        }
        catch(error)
        {
            alert(error.message);
        }
        botonAceptar.disabled=false;
        return;
    }

    const botonRechazar=e.target.closest('.reject-button');
    if(botonRechazar)
    {
        const idComp=botonRechazar.dataset.id;
        if(!confirm("¿Seguro que deseas negar este comprobante? Se cancelara el pago y la venta."))
        {
            return;
        }

        botonRechazar.disabled=true;
        try
        {
            const respuesta= await rechazarComprobante(idComp);
            if(respuesta)
            {
                alert(respuesta.mensaje);
                if(respuesta.status=="success")
                {
                    await cargarTabla();
                    return;
                }
            }
        }
        catch(error)
        {
            alert(error.message);
        }
        botonRechazar.disabled=false;
    }
});

if(usuario && usuario.status==="success")
{
    await cargarTabla();
}
