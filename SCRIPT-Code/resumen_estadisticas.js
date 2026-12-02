document.addEventListener("DOMContentLoaded", cargarResumen);


function cargarResumen(){

    fetch("../PHP-Code/obtener_resumen_estadisticas.php")
    .then(response => response.json())
    .then(datos => {


        actualizarKPI(
            "clientes_activos",
            datos.clientes_activos,
            datos.clientes_anterior,
            datos.clientes_variacion
        );


        actualizarKPI(
            "membresias_por_vencer",
            datos.membresias_por_vencer,
            datos.membresias_vencer_anterior,
            datos.membresias_vencer_variacion
        );


        actualizarKPI(
            "membresias_vencidas",
            datos.membresias_vencidas,
            datos.vencidas_anterior,
            datos.vencidas_variacion
        );


        actualizarKPI(
            "ingresos_mes",
            "$" + Number(datos.ingresos_mes).toLocaleString("es-MX",{
                minimumFractionDigits:2
            }),
            "$" + Number(datos.ingresos_anterior).toLocaleString("es-MX",{
                minimumFractionDigits:2
            }),
            datos.ingresos_variacion
        );


        actualizarKPI(
            "ventas_mes",
            datos.ventas_mes,
            datos.ventas_anterior,
            datos.ventas_variacion
        );


    })
    .catch(error=>{
        console.error("Error cargando estadísticas:",error);
    });

}





function actualizarKPI(tipo, valor, anterior, variacion){

    const tarjeta = document.querySelector(
        `[data-kpi="${tipo}"]`
    );


    if(!tarjeta) return;


    // Valor principal
    tarjeta.querySelector(".kpi-value").textContent = valor;



    // Porcentaje
    const porcentaje =
        tarjeta.querySelector('[data-field="porcentaje"]');


    porcentaje.textContent =
        (variacion >= 0 ? "+" : "") +
        variacion +
        "%";



    // Comparativa
    const comparativa =
        tarjeta.querySelector(".kpi-compare");


    comparativa.textContent =
        `vs mes anterior (${anterior})`;



    // Flecha
    const flecha =
        tarjeta.querySelector(".trend-arrow");


    if(variacion >= 0){

        flecha.textContent="▲";

    }
    else{

        flecha.textContent="▼";

    }

}