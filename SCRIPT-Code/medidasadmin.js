// Buscar al cliente para seleccionar sus medidas
const txtBuscar=document.querySelector("#client-search");
const clienteSeleccionado=document.querySelector("#selected-client");
const campoFechaRegistro=document.querySelector("#registro-fecha");
const selectorEjercicioGrafica=document.querySelector("#exercise-chart-select");

if(campoFechaRegistro){
    const hoy=new Date();
    campoFechaRegistro.max=[
        hoy.getFullYear(),
        String(hoy.getMonth()+1).padStart(2,"0"),
        String(hoy.getDate()).padStart(2,"0")
    ].join("-");
}

let clienteActual=null;

let medidaEditando=null;

function actualizarOpcionesEjercicioGrafica(ejercicios) {
    if (!selectorEjercicioGrafica) {
        return;
    }

    const ejercicioActual = selectorEjercicioGrafica.value;
    selectorEjercicioGrafica.replaceChildren();

    const opcionTodas = document.createElement("option");
    opcionTodas.value = "todas";
    opcionTodas.textContent = "Todos los ejercicios";
    selectorEjercicioGrafica.appendChild(opcionTodas);

    ejercicios.forEach(ejercicio => {
        const opcion = document.createElement("option");
        opcion.value = ejercicio;
        opcion.textContent = ejercicio;
        selectorEjercicioGrafica.appendChild(opcion);
    });

    selectorEjercicioGrafica.disabled = ejercicios.length === 0;
    selectorEjercicioGrafica.value = ejercicios.includes(ejercicioActual)
        ? ejercicioActual
        : "todas";
}

function aplicarFiltroEjercicioGrafica() {
    const tarjetaPeso = document.querySelector(".weight-progress-card");
    if (!tarjetaPeso || !selectorEjercicioGrafica) {
        return;
    }

    const ejercicioSeleccionado = selectorEjercicioGrafica.value;
    const barras = [...tarjetaPeso.querySelectorAll(".plano .barra")];
    const barrasVisibles = barras.filter(barra =>
        ejercicioSeleccionado === "todas" ||
        barra.dataset.ejercicio === ejercicioSeleccionado
    );
    const pesoMaximo = barrasVisibles.reduce((maximo, barra) =>
        Math.max(maximo, Number.parseFloat(barra.dataset.peso) || 0), 0
    );
    const techoEscala = pesoMaximo > 80
        ? Math.ceil(pesoMaximo / 20) * 20
        : 80;
    const etiquetasEscala = tarjetaPeso.querySelectorAll(".plano .escala span");

    if (etiquetasEscala.length === 5) {
        const paso = techoEscala / 4;
        etiquetasEscala.forEach((etiqueta, indice) => {
            etiqueta.textContent = String(Math.round(techoEscala - paso * indice));
        });
    }

    barras.forEach(barra => {
        const visible = ejercicioSeleccionado === "todas" ||
            barra.dataset.ejercicio === ejercicioSeleccionado;
        const peso = Number.parseFloat(barra.dataset.peso) || 0;
        const altura = Math.min(100, Math.max(2, (peso / techoEscala) * 100));
        barra.style.display = visible ? "" : "none";
        barra.style.setProperty("--h", altura.toFixed(1) + "%");
    });

    tarjetaPeso.querySelectorAll(".leyenda-barras li").forEach(item => {
        item.style.display = ejercicioSeleccionado === "todas" ||
            item.dataset.ejercicio === ejercicioSeleccionado
            ? ""
            : "none";
    });

    tarjetaPeso.querySelectorAll(".plano .mes").forEach(mes => {
        const barrasDelDia = [...mes.querySelectorAll(".barra")];
        const visiblesDelDia = barrasDelDia.filter(barra =>
            ejercicioSeleccionado === "todas" ||
            barra.dataset.ejercicio === ejercicioSeleccionado
        ).length;
        mes.style.setProperty("--n", String(Math.max(1, visiblesDelDia)));
    });
}

if (selectorEjercicioGrafica) {
    selectorEjercicioGrafica.addEventListener("change", aplicarFiltroEjercicioGrafica);
}

