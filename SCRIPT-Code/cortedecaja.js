const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});
const campoFondoInicial = document.getElementById("fondo-inicial");
const campoEfectivoContado = document.getElementById("efectivo-contado");
const textoEfectivoEsperado = document.getElementById("efectivo-esperado");
const textoDiferencia = document.getElementById("diferencia");
const mensajeFormulario = document.getElementById("form-message");
const botonCerrarCaja = document.querySelector(".btn-confirmar");
const textoResponsable = document.querySelectorAll(".datos .dato strong")[1];
const textoTotalEfectivo = document.getElementById("total-efectivo");

let efectivoEsperado = 0;
let cajaCerrada = false;

function leerMontoTexto(elemento) {
    if (!elemento) return 0;
    const limpio = elemento.textContent.replace(/[^0-9.-]/g, "");
    const valor = Number(limpio);
    return Number.isFinite(valor) ? valor : 0;
}

function mostrarDiferencia() {
    const diferencia = Math.round((Number(campoEfectivoContado.value || 0) - efectivoEsperado) * 100) / 100;
    textoDiferencia.textContent = formatoMoneda.format(diferencia);
    textoDiferencia.className = diferencia === 0 ? "dif-ok" : "dif-mal";
}

function bloquearCierre(mensaje) {
    mensajeFormulario.textContent = mensaje;
    botonCerrarCaja.disabled = true;
}

document.getElementById("fecha").textContent = new Date().toLocaleDateString("es-MX");
campoFondoInicial.readOnly = true;
campoFondoInicial.value = 0;
campoEfectivoContado.value = "";
textoResponsable.textContent = "";
textoEfectivoEsperado.textContent = formatoMoneda.format(0);
mostrarDiferencia();

campoEfectivoContado.addEventListener("input", mostrarDiferencia);

fetch("../PHP-Code/caja.php?action=estado")
    .then(respuesta => respuesta.json())
    .then(respuesta => {
        if (respuesta.redirect) {
            window.location.href = respuesta.redirect;
            return null;
        }
        if (respuesta.status === "error") {
            bloquearCierre(respuesta.mensaje);
            return null;
        }
        if (!respuesta.caja) {
            bloquearCierre("No hay caja abierta el día de hoy.");
            return null;
        }
        textoResponsable.textContent = respuesta.caja.responsable;
        return fetch("../PHP-Code/caja.php?action=resumen").then(resumen => resumen.json());
    })
    .then(resumen => {
        if (!resumen) {
            return;
        }
        if (resumen.status !== "success") {
            bloquearCierre(resumen.mensaje);
            return;
        }
        campoFondoInicial.value = resumen.fondo_inicial;
        efectivoEsperado = resumen.efectivo_esperado;
        textoEfectivoEsperado.textContent = formatoMoneda.format(efectivoEsperado);
        if (resumen.cerrada) {
            cajaCerrada = true;
            campoEfectivoContado.value = resumen.efectivo_contado;
            campoEfectivoContado.readOnly = true;
            mostrarDiferencia();
            bloquearCierre("La caja de hoy ya fue cerrada.");
            return;
        }
        mostrarDiferencia();

        if (textoTotalEfectivo) {
            const observador = new MutationObserver(() => {
                if (cajaCerrada) return;
                const fondo = Number(campoFondoInicial.value || 0);
                const efectivoDia = leerMontoTexto(textoTotalEfectivo);
                if (efectivoDia > 0) {
                    efectivoEsperado = Math.round((fondo + efectivoDia) * 100) / 100;
                    textoEfectivoEsperado.textContent = formatoMoneda.format(efectivoEsperado);
                    mostrarDiferencia();
                }
            });
            observador.observe(textoTotalEfectivo, { childList: true, characterData: true, subtree: true });
        }
    })
    .catch((error) => {
        console.error(error);
        bloquearCierre("No fue posible conectar con el servidor.");
    });

document.getElementById("cierre-form").addEventListener("submit", (evento) => {
    evento.preventDefault();
    const datosCierre = new FormData();
    datosCierre.append("efectivo_contado", campoEfectivoContado.value);

    fetch("../PHP-Code/caja.php?action=cerrar", { method: "POST", body: datosCierre })
        .then(respuesta => respuesta.json())
        .then(respuesta => {
            if (respuesta.status !== "success") {
                mensajeFormulario.textContent = respuesta.mensaje;
                return;
            }
            cajaCerrada = true;
            textoEfectivoEsperado.textContent = formatoMoneda.format(respuesta.corte.efectivo_esperado);
            textoDiferencia.textContent = formatoMoneda.format(respuesta.corte.diferencia);
            textoDiferencia.className = respuesta.corte.diferencia === 0 ? "dif-ok" : "dif-mal";
            bloquearCierre("Caja cerrada correctamente.");
        })
        .catch((error) => {
            console.error(error);
            mensajeFormulario.textContent = "No fue posible conectar con el servidor.";
        });
});