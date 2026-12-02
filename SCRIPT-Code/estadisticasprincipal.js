const botonAplicarFiltro = document.querySelector(".filter-button");
const iframeEstadisticas = document.querySelector('iframe[name="contenidoEstadisticas"]');
const inputFechaDesde = document.getElementById("date-from");
const inputFechaHasta = document.getElementById("date-to");

if (botonAplicarFiltro && iframeEstadisticas && inputFechaDesde && inputFechaHasta) {
    const camposFecha = [inputFechaDesde, inputFechaHasta];

    function validarRangoFechas() {
        camposFecha.forEach(campo => campo.setCustomValidity(""));

        if (inputFechaDesde.value && !inputFechaHasta.value) {
            inputFechaHasta.setCustomValidity("Selecciona la fecha final para aplicar el rango.");
            inputFechaHasta.reportValidity();
            return false;
        }
        if (!inputFechaDesde.value && inputFechaHasta.value) {
            inputFechaDesde.setCustomValidity("Selecciona la fecha inicial para aplicar el rango.");
            inputFechaDesde.reportValidity();
            return false;
        }
        if (inputFechaDesde.value && inputFechaDesde.value > inputFechaHasta.value) {
            inputFechaHasta.setCustomValidity("La fecha final debe ser igual o posterior a la fecha inicial.");
            inputFechaHasta.reportValidity();
            return false;
        }

        return true;
    }

    camposFecha.forEach(campo => {
        campo.addEventListener("input", () => {
            camposFecha.forEach(fecha => fecha.setCustomValidity(""));
        });
    });

    botonAplicarFiltro.addEventListener("click", () => {
        if (!validarRangoFechas()) {
            return;
        }

        iframeEstadisticas.contentWindow.postMessage({
            tipo: "filtrar-estadisticas-caja",
            fechaDesde: inputFechaDesde.value,
            fechaHasta: inputFechaHasta.value
        }, window.location.origin);
    });
}