// Buscar mientras escribe
txtBuscar.addEventListener("input", function(){
    let texto=txtBuscar.value.trim();
    clienteActual=null;
    limpiarHistorial();
    if(texto.length<2){
        clienteSeleccionado.hidden=true;
        clienteSeleccionado.innerHTML="";
        return;
    }

    fetch("../PHP-Code/buscar_clientemedidas.php?buscar=" + encodeURIComponent(texto))
    .then(respuesta=>respuesta.json())
    .then(clientes=>{
        if(clientes.length==0){
            clienteSeleccionado.hidden=false;
            clienteSeleccionado.innerHTML="No se encontraron clientes.";
            return;
        }
        mostrarClientes(clientes);
    }).catch(error=>{
        console.error(error);
    });
});


// Mostrar resultados
function mostrarClientes(clientes){
    clienteSeleccionado.hidden=false;
    let contenido=`<strong>Clientes encontrados:</strong><br><br>`;
    clientes.forEach(cliente=>{
        contenido+=`<p 
                        class="cliente-opcion"
                        data-id="${cliente.id_usuario}"
                        data-nombre="${cliente.nombre} ${cliente.apellido_1} ${cliente.apellido_2}">
                        ${cliente.nombre}
                        ${cliente.apellido_1}
                        ${cliente.apellido_2}
                        <br>
                        ID: ${cliente.id_usuario}
                    </p>`;
    });
    clienteSeleccionado.innerHTML=contenido;

    document.querySelectorAll(".cliente-opcion")
    .forEach(opcion=>{
        opcion.addEventListener("click",()=>{
            clienteActual={
                id_usuario: opcion.dataset.id,
                nombre: opcion.dataset.nombre
            };

            txtBuscar.value=clienteActual.nombre;

            clienteSeleccionado.innerHTML=`<strong>Cliente seleccionado</strong>
                                           <br><br>
                                           ${clienteActual.nombre}
                                           <br>
                                           ID: ${clienteActual.id_usuario}`;
            
            cargarHistorial(clienteActual.id_usuario);
        });
    });
}





// Guardar medidas del cliente seleccionado
const formularioMedidas=document.querySelector("#form-medidas");

formularioMedidas.addEventListener("submit", function(e){
    e.preventDefault();
    if(clienteActual==null){
        alert("Debe seleccionar un cliente antes de guardar las medidas.");
        return;
    }

    /* Obtengo los datos del html, la informacion que introduce el usuario y se los paso a guardar_medidascliente.php
       para que se guarden en la base de datos*/
    let datosMedidas=new FormData();
    datosMedidas.append("id_usuario", clienteActual.id_usuario);
    if(medidaEditando==null){
        document.querySelector("#registro-fecha").value=new Date().toISOString().split("T")[0];
    }
    datosMedidas.append("fecha_registro", document.querySelector("#registro-fecha").value);
    datosMedidas.append("peso", document.querySelector("#peso").value);
    datosMedidas.append("porcentaje_grasa", document.querySelector("#porcentaje-grasa").value);
    datosMedidas.append("porcentaje_musculo", document.querySelector("#porcentaje-musculo").value);
    datosMedidas.append("cintura", document.querySelector("#cintura").value);
    datosMedidas.append("cadera", document.querySelector("#cadera").value);
    datosMedidas.append("pecho", document.querySelector("#pecho").value);
    datosMedidas.append("brazo", document.querySelector("#brazo").value);
    datosMedidas.append("espalda", document.querySelector("#espalda").value);
    datosMedidas.append("abdomen", document.querySelector("#abdomen").value);
    datosMedidas.append("pierna", document.querySelector("#pierna").value);
    datosMedidas.append("gluteo", document.querySelector("#gluteo").value);
    datosMedidas.append("pantorrilla", document.querySelector("#pantorrilla").value);
    datosMedidas.append("imd", document.querySelector("#imd").value);
    datosMedidas.append("biceral", document.querySelector("#grasa-visceral").value);
    datosMedidas.append("edad", document.querySelector("#edad").value);

    let archivoPHP;

    if(medidaEditando==null){
        archivoPHP="guardar_medidascliente.php";
    }else{
        archivoPHP="editar_medidascliente.php";
        datosMedidas.append("id_medida", medidaEditando);
    }

    fetch("../PHP-Code/" + archivoPHP,{method:"POST", body:datosMedidas})
    .then(respuesta=>respuesta.json())
    .then(resultado=>{
        if(resultado.estado){
            alert(resultado.mensaje);
            formularioMedidas.reset();
            medidaEditando=null;
            document.querySelector(".primary-button").textContent="Guardar medición";
            cargarHistorial(clienteActual.id_usuario);
        }else{
            alert(resultado.mensaje);
        }

    }).catch(error=>{
        console.error(error);
        alert("Error al guardar las medidas del cliente.");
    });
});





