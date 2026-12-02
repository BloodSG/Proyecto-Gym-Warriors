const formatoMonedaResumen = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

fetch("../PHP-Code/resumenDelDia.php", { cache: "no-store" })
    .then(respuesta => {
        if (!respuesta.ok) {
            throw new Error("No se pudo consultar el resumen.");
        }
        return respuesta.json();
    })
    .then(resumen => {
        if (resumen.estado === "error") {
            throw new Error(resumen.mensaje);
        }

        document.getElementById("total-efectivo").textContent =
            formatoMonedaResumen.format(resumen.efectivo);
        document.getElementById("total-transferencias").textContent =
            formatoMonedaResumen.format(resumen.transferencias);
        document.getElementById("total-tarjeta").textContent =
            formatoMonedaResumen.format(resumen.tarjeta);
        document.getElementById("total-ventas").textContent =
            formatoMonedaResumen.format(resumen.total);
    })
    .catch(error => {
        console.error("No se pudo actualizar el resumen del día:", error);
        document.getElementById("resumen-mensaje").textContent = error.message;
    });
