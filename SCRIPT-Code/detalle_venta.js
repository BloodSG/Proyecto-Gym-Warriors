//agarro de la url la id de la venta
const params = new URLSearchParams(window.location.search);
const id_venta = params.get("id_venta");
const contentBody = document.querySelector(".content-body");
const template = document.getElementById("detalleVenta-template");


if (!id_venta) {
    contentBody.innerHTML = '<p class="vacio">No se especificó ninguna venta.</p>';
} else {
    //uso el php para consultar la base de datos segun la id de venta que agarre del url
    fetch("../PHP-Code/obtener_detalle_venta.php?id_venta=" + encodeURIComponent(id_venta))
        .then(function (res) {
            return res.json();
        })
        .then(function (data) {
            if (!data.estado || !data.venta) {
                contentBody.innerHTML = '<p class="vacio">No se encontró el detalle de la venta.</p>';
                return;
            }

            const venta = data.venta;
            const detalles = data.detalles || [];            
            const clon = template.content.cloneNode(true);            
            const fecha = String(venta.fecha_venta || "").trim().slice(0, 10);

            //se llena las tablas con la informacion de la base de datos
            clon.querySelector('[data-field="folio"]').textContent = "#" + venta.id_venta;
            clon.querySelector('[data-field="fecha"]').textContent = fecha || "--/--/----";
            clon.querySelector('[data-field="empleado"]').textContent = venta.empleado || venta.id_empleado || "No asignado";
            clon.querySelector('[data-field="metodoPago"]').textContent = venta.metodo_pago;
            clon.querySelector('[data-field="total"]').textContent = "$" + Number(venta.total).toFixed(2);

            //se llena la tabla de la lista de los productos vendidos
            const tabla_productos = clon.querySelector('[data-field="productosList"]');
            let filasHtml = "";

            for (let i = 0; i < detalles.length; i++) {
                const item = detalles[i];
                filasHtml += `
                    <tr>
                        <td>${item.cantidad}</td>
                        <td>${item.descripcion || "Concepto"}</td>
                        <td>$${Number(item.precio_unitario).toFixed(2)}</td>
                        <td>$${Number(item.subtotal).toFixed(2)}</td>
                    </tr>
                `;
            }

            
            tabla_productos.innerHTML = filasHtml || '<tr><td colspan="4">Sin productos registrados</td></tr>';

            const elementos_defecto = contentBody.querySelectorAll(":scope > :not(template)");
            for (let j = 0; j < elementos_defecto.length; j++) {
                elementos_defecto[j].remove();
            }
            
            const titulo = document.createElement("div");
            titulo.className = "detalleVenta-header";
            titulo.innerHTML = "<h2>Detalle de venta</h2>";
            contentBody.insertBefore(titulo, template);
            contentBody.appendChild(clon);
        })
        .catch(function (err) {
            
            console.log("Error al cargar detalle de venta:", err);
            contentBody.innerHTML = '<p class="vacio">Error al consultar la venta.</p>';
        });
}