// Cargar y mostrar las medidas guardadas del clinte que se selecciono
function cargarHistorial(id_usuario){
    document.dispatchEvent(new CustomEvent("medidas:cliente", {
        detail: { id_usuario: id_usuario }
    }));
    const tabla=document.querySelector(".measure-table tbody");
    tabla.innerHTML=`<tr>
                        <td colspan="9">
                            Cargando historial...
                        </td>
                    </tr>`;

    fetch("../PHP-Code/obtener_medidascliente.php?id_usuario=" + id_usuario)
    .then(respuesta=>respuesta.json())
    .then(medidas=>{

        tabla.innerHTML="";
        if(medidas.length==0){
            tabla.innerHTML=`<tr>
                                <td colspan="9">
                                    No hay mediciones registradas.
                                </td>
                            </tr>`;
            return;
        }

        medidas.forEach(medida=>{
            tabla.innerHTML+=`<tr data-id="${medida.id_medida}">
                                <td>${medida.fecha_registro}</td>
                                <td>${medida.peso}</td>
                                <td>${medida.porcentaje_grasa ?? "Sin medida"}</td>
                                <td>${medida.porcentaje_musculo ?? "Sin medida"}</td>
                                <td>${medida.cintura}</td>
                                <td>${medida.cadera}</td>
                                <td>${medida.pecho}</td>
                                <td>${medida.brazo}</td>
                                <td>${medida.espalda}</td>
                                <td>${medida.abdomen}</td>
                                <td>${medida.pierna}</td>
                                <td>${medida.gluteo}</td>
                                <td>${medida.pantorrilla}</td>
                                <td>${medida.imd}</td>
                                <td>${medida.biceral}</td>
                                <td>${medida.edad}</td>
                                <td>
                                    <button class="btn-editar">Editar</button>
                                    <button class="btn-eliminar">Eliminar</button>
                                </td>
                              </tr>`;
        });

    }).catch(error=>{
        console.error(error);
        tabla.innerHTML=`<tr>
                            <td colspan="9">
                                Error al cargar historial.
                            </td>
                        </tr>`;
    });
}

function limpiarHistorial(){
    const tabla=document.querySelector(".measure-table tbody");
    tabla.innerHTML="";
    document.dispatchEvent(new CustomEvent("medidas:cliente", {
        detail: { id_usuario: null }
    }));
}



