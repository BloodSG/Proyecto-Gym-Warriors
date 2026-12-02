<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once 'libreria.php';

function responderCancelacion($codigo, $estado, $mensaje, $datos = null)
{
    http_response_code($codigo);
    $respuesta = [
        'estado' => $estado,
        'mensaje' => $mensaje
    ];
    if ($datos !== null) {
        $respuesta['datos'] = $datos;
    }
    echo json_encode($respuesta, JSON_UNESCAPED_UNICODE);
    exit;
}

if (
    empty($_SESSION['logueado']) ||
    empty($_SESSION['id_empleado'])
) {
    responderCancelacion(401, false, 'Debes iniciar sesion como empleado.');
}

try {
    $conexion = conectaDB();
    $consultaPermiso = $conexion->prepare(
        "SELECT 1
         FROM empleados AS e
         INNER JOIN rol AS r ON e.id_rol = r.id_rol
         WHERE e.id_empleado = ?
           AND r.nombre_rol IN ('Manager', 'Recepcionista')
         LIMIT 1"
    );
    $consultaPermiso->execute([$_SESSION['id_empleado']]);
    if (!$consultaPermiso->fetchColumn()) {
        responderCancelacion(403, false, 'No tienes permiso para gestionar ventas.');
    }
} catch (Throwable $error) {
    error_log('Error al validar permisos para cancelar venta: ' . $error->getMessage());
    responderCancelacion(500, false, 'No se pudieron validar los permisos.');
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    try {
        $consulta = $conexion->query(
            "SELECT
                v.id_venta,
                COALESCE(
                    NULLIF(CONCAT_WS(' ', u.nombre, u.apellido_1, u.apellido_2), ''),
                    'Venta sin cliente'
                ) AS cliente,
                COALESCE(
                    GROUP_CONCAT(
                        CASE
                            WHEN d.id_producto IS NOT NULL
                                THEN CONCAT(d.cantidad, ' x ', COALESCE(p.nombre, d.id_producto))
                            ELSE CONCAT('Membresia: ', COALESCE(m.nombre_tipo, d.id_membresia))
                        END
                        ORDER BY d.id_detalle_venta
                        SEPARATOR ', '
                    ),
                    'Sin conceptos'
                ) AS concepto,
                v.total,
                DATE_FORMAT(v.fecha_venta, '%d/%m/%Y') AS fecha,
                v.estado
             FROM venta AS v
             LEFT JOIN usuariocliente AS u ON u.id_usuario = v.id_usuario
             LEFT JOIN detalle_venta AS d ON d.id_venta = v.id_venta
             LEFT JOIN producto AS p ON p.id_producto = d.id_producto
             LEFT JOIN membresia AS m ON m.id_membresia = d.id_membresia
             GROUP BY
                v.id_venta, u.nombre, u.apellido_1, u.apellido_2,
                v.total, v.fecha_venta, v.estado
             ORDER BY v.fecha_venta DESC"
        );
        responderCancelacion(200, true, 'Ventas obtenidas.', $consulta->fetchAll(PDO::FETCH_ASSOC));
    } catch (Throwable $error) {
        error_log('Error al consultar ventas para cancelacion: ' . $error->getMessage());
        responderCancelacion(500, false, 'No se pudieron cargar las ventas.');
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responderCancelacion(405, false, 'Metodo no permitido.');
}

$datos = json_decode(file_get_contents('php://input'), true);
$idVenta = trim((string)($datos['id_venta'] ?? ''));
$motivo = trim((string)($datos['motivo'] ?? ''));

if ($idVenta === '' || $motivo === '') {
    responderCancelacion(400, false, 'Falta el folio o el motivo de cancelacion.');
}

if (strlen($motivo) > 500) {
    responderCancelacion(400, false, 'El motivo no puede superar 500 caracteres.');
}

try {
    $conexion->beginTransaction();

    $consultaVenta = $conexion->prepare(
        'SELECT estado FROM venta WHERE id_venta = ? FOR UPDATE'
    );
    $consultaVenta->execute([$idVenta]);
    $venta = $consultaVenta->fetch(PDO::FETCH_ASSOC);

    if (!$venta) {
        $conexion->rollBack();
        responderCancelacion(404, false, 'No se encontro la venta.');
    }

    $estadoVenta = strtolower((string)$venta['estado']);
    if ($estadoVenta === 'cancelada') {
        $conexion->rollBack();
        responderCancelacion(409, false, 'La venta ya esta cancelada.');
    }
    if (!in_array($estadoVenta, ['completada', 'pendiente'], true)) {
        $conexion->rollBack();
        responderCancelacion(409, false, 'El estado actual de la venta no permite cancelarla.');
    }

    $consultaProductos = $conexion->prepare(
        'SELECT id_producto, SUM(cantidad) AS cantidad
         FROM detalle_venta
         WHERE id_venta = ? AND id_producto IS NOT NULL
         GROUP BY id_producto'
    );
    $consultaProductos->execute([$idVenta]);
    $productos = $consultaProductos->fetchAll(PDO::FETCH_ASSOC);
    $actualizarStock = $conexion->prepare(
        'UPDATE producto SET stock = stock + ? WHERE id_producto = ?'
    );
    foreach ($productos as $producto) {
        $actualizarStock->execute([
            (int)$producto['cantidad'],
            $producto['id_producto']
        ]);
        if ($actualizarStock->rowCount() !== 1) {
            throw new RuntimeException('No se pudo restaurar el stock de un producto.');
        }
    }

    $desactivarMembresias = $conexion->prepare(
        "UPDATE membresia_cliente AS mc
         INNER JOIN detalle_venta AS d
             ON d.id_venta = mc.id_venta
             AND d.id_membresia = mc.id_membresia
         SET mc.estado = 'inactivo'
         WHERE d.id_venta = ?
           AND d.id_membresia IS NOT NULL
           AND mc.estado <> 'inactivo'"
    );
    $desactivarMembresias->execute([$idVenta]);
    $membresiasDesactivadas = $desactivarMembresias->rowCount() > 0;

    $cancelarPagos = $conexion->prepare(
        "UPDATE pago SET estado = 'cancelada' WHERE id_venta = ?"
    );
    $cancelarPagos->execute([$idVenta]);

    $fechaCancelacion = new DateTimeImmutable(
        'now',
        new DateTimeZone('America/Mexico_City')
    );
    $cancelarVenta = $conexion->prepare(
        "UPDATE venta
         SET estado = 'cancelada',
             motivo_cancelacion = ?,
             fecha_cancelacion = ?,
             cancelado_por = ?
         WHERE id_venta = ?"
    );
    $cancelarVenta->execute([
        $motivo,
        $fechaCancelacion->format('Y-m-d H:i:s'),
        $_SESSION['id_empleado'],
        $idVenta
    ]);

    $conexion->commit();
    $mensaje = $membresiasDesactivadas
        ? 'Venta cancelada. Se restauro el stock y se inactivo la membresia de esa venta.'
        : 'Venta cancelada. Se restauro el stock.';
    responderCancelacion(200, true, $mensaje);
} catch (Throwable $error) {
    if (isset($conexion) && $conexion->inTransaction()) {
        $conexion->rollBack();
    }
    error_log('Error al cancelar venta ' . $idVenta . ': ' . $error->getMessage());
    responderCancelacion(500, false, 'No se pudo cancelar la venta; no se aplicaron cambios.');
}
