<?php
header("Content-Type: application/json; charset=utf-8");
date_default_timezone_set('America/Mexico_City');
require_once "libreria.php";

try {
    $conexion = conectaDB();
    $fechaHoy = date('Y-m-d');
    $consulta = $conexion->prepare("
        SELECT
            COALESCE(SUM(CASE WHEN LOWER(v.metodo_pago) LIKE 'efectivo%' THEN v.total ELSE 0 END), 0) AS efectivo,
            COALESCE(SUM(CASE WHEN LOWER(v.metodo_pago) LIKE 'transfer%' THEN v.total ELSE 0 END), 0) AS transferencias,
            COALESCE(SUM(CASE WHEN LOWER(v.metodo_pago) LIKE 'tarjeta%' THEN v.total ELSE 0 END), 0) AS tarjeta,
            COALESCE(SUM(v.total), 0) AS total
        FROM venta AS v
        -- fecha_venta ya se guarda en hora de Mexico (ver SET time_zone en libreria.php)
        WHERE DATE(v.fecha_venta) = :fecha
          AND LOWER(v.estado) = 'completada'
    ");
    $consulta->execute([':fecha' => $fechaHoy]);

    $resumen = $consulta->fetch(PDO::FETCH_ASSOC);
    $resumen['fecha'] = $fechaHoy;
    $resumen['efectivo'] = (float) $resumen['efectivo'];
    $resumen['transferencias'] = (float) $resumen['transferencias'];
    $resumen['tarjeta'] = (float) $resumen['tarjeta'];
    $resumen['total'] = (float) $resumen['total'];

    echo json_encode($resumen);
} catch (PDOException $e) {
    error_log("Error al consultar el resumen de caja: " . $e->getMessage());
    http_response_code(500);
    echo json_encode([
        "estado" => "error",
        "mensaje" => "No se pudo cargar el resumen de ventas."
    ]);
}
?>