// Parte encargada de editar medidas de un cliente
document.addEventListener("click", function(e){
    if(e.target.classList.contains("btn-editar")){
        const fila=e.target.closest("tr");
        medidaEditando=fila.dataset.id;

        document.querySelector("#registro-fecha").value=fila.children[0].textContent;
        document.querySelector("#peso").value=fila.children[1].textContent;
        document.querySelector("#porcentaje-grasa").value=fila.children[2].textContent === "Sin medida" ? "" : fila.children[2].textContent;
        document.querySelector("#porcentaje-musculo").value=fila.children[3].textContent === "Sin medida" ? "" : fila.children[3].textContent;
        document.querySelector("#cintura").value=fila.children[4].textContent;
        document.querySelector("#cadera").value=fila.children[5].textContent;
        document.querySelector("#pecho").value=fila.children[6].textContent;
        document.querySelector("#brazo").value=fila.children[7].textContent;
        document.querySelector("#espalda").value=fila.children[8].textContent;
        document.querySelector("#abdomen").value=fila.children[9].textContent;
        document.querySelector("#pierna").value=fila.children[10].textContent;
        document.querySelector("#gluteo").value=fila.children[11].textContent;
        document.querySelector("#pantorrilla").value=fila.children[12].textContent;
        document.querySelector("#imd").value=fila.children[13].textContent;
        document.querySelector("#grasa-visceral").value=fila.children[14].textContent;
        document.querySelector("#edad").value=fila.children[15].textContent;

        document.querySelector(".primary-button").textContent="Actualizar medición";

        window.scrollTo({
            top:0,
            behavior:"smooth"
        });
    }

     // ELIMINAR MEDIDA
    if(e.target.classList.contains("btn-eliminar")){
        const fila=e.target.closest("tr");
        const id_medida=fila.dataset.id;

        let confirmar=confirm(
            "¿Desea eliminar esta medición?"
        );

        if(confirmar){
            let datosEliminar=new FormData();

            datosEliminar.append("id_medida", id_medida);

            fetch("../PHP-Code/eliminar_medidascliente.php",{method:"POST", body:datosEliminar})
            .then(respuesta=>respuesta.json())
            .then(resultado=>{
                if(resultado.estado){
                    alert(resultado.mensaje);
                    // Actualiza la tabla después de eliminar
                    cargarHistorial(clienteActual.id_usuario);
                }else{
                    alert(resultado.mensaje);
                }
            }).catch(error=>{
                console.error(error);
                alert("Error al eliminar la medición");
            });
        }
    }
});




formularioMedidas.addEventListener("reset", function(){
    medidaEditando=null;
    document.querySelector(".primary-button").textContent="Guardar medición";
});

function mostrarEstadoProgresoEjercicios(areaBarras, mensaje)
{
    if (!areaBarras)
    {
        return;
    }
    const estado = document.createElement("p");
    estado.className = "chart-empty-state";
    estado.textContent = mensaje;
    areaBarras.replaceChildren(estado);
}

function obtenerColorEjercicio(indice)
{
    const tono = (80 + (indice * 137)) % 360;
    let saturacion = 78;
    let luminosidad = 62;

    if (indice % 2 !== 0)
    {
        luminosidad = 68;
    }
    if (indice % 3 === 0)
    {
        saturacion = 72;
    }

    return "hsl(" + tono + ", " + saturacion + "%, " + luminosidad + "%)";
}

