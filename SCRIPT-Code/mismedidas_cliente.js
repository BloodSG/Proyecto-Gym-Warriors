document.addEventListener("DOMContentLoaded", function(){
    cargarMedidas();
});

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

    tabla.innerHTML="";

    medidas.forEach(medida=>{
        tabla.innerHTML+=`<tr>
                            <td>${medida.fecha_registro}</td>
                            <td>${medida.peso} kg</td>
                            <td>
                                ${medida.porcentaje_grasa ?? "Sin medida"}
                            </td>
                            <td>
                                ${medida.porcentaje_musculo ?? "Sin medida"}
                            </td>
                            <td>${medida.cintura} cm</td>
                            <td>${medida.cadera} cm</td>
                            <td>${medida.pecho} cm</td>
                            <td>${medida.brazo} cm</td>
<<<<<<< HEAD
                            <td>${medida.espalda ?? "Sin medida"}</td>
                            <td>${medida.abdomen ?? "Sin medida"}</td>
                            <td>${medida.pierna ?? "Sin medida"}</td>
                            <td>${medida.gluteo ?? "Sin medida"}</td>
                            <td>${medida.pantorrilla ?? "Sin medida"}</td>
                            <td>${medida.imd ?? "Sin medida"}</td>
                            <td>${medida.biceral ?? "Sin medida"}</td>
                            <td>${medida.edad ?? "Sin medida"}</td>
=======
                            <td>${medida.espalda} cm</td>
                            <td>${medida.abdomen} cm</td>
                            <td>${medida.pierna} cm</td>
                            <td>${medida.gluteo} cm</td>
                            <td>${medida.pantorrilla} cm</td>
                            <td>${medida.imd} cm</td>
                            <td>${medida.biceral} cm</td>
                            <td>${medida.edad} años</td>
>>>>>>> c9d2e7adfcf49d5b6d41f19a4f21946c6cde3840
                        </tr>`;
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

async function cargarGraficaYTablaEjercicios() {
    const tarjetaPeso = document.querySelector(".weight-progress-card");
    if (!tarjetaPeso) return;

    const plano = tarjetaPeso.querySelector(".plano");
    const areaBarras = tarjetaPeso.querySelector(".plano .area");
    const escalaLabels = tarjetaPeso.querySelectorAll(".plano .escala span");
    const leyenda = tarjetaPeso.querySelector(".leyenda-barras");
    const tablaHeadRow = tarjetaPeso.querySelector(".ver-tabla thead tr");
    const cuerpoTabla = tarjetaPeso.querySelector(".ver-tabla tbody");

    try {
        const resp = await fetch("../PHP-Code/peso_ejercicios_cliente.php", {
            credentials: "same-origin"
        });
        const data = await resp.json();

        if (!data || data.status !== "success" || !Array.isArray(data.fechas) || data.fechas.length === 0) {
            if (areaBarras) areaBarras.replaceChildren();
            if (leyenda) leyenda.replaceChildren();
            if (cuerpoTabla) {
                const cols = tablaHeadRow ? tablaHeadRow.children.length : 2;
                cuerpoTabla.innerHTML = `<tr><td colspan="${cols}">${data?.mensaje || "Sin ejercicios registrados por fecha"}</td></tr>`;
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
        console.error("Error al cargar gráfica por fecha:", err);
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", cargarGraficaYTablaEjercicios);
} else {
    cargarGraficaYTablaEjercicios();
}