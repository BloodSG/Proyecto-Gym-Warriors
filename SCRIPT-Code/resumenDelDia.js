const formatoMoneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

fetch("../PHP-Code/resumenDelDia.php")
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
            formatoMoneda.format(resumen.efectivo);
        document.getElementById("total-transferencias").textContent =
            formatoMoneda.format(resumen.transferencias);
        document.getElementById("total-tarjeta").textContent =
            formatoMoneda.format(resumen.tarjeta);
        document.getElementById("total-ventas").textContent =
            formatoMoneda.format(resumen.total);
    })
    .catch(error => {
        document.getElementById("resumen-mensaje").textContent = error.message;
    });
