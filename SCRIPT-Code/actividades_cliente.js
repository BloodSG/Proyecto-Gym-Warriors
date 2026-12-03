const URL_PHP = "../PHP-Code/actividades_clientes.php";
 
const tablas = document.querySelectorAll("table.tabla_membresias");
const cuerpoActividades = tablas[1].querySelector("tbody");
const cuerpoHistorial = tablas[2].querySelector("tbody");
const selectDia = document.querySelector("#filtro_dia");
const botonGuardar = document.querySelector("button.boton_buscar");

async function leerJsonRespuesta(respuesta) {
    const data = await respuesta.json().catch(() => null);
    if (!respuesta.ok && !data) {
        throw new Error(`Error HTTP: ${respuesta.status}`);
    }
    if (!data) {
        throw new Error("Respuesta inválida del servidor");
    }
    return data;
}

// Llena la tabla del historial general
function cargarHistorial() {
    fetch(URL_PHP + "?action=historial")
    .then(leerJsonRespuesta)
    .then(resultado => {
        if (resultado.status !== "success") {
            cuerpoHistorial.innerHTML = "";
            return;
        }

        if (!resultado.data || !resultado.data.length) {
            cuerpoHistorial.innerHTML = '<tr><td colspan="5">Todavía no tienes actividades registradas.</td></tr>';
            return;
        }
 
        let filas = "";
 
        resultado.data.forEach(function (registro) {
            let estatus = "Parcial";
            if (Number(registro.completados) >= Number(registro.total)) {
                estatus = "Completada";
            }
 
            filas += `<tr>
                        <td>${registro.fecha}</td>
                        <td>${registro.nombre_rutina}</td>
                        <td>${registro.dia_semana}</td>
                        <td>${registro.completados} de ${registro.total}</td>
                        <td>${estatus}</td>
                      </tr>`;
        });
 
        cuerpoHistorial.innerHTML = filas;
    })
    .catch(error => console.log("Error al cargar el historial:", error));
}
 
// Quita el alert falso del boton y lo cambia por el guardado real
botonGuardar.removeAttribute("onclick");
 
botonGuardar.addEventListener("click", function () {
    const dia = selectDia.value;
 
    if (dia === "") {
        alert("Selecciona un día");
        return;
    }
 
    const camposPeso = Array.from(cuerpoActividades.querySelectorAll("input[data-id-ejercicio]"));
    const pesosFaltantes = camposPeso.filter(campo => campo.value.trim() === "");
    if (pesosFaltantes.length > 0) {
        pesosFaltantes[0].focus();
        alert("Ingresa el peso cargado de todas las actividades para guardar los cambios.");
        return;
    }

    for (const campoPeso of camposPeso) {
        const peso = Number(campoPeso.value);
        if (!Number.isFinite(peso) || peso < 0 || peso > 300) {
            campoPeso.focus();
            alert("El peso cargado debe estar entre 0 y 300 kg.");
            return;
        }
    }

    const datos = new FormData();
    datos.append("action", "guardar");
    datos.append("dia", dia);
 
    // Agrega cada ejercicio marcado
    cuerpoActividades.querySelectorAll("input[type=checkbox]:checked").forEach(function (casilla) {
        datos.append("realizados[]", casilla.value);
    });
    camposPeso.forEach(function (campoPeso) {
        datos.append(`pesos[${campoPeso.dataset.idEjercicio}]`, campoPeso.value.trim());
    });
 
    fetch(URL_PHP, { method: "POST", body: datos })
    .then(leerJsonRespuesta)
    .then(resultado => {
        if (resultado.status !== "success") {
            alert(resultado.mensaje || "No se pudieron guardar los avances.");
            return;
        }
 
        alert(resultado.mensaje);
        cargarHistorial();
    })
    .catch(error => {
        console.error("Error al guardar avances:", error);
        alert("No se pudieron guardar los avances. Intenta de nuevo.");
    });
});
 
cargarHistorial();