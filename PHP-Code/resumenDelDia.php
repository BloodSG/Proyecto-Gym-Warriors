<?php
require_once "libreria.php";

header("Content-Type: application/json; charset=utf-8");
date_default_timezone_set('America/Mexico_City');

try {
    $conexion = conectaDB();
    $fechaInicio = new DateTimeImmutable('today', new DateTimeZone('America/Mexico_City'));
    $fechaFin = $fechaInicio->modify('+1 day');
    $consulta = "
        SELECT
            ? AS fecha,
            COALESCE(SUM(CASE WHEN LOWER(metodo_pago) = 'efectivo' THEN total ELSE 0 END), 0) AS efectivo,
            COALESCE(SUM(CASE WHEN LOWER(metodo_pago) = 'transferencia' THEN total ELSE 0 END), 0) AS transferencias,
            COALESCE(SUM(CASE WHEN LOWER(metodo_pago) = 'tarjeta' THEN total ELSE 0 END), 0) AS tarjeta,
            COALESCE(SUM(total), 0) AS total
        FROM venta
        WHERE fecha_venta >= ?
          AND fecha_venta < ?
          AND LOWER(estado) = 'completada'
    ";

    $sentencia = $conexion->prepare($consulta);
    $sentencia->execute([
        $fechaInicio->format('Y-m-d'),
        $fechaInicio->format('Y-m-d H:i:s'),
        $fechaFin->format('Y-m-d H:i:s')
    ]);
    $resumen = $sentencia->fetch(PDO::FETCH_ASSOC);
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