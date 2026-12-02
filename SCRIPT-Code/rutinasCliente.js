const endpointRutinas = "../PHP-Code/rutinaSemanalCliente.php";

async function consultarEndpoint(comando, parametros = {}) {
    // Construye la petición al endpoint compartido de rutinas
    const query = new URLSearchParams({ action: "cargar", comando, ...parametros });
    const respuesta = await fetch(`${endpointRutinas}?${query.toString()}`);

    if (respuesta.status === 401) {
        alert("Debes iniciar sesión para consultar tu rutina.");
        window.location.href = "../HTML-Code/loginView.html";
        return { status: "error", data: [] };
    }

    if (!respuesta.ok) {
        throw new Error(`Error HTTP: ${respuesta.status}`);
    }

    return respuesta.json();
}

function formatearFecha(fecha) {
    if (!fecha) {
        return "Sin fecha";
    }

    const fechaDia = String(fecha).split(" ")[0];
    const partes = fechaDia.split("-");
    return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fechaDia;
}

function mostrarRutinas(rutinas) {
    // Pinta las rutinas asignadas en la primera tabla
    const cuerpo = document.querySelector(".consulta:first-of-type tbody");
    cuerpo.replaceChildren();

    if (!rutinas.length) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 3;
        celda.textContent = "No tienes rutinas asignadas.";
        fila.appendChild(celda);
        cuerpo.appendChild(fila);
        return;
    }

    rutinas.forEach(rutina => {
        const fila = document.createElement("tr");
        [rutina.nombre_rutina, formatearFecha(rutina.fecha_inicio), rutina.estatus].forEach(valor => {
            const celda = document.createElement("td");
            celda.textContent = valor || "";
            fila.appendChild(celda);
        });
        cuerpo.appendChild(fila);
    });
}

function mostrarActividades(actividades) {
    // Pinta los ejercicios correspondientes al día seleccionado
    const cuerpo = document.querySelector(".consulta:nth-of-type(2) tbody");
    cuerpo.replaceChildren();

    if (!actividades.length) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 4;
        celda.textContent = "No hay actividades para este día.";
        fila.appendChild(celda);
        cuerpo.appendChild(fila);
        return;
    }

    cuerpo.innerHTML = actividades.map(actividad => `
        <tr>
            <td style="text-align: center;"><input type="checkbox" value="${actividad.id_ejercicio}" ${Number(actividad.realizado) === 1 ? "checked" : ""} aria-label="Marcar ${actividad.nombre_ejercicio} como realizado"></td>
            <td>${actividad.dia_semana}</td>
            <td>${actividad.nombre_ejercicio}</td>
            <td>${actividad.peso_sugerido}</td>
        </tr>
    `).join("");
}


async function cargarRutinas() {
    // Carga las rutinas al abrir la vista
    try {
        const respuesta = await consultarEndpoint("rutinas");
        if (respuesta.status !== "success") {
            throw new Error(respuesta.mensaje || "No fue posible cargar tus rutinas.");
        }
        mostrarRutinas(respuesta.data || []);
    } catch (error) {
        console.error("No se pudieron cargar las rutinas:", error);
        const cuerpo = document.querySelector(".consulta:first-of-type tbody");
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 3;
        celda.textContent = "No fue posible consultar tus rutinas.";
        fila.appendChild(celda);
        cuerpo.replaceChildren(fila);
    }
}

async function cargarActividades(dia) {
    // Consulta nuevamente cuando el usuario cambia de día
    if (!dia) {
        document.querySelector(".consulta:nth-of-type(2) tbody").innerHTML = "";
        return;
    }

    try {
        const respuesta = await consultarEndpoint("actividades", { dia });
        if (respuesta.status !== "success") {
            throw new Error(respuesta.mensaje || "No fue posible cargar las actividades.");
        }
        mostrarActividades(respuesta.data || []);
    } catch (error) {
        console.error("No se pudieron cargar las actividades:", error);
        const cuerpo = document.querySelector(".consulta:nth-of-type(2) tbody");
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 4;
        celda.textContent = "No fue posible consultar las actividades.";
        fila.appendChild(celda);
        cuerpo.replaceChildren(fila);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const filtroDia = document.getElementById("filtro_dia");

    cargarRutinas();
    filtroDia.addEventListener("change", () => cargarActividades(filtroDia.value));
});
