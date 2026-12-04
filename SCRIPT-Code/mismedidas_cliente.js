document.addEventListener("DOMContentLoaded", function(){
    cargarMedidas();
});

const selectorEjercicioGraficaCliente=document.querySelector("#exercise-chart-select");

function actualizarOpcionesEjercicioGraficaCliente(ejercicios) {
    if (!selectorEjercicioGraficaCliente) {
        return;
    }

    const ejercicioActual = selectorEjercicioGraficaCliente.value;
    selectorEjercicioGraficaCliente.replaceChildren();

    const opcionTodas = document.createElement("option");
    opcionTodas.value = "todas";
    opcionTodas.textContent = "Todos los ejercicios";
    selectorEjercicioGraficaCliente.appendChild(opcionTodas);

    ejercicios.forEach(ejercicio => {
        const opcion = document.createElement("option");
        opcion.value = ejercicio;
        opcion.textContent = ejercicio;
        selectorEjercicioGraficaCliente.appendChild(opcion);
    });

    selectorEjercicioGraficaCliente.disabled = ejercicios.length === 0;
    selectorEjercicioGraficaCliente.value = ejercicios.includes(ejercicioActual)
        ? ejercicioActual
        : "todas";
}

function aplicarFiltroEjercicioGraficaCliente() {
    const tarjetaPeso = document.querySelector(".weight-progress-card");
    if (!tarjetaPeso || !selectorEjercicioGraficaCliente) {
        return;
    }

    const ejercicioSeleccionado = selectorEjercicioGraficaCliente.value;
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

if (selectorEjercicioGraficaCliente) {
    selectorEjercicioGraficaCliente.addEventListener("change", aplicarFiltroEjercicioGraficaCliente);
}

const unidadesMedidas = {
    peso: "kg",
    porcentaje_grasa: "%",
    porcentaje_musculo: "%",
    cintura: "cm",
    cadera: "cm",
    pecho: "cm",
    brazo: "cm",
    espalda: "cm",
    abdomen: "cm",
    pierna: "cm",
    gluteo: "cm",
    pantorrilla: "cm",
    imd: "",
    biceral: "",
    edad: ""
};

function mostrarEstadisticasResumen(ultimaMedida){
    document.querySelectorAll("[data-measure-stat]").forEach(tarjeta=>{
        const campo=tarjeta.dataset.measureStat;
        const valor=Number(ultimaMedida[campo]);
        const unidad=unidadesMedidas[campo] || "";
        const valorFormateado=Number.isFinite(valor) && valor > 0
            ? Number(valor).toLocaleString("es-MX", {maximumFractionDigits: 2})
            : "--";

        tarjeta.querySelector("strong").textContent=unidad
            ? `${valorFormateado} ${unidad}`
            : valorFormateado;
        tarjeta.querySelector("small").textContent="Último registro";
    });
}

function cargarMedidas(){
    fetch("../PHP-Code/mismedidas_cliente.php")
    .then(respuesta=>respuesta.json())
    .then(resultado=>{
        if(!resultado.estado){
            alert(resultado.mensaje);
            return;
        }

        let medidas=resultado.medidas;
        if(medidas.length==0){
            mostrarSinRegistros();
            return;
        }

        // La primera medida es la más reciente
        let ultima=medidas[0];
        mostrarEstadisticasResumen(ultima);

        // Tarjetas superiores
        document.querySelector("#peso-actual").textContent=ultima.peso + " kg";
        document.querySelector("#grasa-actual").textContent=ultima.porcentaje_grasa ?? "--";
        document.querySelector("#musculo-actual").textContent=ultima.porcentaje_musculo ?? "--";

        // Fecha última medición
        document.querySelector("#fecha-ultima").textContent=ultima.fecha_registro;

        // Medidas corporales
        document.querySelector("#cintura-actual").textContent=ultima.cintura + " cm";
        document.querySelector("#cadera-actual").textContent=ultima.cadera + " cm";
        document.querySelector("#pecho-actual").textContent=ultima.pecho + " cm";
        document.querySelector("#brazo-actual").textContent=ultima.brazo + " cm";
        cargarTabla(medidas);
    }).catch(error=>{
        console.error(error);
        alert("Error al cargar las medidas");
    });
}




function cargarTabla(medidas){
    const tabla=document.querySelector(".measure-table tbody");
    const columnas=[
        {campo:"fecha_registro", unidad:""},
        {campo:"peso", unidad:"kg"},
        {campo:"porcentaje_grasa", unidad:"%"},
        {campo:"porcentaje_musculo", unidad:"%"},
        {campo:"cintura", unidad:"cm"},
        {campo:"cadera", unidad:"cm"},
        {campo:"pecho", unidad:"cm"},
        {campo:"brazo", unidad:"cm"},
        {campo:"espalda", unidad:"cm"},
        {campo:"abdomen", unidad:"cm"},
        {campo:"pierna", unidad:"cm"},
        {campo:"gluteo", unidad:"cm"},
        {campo:"pantorrilla", unidad:"cm"},
        {campo:"imd", unidad:""},
        {campo:"biceral", unidad:""},
        {campo:"edad", unidad:"años"}
    ];

    tabla.replaceChildren();
    medidas.forEach(medida=>{
        const fila=document.createElement("tr");
        columnas.forEach(({campo, unidad})=>{
            const celda=document.createElement("td");
            const valor=medida[campo];
            if(campo==="fecha_registro"){
                celda.textContent=valor || "Sin fecha";
            }else{
                const numero=Number(valor);
                celda.textContent=valor!==null
                    && valor!==undefined
                    && String(valor).trim()!==""
                    && Number.isFinite(numero)
                    && numero>0
                    ? `${numero.toLocaleString("es-MX", {maximumFractionDigits:2})}${unidad ? ` ${unidad}` : ""}`
                    : "Sin medida";
            }
            fila.appendChild(celda);
        });
        tabla.appendChild(fila);
    });
}




function mostrarSinRegistros(){
    document.querySelector("#peso-actual").textContent="-- kg";
    document.querySelector("#grasa-actual").textContent="-- %";
    document.querySelector("#musculo-actual").textContent="-- %";
    document.querySelector("#fecha-ultima").textContent="Sin registros";
    document.querySelector("#cintura-actual").textContent="-- cm";
    document.querySelector("#cadera-actual").textContent="-- cm";
    document.querySelector("#pecho-actual").textContent="-- cm";
    document.querySelector("#brazo-actual").textContent="-- cm";
    document.querySelectorAll("[data-measure-stat] strong").forEach(valor=>{
        const tarjeta=valor.closest("[data-measure-stat]");
        const unidad=unidadesMedidas[tarjeta.dataset.measureStat] || "";
        valor.textContent=unidad ? `-- ${unidad}` : "--";
    });
    document.querySelectorAll("[data-measure-stat] small").forEach(estado=>{
        estado.textContent="Sin registros";
    });

    document.querySelector(".measure-table tbody").innerHTML=`
                                                            <tr>
                                                                <td colspan="16">
                                                                    No tienes mediciones registradas.
                                                                </td>
                                                            </tr>`;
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

async function cargarGraficaYTablaEjercicios()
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

    try
    {
        const resp = await fetch("../PHP-Code/peso_ejercicios_cliente.php", {
            credentials: "same-origin"
        });
        const data = await resp.json();

        if (!data || data["status"] !== "success" || !Array.isArray(data["fechas"]) || data["fechas"].length === 0)
        {
            actualizarOpcionesEjercicioGraficaCliente([]);
            if (areaBarras)
            {
                areaBarras.replaceChildren();
            }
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
                let mensajeVacio = "Sin ejercicios registrados por fecha";
                if (data && data["mensaje"])
                {
                    mensajeVacio = data["mensaje"];
                }
                cuerpoTabla.replaceChildren();
                const filaVacia = document.createElement("tr");
                const celdaVacia = document.createElement("td");
                celdaVacia.colSpan = cols;
                celdaVacia.textContent = mensajeVacio;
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
        actualizarOpcionesEjercicioGraficaCliente(ejercicios);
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

        aplicarFiltroEjercicioGraficaCliente();
    }
    catch (err)
    {
        console.error("Error al cargar gráfica por fecha:", err);
        actualizarOpcionesEjercicioGraficaCliente([]);
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", cargarGraficaYTablaEjercicios);
} else {
    cargarGraficaYTablaEjercicios();
}