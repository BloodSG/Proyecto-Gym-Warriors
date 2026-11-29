const formFiltros = document.getElementById("form_filtros");
const inputFolio = document.getElementById("id_venta");
const inputDesde = document.getElementById("fecha_desde");
const inputHasta = document.getElementById("fecha_hasta");
const selectEmpleado = document.getElementById("id_usuario");
const tbody = document.getElementById("ventas-body");

let listaVentas = [];

//agarro el php del juan diego para consultar la base de datos
function obtener_ventas() {
    fetch("../PHP-Code/obtener_ventas.php")
        .then(function (res) {
            return res.json();
        })
        .then(function (respuesta) {
            if (!respuesta.estado || !Array.isArray(respuesta.datos)) return;

            listaVentas = respuesta.datos;
            lista_empleados(listaVentas);
        })
        .catch(function (err) {
            console.log("Error al consultar ventas:", err);
        });
}

//muesto en la fokin lista desplegable los empleados que han echo ventas
function lista_empleados(ventas) {
    if (!selectEmpleado) return;

    selectEmpleado.innerHTML = '<option value="" selected>Todos</option>';

    const empleados_unicos = [];

    for (let i = 0; i < ventas.length; i++) {
        const nombre_emp = (ventas[i].empleado || "").trim();
        if (nombre_emp !== "" && empleados_unicos.indexOf(nombre_emp) === -1) {
            empleados_unicos.push(nombre_emp);
        }
    }

    for (let j = 0; j < empleados_unicos.length; j++) {
        const opcion = document.createElement("option");
        opcion.value = empleados_unicos[j];
        opcion.textContent = empleados_unicos[j];
        selectEmpleado.appendChild(opcion);
    }
}

obtener_ventas();

formFiltros.addEventListener("submit", function (e) {
    e.preventDefault();

    const folio = inputFolio.value.trim().toLowerCase();
    const fecha_inicial = inputDesde.value;
    const fecha_final = inputHasta.value;
    const empleado = selectEmpleado.value.trim().toLowerCase();

    const avisoAnterior = document.getElementById("fila_sin_resultados");
    if (avisoAnterior) {
        avisoAnterior.remove();
    }

    // Revisar si la fecha "Desde" es mayor que "Hasta"
    if (fecha_inicial !== "" && fecha_final !== "" && fecha_inicial > fecha_final) {
        const filaAviso = document.createElement("tr");
        filaAviso.id = "fila_sin_resultados";
        filaAviso.innerHTML = '<td class="vacio" colspan="5" style="text-align: center;">La fecha "Desde" no puede ser mayor que "Hasta"</td>';

        const filas = tbody.querySelectorAll("tr");
        for (let i = 0; i < filas.length; i++) {
            filas[i].style.display = "none";
        }
        tbody.appendChild(filaAviso);
        return;
    }

    const filas = tbody.querySelectorAll("tr");
    let encontradas = 0;

    for (let i = 0; i < filas.length; i++) {
        const celdas = filas[i].getElementsByTagName("td");
        if (celdas.length < 3) continue;

        const textoFolio = celdas[0].textContent.trim().toLowerCase();
        const textoFecha = celdas[1].textContent.trim().slice(0, 10);
        const textoEmpleado = celdas[2].textContent.trim().toLowerCase();

        let mostrar = true;

        if (folio !== "" && !textoFolio.includes(folio)) {
            mostrar = false;
        }

        if (fecha_inicial !== "" && textoFecha < fecha_inicial) {
            mostrar = false;
        }

        if (fecha_final !== "" && textoFecha > fecha_final) {
            mostrar = false;
        }

        if (empleado !== "" && !textoEmpleado.includes(empleado)) {
            mostrar = false;
        }

        if (mostrar) {
            filas[i].style.display = "";
            encontradas++;
        } else {
            filas[i].style.display = "none";
        }
    }

    if (encontradas === 0) {
        const filaAviso = document.createElement("tr");
        filaAviso.id = "fila_sin_resultados";
        filaAviso.innerHTML = '<td class="vacio" colspan="5" style="text-align: center;">No se encontró ninguna venta</td>';
        tbody.appendChild(filaAviso);
    }
});
