// Buscar al cliente para seleccionar sus medidas
const txtBuscar=document.querySelector("#client-search");
const clienteSeleccionado=document.querySelector("#selected-client");
const campoFechaRegistro=document.querySelector("#registro-fecha");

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

function mostrarEstadoProgresoEjercicios(areaBarras, mensaje) {
    if (!areaBarras) return;
    const estado = document.createElement("p");
    estado.className = "chart-empty-state";
    estado.textContent = mensaje;
    areaBarras.replaceChildren(estado);
}

async function cargarProgresoEjerciciosAdmin(idUsuario) {
    const tarjetaPeso = document.querySelector(".weight-progress-card");
    if (!tarjetaPeso) return;

    const plano = tarjetaPeso.querySelector(".plano");
    const areaBarras = tarjetaPeso.querySelector(".plano .area");
    const escalaLabels = tarjetaPeso.querySelectorAll(".plano .escala span");
    const leyenda = tarjetaPeso.querySelector(".leyenda-barras");
    const tablaHeadRow = tarjetaPeso.querySelector(".ver-tabla thead tr");
    const cuerpoTabla = tarjetaPeso.querySelector(".ver-tabla tbody");

    if (!idUsuario) {
        mostrarEstadoProgresoEjercicios(areaBarras, "Selecciona un cliente para ver su progreso de ejercicios.");
        if (leyenda) leyenda.replaceChildren();
        if (cuerpoTabla) {
            const cols = tablaHeadRow ? tablaHeadRow.children.length : 2;
            cuerpoTabla.innerHTML = `<tr><td colspan="${cols}">Selecciona un cliente para ver su progreso de ejercicios.</td></tr>`;
        }
        return;
    }

    try {
        const resp = await fetch(
            `../PHP-Code/peso_ejercicios_cliente.php?id_usuario=${encodeURIComponent(idUsuario)}`,
            { credentials: "same-origin" }
        );
        const data = await resp.json();

        if (!data || data.status !== "success" || !Array.isArray(data.fechas) || data.fechas.length === 0) {
            mostrarEstadoProgresoEjercicios(
                areaBarras,
                data?.mensaje || "Este cliente aún no tiene progreso de ejercicios registrado."
            );
            if (leyenda) leyenda.replaceChildren();
            if (cuerpoTabla) {
                const cols = tablaHeadRow ? tablaHeadRow.children.length : 2;
                cuerpoTabla.innerHTML = `<tr><td colspan="${cols}">${data?.mensaje || "Sin ejercicios registrados para este cliente"}</td></tr>`;
            }
            return;
        }

        const ejercicios = Array.isArray(data.ejercicios) ? data.ejercicios : [];
        const fechas = data.fechas;

        if (plano && ejercicios.length > 0) {
            plano.style.setProperty("--n", String(Math.min(3, ejercicios.length)));
        }

        let maxPeso = 0;
        fechas.forEach(f => {
            ejercicios.forEach(ej => {
                const val = Number(f.ejercicios?.[ej] ?? 0);
                if (val > maxPeso) maxPeso = val;
            });
        });

        const techoEscala = Math.max(80, Math.ceil(maxPeso / 20) * 20);
        if (escalaLabels.length === 5) {
            const paso = techoEscala / 4;
            escalaLabels.forEach((span, idx) => {
                span.textContent = String(Math.round(techoEscala - paso * idx));
            });
        }

        if (leyenda) {
            leyenda.replaceChildren();
            ejercicios.slice(0, 3).forEach((ej, idx) => {
                const li = document.createElement("li");
                const punto = document.createElement("i");
                punto.className = `punto e${idx + 1}`;
                li.append(punto, ej);
                leyenda.appendChild(li);
            });
        }

        if (tablaHeadRow) {
            tablaHeadRow.replaceChildren();
            const thFecha = document.createElement("th");
            thFecha.textContent = "Fecha";
            tablaHeadRow.appendChild(thFecha);

            ejercicios.forEach(ej => {
                const th = document.createElement("th");
                th.textContent = `${ej} (kg)`;
                tablaHeadRow.appendChild(th);
            });
        }

        if (cuerpoTabla) {
            cuerpoTabla.replaceChildren();
            fechas.forEach(f => {
                const tr = document.createElement("tr");
                const tdFecha = document.createElement("td");
                tdFecha.textContent = f.fecha_completa || f.etiqueta;
                tr.appendChild(tdFecha);

                ejercicios.forEach(ej => {
                    const tdPeso = document.createElement("td");
                    const val = f.ejercicios?.[ej];
                    tdPeso.textContent = val !== undefined ? String(val) : "0";
                    tr.appendChild(tdPeso);
                });

                cuerpoTabla.appendChild(tr);
            });
        }

        if (areaBarras) {
            areaBarras.replaceChildren();
            fechas.forEach(f => {
                const colFecha = document.createElement("div");
                colFecha.className = "mes";

                const divBarras = document.createElement("div");
                divBarras.className = "barras";

                ejercicios.slice(0, 3).forEach((ej, idx) => {
                    const pesoVal = Number(f.ejercicios?.[ej] ?? 0);
                    const alturaPct = Math.max(2, Math.min(100, (pesoVal / techoEscala) * 100));

                    const barra = document.createElement("div");
                    barra.className = `barra e${idx + 1}`;
                    barra.style.setProperty("--h", `${alturaPct.toFixed(1)}%`);
                    barra.dataset.peso = `${pesoVal} kg`;
                    barra.title = `${ej} (${f.fecha_completa || f.etiqueta}): ${pesoVal} kg`;

                    divBarras.appendChild(barra);
                });

                const etq = document.createElement("span");
                etq.className = "etq";
                etq.textContent = f.etiqueta;

                colFecha.append(divBarras, etq);
                areaBarras.appendChild(colFecha);
            });
        }
    } catch (err) {
        console.error("Error al cargar progreso de ejercicios en admin:", err);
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