async function cargarProgresoEjerciciosAdmin(idUsuario)
{
    const tarjetaPeso = document.querySelector(".weight-progress-card");
    if (!tarjetaPeso)
    {
        return;
    }

    const areaBarras = tarjetaPeso.querySelector(".plano .area");
    const escalaLabels = tarjetaPeso.querySelectorAll(".plano .escala span");
    const leyenda = tarjetaPeso.querySelector(".leyenda-barras");
    const tablaHeadRow = tarjetaPeso.querySelector(".ver-tabla thead tr");
    const cuerpoTabla = tarjetaPeso.querySelector(".ver-tabla tbody");

    if (!idUsuario)
    {
        actualizarOpcionesEjercicioGrafica([]);
        mostrarEstadoProgresoEjercicios(areaBarras, "Selecciona un cliente para ver su progreso de ejercicios.");
        if (leyenda)
        {
            leyenda.replaceChildren();
        }
        if (cuerpoTabla)
        {
            let cols = 2;
            if (tablaHeadRow)
            {
                cols = tablaHeadRow.children.length;
            }
            cuerpoTabla.innerHTML = '<tr><td colspan="' + cols + '">Selecciona un cliente para ver su progreso de ejercicios.</td></tr>';
        }
        return;
    }

    try
    {
        const resp = await fetch(
            "../PHP-Code/peso_ejercicios_cliente.php?id_usuario=" + encodeURIComponent(idUsuario),
            { credentials: "same-origin" }
        );
        const data = await resp.json();

        if (!data || data["status"] !== "success" || !Array.isArray(data["fechas"]) || data["fechas"].length === 0)
        {
            actualizarOpcionesEjercicioGrafica([]);
            let mensajeVacio = "Este cliente aún no tiene progreso de ejercicios registrado.";
            if (data && data["mensaje"])
            {
                mensajeVacio = data["mensaje"];
            }
            mostrarEstadoProgresoEjercicios(areaBarras, mensajeVacio);
            if (leyenda)
            {
                leyenda.replaceChildren();
            }
            if (cuerpoTabla)
            {
                let cols = 2;
                if (tablaHeadRow)
                {
                    cols = tablaHeadRow.children.length;
                }
                let mensajeTabla = "Sin ejercicios registrados para este cliente";
                if (data && data["mensaje"])
                {
                    mensajeTabla = data["mensaje"];
                }
                cuerpoTabla.replaceChildren();
                const filaVacia = document.createElement("tr");
                const celdaVacia = document.createElement("td");
                celdaVacia.colSpan = cols;
                celdaVacia.textContent = mensajeTabla;
                filaVacia.appendChild(celdaVacia);
                cuerpoTabla.appendChild(filaVacia);
            }
            return;
        }

        let ejercicios = [];
        if (Array.isArray(data["ejercicios"]))
        {
            ejercicios = data["ejercicios"];
        }
        actualizarOpcionesEjercicioGrafica(ejercicios);
        const fechas = data["fechas"];

        let maxPeso = 0;
        for (let i = 0; i < fechas.length; i++)
        {
            const filaFecha = fechas[i];
            const ejerciciosDia = filaFecha["ejercicios"] || {};
            for (let j = 0; j < ejercicios.length; j++)
            {
                const nombreEjercicio = ejercicios[j];
                if (ejerciciosDia[nombreEjercicio] !== undefined)
                {
                    const val = Number(ejerciciosDia[nombreEjercicio]);
                    if (val > maxPeso)
                    {
                        maxPeso = val;
                    }
                }
            }
        }

        let techoEscala = 80;
        if (maxPeso > 80)
        {
            techoEscala = Math.ceil(maxPeso / 20) * 20;
        }
        if (escalaLabels.length === 5)
        {
            const paso = techoEscala / 4;
            for (let i = 0; i < escalaLabels.length; i++)
            {
                escalaLabels[i].textContent = String(Math.round(techoEscala - (paso * i)));
            }
        }

        if (leyenda)
        {
            leyenda.replaceChildren();
            for (let i = 0; i < ejercicios.length; i++)
            {
                const nombreEjercicio = ejercicios[i];
                const colorEjercicio = obtenerColorEjercicio(i);

                const li = document.createElement("li");
                const punto = document.createElement("i");
                punto.className = "punto";
                punto.style.backgroundColor = colorEjercicio;
                li.dataset.ejercicio = nombreEjercicio;

                li.appendChild(punto);
                li.appendChild(document.createTextNode(nombreEjercicio));
                leyenda.appendChild(li);
            }
        }

        if (tablaHeadRow)
        {
            tablaHeadRow.replaceChildren();
            const thFecha = document.createElement("th");
            thFecha.textContent = "Fecha";
            tablaHeadRow.appendChild(thFecha);

            for (let i = 0; i < ejercicios.length; i++)
            {
                const th = document.createElement("th");
                th.textContent = ejercicios[i] + " (kg)";
                tablaHeadRow.appendChild(th);
            }
        }

        if (cuerpoTabla)
        {
            cuerpoTabla.replaceChildren();
            for (let i = 0; i < fechas.length; i++)
            {
                const filaFecha = fechas[i];
                const tr = document.createElement("tr");
                const tdFecha = document.createElement("td");
                tdFecha.textContent = filaFecha["fecha_completa"] || filaFecha["etiqueta"];
                tr.appendChild(tdFecha);

                const ejerciciosDia = filaFecha["ejercicios"] || {};
                for (let j = 0; j < ejercicios.length; j++)
                {
                    const nombreEjercicio = ejercicios[j];
                    const tdPeso = document.createElement("td");
                    if (ejerciciosDia[nombreEjercicio] !== undefined)
                    {
                        tdPeso.textContent = String(ejerciciosDia[nombreEjercicio]);
                    }
                    else
                    {
                        tdPeso.textContent = "0";
                    }
                    tr.appendChild(tdPeso);
                }

                cuerpoTabla.appendChild(tr);
            }
        }

        if (areaBarras)
        {
            areaBarras.replaceChildren();
            for (let i = 0; i < fechas.length; i++)
            {
                const filaFecha = fechas[i];
                const colFecha = document.createElement("div");
                colFecha.className = "mes";

                const divBarras = document.createElement("div");
                divBarras.className = "barras";

                let cantidadBarrasDia = 0;
                const ejerciciosDia = filaFecha["ejercicios"] || {};

                for (let j = 0; j < ejercicios.length; j++)
                {
                    const nombreEjercicio = ejercicios[j];
                    if (ejerciciosDia[nombreEjercicio] === undefined)
                    {
                        continue;
                    }

                    const pesoVal = Number(ejerciciosDia[nombreEjercicio]);
                    let alturaPct = (pesoVal / techoEscala) * 100;
                    if (alturaPct < 2)
                    {
                        alturaPct = 2;
                    }
                    if (alturaPct > 100)
                    {
                        alturaPct = 100;
                    }

                    const colorEjercicio = obtenerColorEjercicio(j);
                    const barra = document.createElement("div");
                    barra.className = "barra";
                    barra.style.backgroundColor = colorEjercicio;
                    barra.style.setProperty("--h", alturaPct.toFixed(1) + "%");
                    barra.dataset.peso = pesoVal + " kg";
                    barra.dataset.ejercicio = nombreEjercicio;
                    const etiquetaFecha = filaFecha["fecha_completa"] || filaFecha["etiqueta"];
                    barra.title = nombreEjercicio + " (" + etiquetaFecha + "): " + pesoVal + " kg";

                    divBarras.appendChild(barra);
                    cantidadBarrasDia++;
                }

                if (cantidadBarrasDia < 1)
                {
                    cantidadBarrasDia = 1;
                }
                colFecha.style.setProperty("--n", String(cantidadBarrasDia));

                const etq = document.createElement("span");
                etq.className = "etq";
                etq.textContent = filaFecha["etiqueta"];

                colFecha.appendChild(divBarras);
                colFecha.appendChild(etq);
                areaBarras.appendChild(colFecha);
            }
        }

        aplicarFiltroEjercicioGrafica();
    }
    catch (err)
    {
        console.error("Error al cargar progreso de ejercicios en admin:", err);
        actualizarOpcionesEjercicioGrafica([]);
        mostrarEstadoProgresoEjercicios(areaBarras, "No se pudo cargar el progreso de ejercicios.");
    }
}

