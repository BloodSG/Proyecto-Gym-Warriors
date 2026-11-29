//se oculta la vista desde el principio y se activa cuando es admin
document.documentElement.style.visibility = "hidden";

function validarAccesoManager() {
    document.documentElement.style.visibility = "hidden";

    fetch("../PHP-Code/sesion_admin.php", { cache: "no-store" })
        .then(function (res) {
            return res.json();
        })
        .then(function (data) {
            if (!data.es_manager) {
                document.documentElement.style.visibility = "visible";
                alert("Acceso denegado: no tienes permisos para ver este módulo.");
                window.location.replace("../HTML-Code/admin.html");
                return;
            }

            //si es admin se muestra la interfaz
            document.documentElement.style.visibility = "visible";
        })
        .catch(function () {
            document.documentElement.style.visibility = "visible";
            alert("Acceso no autorizado.");
            window.location.replace("../HTML-Code/loginView.html");
        });
}

//para que no me muestre las ventas al pucharle pa tras
window.addEventListener("pageshow", function () {
    validarAccesoManager();
});