<?php
require_once 'libreria.php';
date_default_timezone_set('America/Mexico_City');
session_start();
header('Content-Type: application/json; charset=utf-8');

function responderEstadisticasRutinas($codigo, $estado, $mensaje, $datos = null)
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
    responderEstadisticasRutinas(401, false, 'Debes iniciar sesion como empleado.');
}

try {
    $conexion = conectaDB();
    $permiso = $conexion->prepare(
        "SELECT 1
         FROM empleados AS e
         INNER JOIN rol AS r ON r.id_rol = e.id_rol
         WHERE e.id_empleado = ?
           AND r.nombre_rol IN ('Manager', 'Recepcionista')
         LIMIT 1"
    );
    $permiso->execute([$_SESSION['id_empleado']]);
    if (!$permiso->fetchColumn()) {
        responderEstadisticasRutinas(403, false, 'No tienes permiso para consultar estas estadisticas.');
    }

    $hoy = (new DateTimeImmutable(
        'today',
        new DateTimeZone('America/Mexico_City')
    ))->format('Y-m-d');

    $totalClientes = (int)$conexion->query(
        'SELECT COUNT(*) FROM usuariocliente'
    )->fetchColumn();

    $consultaClientesActivos = $conexion->prepare(
        "SELECT COUNT(DISTINCT id_usuario)
         FROM asignacion_rutinas
         WHERE LOWER(estatus) = 'activa'
           AND DATE(fecha_inicio) <= ?
           AND (fecha_fin IS NULL OR fecha_fin >= ?)"
    );
    $consultaClientesActivos->execute([$hoy, $hoy]);
    $clientesConRutina = (int)$consultaClientesActivos->fetchColumn();
    $clientesSinRutina = max(0, $totalClientes - $clientesConRutina);
    $consultaAsignaciones = $conexion->prepare(
        "SELECT COUNT(*)
         FROM asignacion_rutinas
         WHERE LOWER(estatus) = 'activa'
           AND DATE(fecha_inicio) <= ?
           AND (fecha_fin IS NULL OR fecha_fin >= ?)"
    );
    $consultaAsignaciones->execute([$hoy, $hoy]);
    $totalAsignaciones = (int)$consultaAsignaciones->fetchColumn();

    $porcentajeConRutina = $totalClientes > 0
        ? round(($clientesConRutina * 100) / $totalClientes, 1)
        : 0;
    $porcentajeSinRutina = $totalClientes > 0
        ? round(($clientesSinRutina * 100) / $totalClientes, 1)
        : 0;

    $consultaRutinas = $conexion->prepare(
        "SELECT
            r.id_rutina,
            r.nombre_rutina,
            COUNT(DISTINCT d.id_detalle_rutina) AS ejercicios,
            COUNT(DISTINCT a.id_usuario) AS clientes_asignados
         FROM asignacion_rutinas AS a
         INNER JOIN rutinas AS r ON r.id_rutina = a.id_rutina
         LEFT JOIN detalle_rutinas AS d ON d.id_rutina = r.id_rutina
         WHERE LOWER(a.estatus) = 'activa'
           AND DATE(a.fecha_inicio) <= ?
           AND (a.fecha_fin IS NULL OR a.fecha_fin >= ?)
         GROUP BY r.id_rutina, r.nombre_rutina
         ORDER BY clientes_asignados DESC, r.nombre_rutina ASC"
    );
    $consultaRutinas->execute([$hoy, $hoy]);

    responderEstadisticasRutinas(200, true, 'Estadisticas de rutinas cargadas.', [
        'resumen' => [
            'total_clientes' => $totalClientes,
            'clientes_con_rutina' => $clientesConRutina,
            'clientes_sin_rutina' => $clientesSinRutina,
            'porcentaje_con_rutina' => $porcentajeConRutina,
            'porcentaje_sin_rutina' => $porcentajeSinRutina,
            'asignaciones_vigentes' => $totalAsignaciones
        ],
        'rutinas' => $consultaRutinas->fetchAll(PDO::FETCH_ASSOC)
    ]);
} catch (Throwable $error) {
    error_log('Error al consultar estadisticas de rutinas: ' . $error->getMessage());
    responderEstadisticasRutinas(500, false, 'No se pudieron cargar las estadisticas de rutinas.');
}