function vincularSeleccionClienteGrafica() {
    const contenedorClientes = document.querySelector("#selected-client");
    if (contenedorClientes) {
        contenedorClientes.addEventListener("click", evento => {
            const opcion = evento.target.closest(".cliente-opcion");
            if (opcion && opcion.dataset.id) {
                cargarProgresoEjerciciosAdmin(opcion.dataset.id);
            }
        });
    }

    const botonBuscar = document.querySelector(".search-form button.secondary-button");
    const inputBuscar = document.querySelector("#client-search");
    if (botonBuscar && inputBuscar) {
        botonBuscar.addEventListener("click", async () => {
            const texto = inputBuscar.value.trim();
            if (!texto) {
                cargarProgresoEjerciciosAdmin(null);
                return;
            }
            if (/^CLI\d+$/i.test(texto)) {
                cargarProgresoEjerciciosAdmin(texto.toUpperCase());
                return;
            }
            try {
                const resp = await fetch(`../PHP-Code/buscar_clientemedidas.php?buscar=${encodeURIComponent(texto)}`);
                const clientes = await resp.json();
                if (Array.isArray(clientes) && clientes.length > 0 && clientes[0].id_usuario) {
                    cargarProgresoEjerciciosAdmin(clientes[0].id_usuario);
                }
            } catch (err) {
                console.error("Error al buscar cliente para gráfica:", err);
            }
        });
    }
}

document.addEventListener("medidas:cliente", evento => {
    cargarProgresoEjerciciosAdmin(evento.detail?.id_usuario || null);
});

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
        vincularSeleccionClienteGrafica();
        cargarProgresoEjerciciosAdmin(null);
    });
} else {
    vincularSeleccionClienteGrafica();
    cargarProgresoEjerciciosAdmin(null);
}