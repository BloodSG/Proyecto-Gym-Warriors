import { cargaListaMembresias, obtenerCatalogo } from "./api.js";

const contenedorMembresias = document.getElementById("lista-membresias");
const mensajeMembresias = document.getElementById("mensaje-membresias");
const contenedorProductos = document.getElementById("lista-productos");
const mensajeProductos = document.getElementById("mensaje-productos");
const moneda = new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN"
});

function crearTexto(tag, texto, clase) {
    const elemento = document.createElement(tag);
    elemento.textContent = texto;
    if (clase) {
        elemento.className = clase;
    }
    return elemento;
}

function mostrarMensaje(elemento, texto, esError) {
    elemento.textContent = texto;
    elemento.hidden = !texto;
    elemento.setAttribute("role", esError ? "alert" : "status");
}

function crearTarjetaMembresia(membresia) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "membership-card";
    tarjeta.appendChild(crearTexto("p", "MEMBRESÍA", "card-label"));
    tarjeta.appendChild(crearTexto("h3", membresia.nombre_tipo || "Membresía"));

    const precio = document.createElement("p");
    precio.className = "price";
    precio.append(
        document.createTextNode(moneda.format(Number(membresia.precio))),
        crearTexto("span", ` / ${Number(membresia.duracion_dias)} días`)
    );
    tarjeta.appendChild(precio);

    const caracteristicas = typeof membresia.caracteristicas === "string"
        ? membresia.caracteristicas.trim()
        : "";
    tarjeta.appendChild(crearTexto(
        "p",
        caracteristicas || "Consulta con nuestro equipo los detalles de este plan."
    ));

    const beneficios = document.createElement("ul");
    if (Number(membresia.incluye_rutina) === 1) {
        beneficios.appendChild(crearTexto("li", "Rutina personalizada"));
    }
    if (Number(membresia.incluye_dieta) === 1) {
        beneficios.appendChild(crearTexto("li", "Dieta y suplementos"));
    }
    if (!beneficios.childElementCount) {
        beneficios.appendChild(crearTexto("li", `Acceso durante ${Number(membresia.duracion_dias)} días`));
    }
    tarjeta.appendChild(beneficios);

    const enlace = document.createElement("a");
    enlace.className = "outline-button";
    enlace.href = "#contacto";
    enlace.textContent = "Solicitar información";
    tarjeta.appendChild(enlace);

    return tarjeta;
}

async function cargarMembresias() {
    try {
        const respuesta = await cargaListaMembresias();
        if (respuesta.status !== "success" || !Array.isArray(respuesta.data)) {
            throw new Error(respuesta.mensaje || "Respuesta inválida al cargar membresías.");
        }

        contenedorMembresias.replaceChildren();
        const membresias = respuesta.data.slice().sort((a, b) =>
            String(a.nombre_tipo || "").localeCompare(String(b.nombre_tipo || ""), "es")
        );
        if (!membresias.length) {
            mostrarMensaje(mensajeMembresias, "No hay membresías registradas.", false);
            return;
        }

        membresias.forEach(membresia => {
            contenedorMembresias.appendChild(crearTarjetaMembresia(membresia));
        });
        mostrarMensaje(mensajeMembresias, "", false);
    } catch (error) {
        console.error("No se pudieron cargar las membresías:", error);
        mostrarMensaje(mensajeMembresias, "No fue posible cargar las membresías.", true);
    }
}

function crearTarjetaProducto(producto) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "product-card";

    const contenido = document.createElement("div");
    contenido.appendChild(crearTexto("p", producto.nombre_categoria || "PRODUCTO", "product-category"));
    contenido.appendChild(crearTexto("h3", producto.nombre || "Producto"));
    contenido.appendChild(crearTexto("p", `Precio: ${moneda.format(Number(producto.precio_venta))}`));
    contenido.appendChild(crearTexto("p", `Disponibles: ${Number(producto.stock)}`));

    tarjeta.appendChild(contenido);
    return tarjeta;
}

async function cargarProductos() {
    try {
        const respuesta = await obtenerCatalogo("");
        if (respuesta.status !== "success" || !Array.isArray(respuesta.data)) {
            throw new Error(respuesta.mensaje || "Respuesta inválida al cargar productos.");
        }

        const productosDisponibles = respuesta.data
            .filter(producto => Number(producto.stock) > 0)
            .sort((a, b) => String(a.nombre || "").localeCompare(String(b.nombre || ""), "es"))
            .slice(0, 3);

        contenedorProductos.replaceChildren();
        if (!productosDisponibles.length) {
            mostrarMensaje(mensajeProductos, "No hay productos disponibles en este momento.", false);
            return;
        }

        productosDisponibles.forEach(producto => {
            contenedorProductos.appendChild(crearTarjetaProducto(producto));
        });
        mostrarMensaje(mensajeProductos, "", false);
    } catch (error) {
        console.error("No se pudieron cargar los productos:", error);
        mostrarMensaje(mensajeProductos, "No fue posible cargar los productos.", true);
    }
}

cargarMembresias();
cargarProductos();
