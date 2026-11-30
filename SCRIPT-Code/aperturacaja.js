const formularioApertura = document.getElementById("form-apertura-caja");
const campoFondoInicial = document.getElementById("fondo-inicial");

formularioApertura.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const fondoInicial = parseFloat(campoFondoInicial.value);

    if (isNaN(fondoInicial) || fondoInicial < 0) {
        return;
    }

    const datosApertura = new FormData();
    datosApertura.append("fondo_inicial", fondoInicial);

    fetch("../PHP-Code/caja.php?action=abrir", { method: "POST", body: datosApertura })
        .then(respuesta => respuesta.json())
        .then(respuesta => {
            if (respuesta.redirect) {
                window.location.href = respuesta.redirect;
                return;
            }
            if (respuesta.status === "success") {
                window.location.href = "crear_venta.html";
                return;
            }
            alert(respuesta.mensaje);
        })
        .catch(() => alert("No fue posible conectar con el servidor."));
});