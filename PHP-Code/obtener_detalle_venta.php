<?php
require_once("libreria.php");

header('Content-Type: application/json; charset=utf-8');

$idVenta = trim($_GET['id_venta'] ?? '');

if ($idVenta === '') {
    echo json_encode([
        "estado" => false,
        "mensaje" => "No se recibió el id_venta"
    ]);
    exit;
}

try {
    $conexion = conectaDB();

    $sqlVenta = "SELECT 
                    v.id_venta,
                    v.fecha_venta,
                    v.subtotal,
                    v.iva,
                    v.total,
                    v.metodo_pago,
                    v.estado,
                    v.id_empleado,
                    CONCAT_WS(' ', e.nombre, e.apellido_1, e.apellido_2) AS empleado
                 FROM venta v
                 LEFT JOIN empleados e ON v.id_empleado = e.id_empleado
                 WHERE v.id_venta = :id_venta
                 LIMIT 1";

    $stmtVenta = $conexion->prepare($sqlVenta);
    $stmtVenta->execute([":id_venta" => $idVenta]);
    $venta = $stmtVenta->fetch(PDO::FETCH_ASSOC);

    if (!$venta) {
        echo json_encode([
            "estado" => false,
            "mensaje" => "Venta no encontrada"
        ]);
        exit;
    }

    $sqlDetalle = "SELECT 
                      d.id_detalle_venta,
                      d.id_venta,
                      d.id_producto,
                      d.id_membresia,
                      d.cantidad,
                      d.precio_unitario,
                      d.subtotal,
                      COALESCE(p.nombre, m.nombre_tipo, d.id_producto, d.id_membresia) AS descripcion,
                      CASE 
                          WHEN d.id_producto IS NOT NULL THEN 'Producto'
                          WHEN d.id_membresia IS NOT NULL THEN 'Membresía'
                          ELSE 'Concepto'
                      END AS tipo_concepto
                   FROM detalle_venta d
                   LEFT JOIN producto p ON d.id_producto = p.id_producto
                   LEFT JOIN membresia m ON d.id_membresia = m.id_membresia
                   WHERE d.id_venta = :id_venta
                   ORDER BY d.id_detalle_venta ASC";

    $stmtDetalle = $conexion->prepare($sqlDetalle);
    $stmtDetalle->execute([":id_venta" => $idVenta]);
    $detalles = $stmtDetalle->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        "estado" => true,
        "venta" => $venta,
        "detalles" => $detalles
    ]);

} catch (PDOException $e) {
    echo json_encode([
        "estado" => false,
        "mensaje" => $e->getMessage()
    ]);
}
?>