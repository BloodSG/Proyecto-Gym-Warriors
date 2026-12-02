<?php
require_once("libreria.php");
date_default_timezone_set('America/Mexico_City');
session_start();
header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');

function responderTabla(string $status, string $mensaje, array $datos = [], int $codigoHttp = 200)
{
    http_response_code($codigoHttp);
    echo json_encode(
        array_merge(["status" => $status, "mensaje" => $mensaje], $datos),
        JSON_UNESCAPED_UNICODE
    );
    exit;
}

function fechaValidaTabla(string $texto)
{
    $fecha = DateTime::createFromFormat('Y-m-d', $texto);
    return $fecha !== false && $fecha->format('Y-m-d') === $texto;
}

function filasTabla(PDO $conexion, string $consulta, array $parametros = [])
{
    $puente = $conexion->prepare($consulta);
    $puente->execute($parametros);
    return $puente->fetchAll(PDO::FETCH_ASSOC);
}

function valorTabla(PDO $conexion, string $consulta, array $parametros = [])
{
    $puente = $conexion->prepare($consulta);
    $puente->execute($parametros);
    return (float)$puente->fetchColumn();
}

function variacionTabla(float $actual, float $anterior)
{
    if ($anterior <= 0)
    {
        return 0.0;
    }
    return round((($actual - $anterior) / $anterior) * 100, 2);
}

function filaIndicador(string $indicador, float $actual, float $anterior)
{
    return [
        "indicador" => $indicador,
        "valor" => round($actual, 2),
        "periodo_anterior" => round($anterior, 2),
        "variacion" => variacionTabla($actual, $anterior)
    ];
}

if (empty($_SESSION["logueado"]) || ($_SESSION["tipo_usuario"] ?? "") !== "empleado")
{
    responderTabla(
        "error",
        "No se encuentra logueado, favor de iniciar sesion",
        ["redirect" => "../HTML-Code/loginView.html"],
        401
    );
}

try
{
    $conexion = conectaDB();
}
catch (Exception $errorConexion)
{
    error_log("Error al conectar para consultar las estadisticas en tabla: " . $errorConexion->getMessage());
    responderTabla("error", "No se pudieron consultar las estadisticas", [], 500);
}

$fechaDesde = trim($_GET["fecha_desde"] ?? "");
$fechaHasta = trim($_GET["fecha_hasta"] ?? "");

if (($fechaDesde !== "" && $fechaHasta === "") || ($fechaDesde === "" && $fechaHasta !== ""))
{
    responderTabla("error", "Debes seleccionar ambas fechas para filtrar", [], 400);
}
if ($fechaDesde !== "" && (!fechaValidaTabla($fechaDesde) || !fechaValidaTabla($fechaHasta)))
{
    responderTabla("error", "El rango de fechas no es valido", [], 400);
}
if ($fechaDesde !== "" && $fechaDesde > $fechaHasta)
{
    responderTabla("error", "La fecha inicial no puede ser mayor que la fecha final", [], 400);
}

if ($fechaDesde === "")
{
    $fechaDesde = "1900-01-01";
    $fechaHasta = "2999-12-31";
}
$rango = [$fechaDesde, $fechaHasta];

try
{
    $hoy = new DateTimeImmutable('today');
    $inicioMes = $hoy->modify('first day of this month')->format('Y-m-d');
    $finMes = $hoy->modify('last day of this month')->format('Y-m-d');
    $inicioMesAnterior = $hoy->modify('first day of last month')->format('Y-m-d');
    $finMesAnterior = $hoy->modify('last day of last month')->format('Y-m-d');
    $hoyTexto = $hoy->format('Y-m-d');
    $enSieteDias = $hoy->modify('+7 days')->format('Y-m-d');
    $haceUnMes = $hoy->modify('-1 month')->format('Y-m-d');
    $haceUnMesMasSiete = $hoy->modify('-1 month')->modify('+7 days')->format('Y-m-d');

    $clientesActivos = valorTabla($conexion,
        "SELECT COUNT(*) FROM membresia_cliente WHERE estado = 'activo'");
    $clientesActivosAnterior = valorTabla($conexion,
        "SELECT COUNT(*) FROM membresia_cliente
         WHERE estado = 'activo' AND DATE(fecha_inicio) BETWEEN ? AND ?",
        [$inicioMesAnterior, $finMesAnterior]);

    $porVencer = valorTabla($conexion,
        "SELECT COUNT(*) FROM membresia_cliente
         WHERE estado = 'activo' AND DATE(fecha_vencimiento) BETWEEN ? AND ?",
        [$hoyTexto, $enSieteDias]);
    $porVencerAnterior = valorTabla($conexion,
        "SELECT COUNT(*) FROM membresia_cliente
         WHERE estado = 'activo' AND DATE(fecha_vencimiento) BETWEEN ? AND ?",
        [$haceUnMes, $haceUnMesMasSiete]);

    $vencidas = valorTabla($conexion,
        "SELECT COUNT(*) FROM membresia_cliente WHERE DATE(fecha_vencimiento) < ?",
        [$hoyTexto]);
    $vencidasAnterior = valorTabla($conexion,
        "SELECT COUNT(*) FROM membresia_cliente WHERE DATE(fecha_vencimiento) BETWEEN ? AND ?",
        [$haceUnMes, $hoyTexto]);

    $ingresosMes = valorTabla($conexion,
        "SELECT COALESCE(SUM(monto), 0) FROM pago WHERE DATE(fecha_pago) BETWEEN ? AND ?",
        [$inicioMes, $finMes]);
    $ingresosMesAnterior = valorTabla($conexion,
        "SELECT COALESCE(SUM(monto), 0) FROM pago WHERE DATE(fecha_pago) BETWEEN ? AND ?",
        [$inicioMesAnterior, $finMesAnterior]);

    $ventasMes = valorTabla($conexion,
        "SELECT COUNT(*) FROM venta WHERE DATE(fecha_venta) BETWEEN ? AND ?",
        [$inicioMes, $finMes]);
    $ventasMesAnterior = valorTabla($conexion,
        "SELECT COUNT(*) FROM venta WHERE DATE(fecha_venta) BETWEEN ? AND ?",
        [$inicioMesAnterior, $finMesAnterior]);

    $tablaResumen = [
        filaIndicador("Clientes activos", $clientesActivos, $clientesActivosAnterior),
        filaIndicador("Membresías por vencer", $porVencer, $porVencerAnterior),
        filaIndicador("Membresías vencidas", $vencidas, $vencidasAnterior),
        filaIndicador("Ingresos del mes", $ingresosMes, $ingresosMesAnterior),
        filaIndicador("Ventas del mes", $ventasMes, $ventasMesAnterior)
    ];

    $filasMembresias = filasTabla($conexion,
        "SELECT m.nombre_tipo AS tipo,
            COALESCE(SUM(CASE
                WHEN DATE(mc.fecha_inicio) BETWEEN ? AND ?
                AND NOT EXISTS (
                    SELECT 1 FROM membresia_cliente anterior
                    WHERE anterior.id_usuario = mc.id_usuario
                    AND anterior.fecha_inicio < mc.fecha_inicio
                ) THEN 1 ELSE 0 END), 0) AS nuevas,
            COALESCE(SUM(CASE
                WHEN DATE(mc.fecha_inicio) BETWEEN ? AND ?
                AND EXISTS (
                    SELECT 1 FROM membresia_cliente anterior
                    WHERE anterior.id_usuario = mc.id_usuario
                    AND anterior.fecha_inicio < mc.fecha_inicio
                ) THEN 1 ELSE 0 END), 0) AS renovaciones,
            COALESCE(SUM(CASE WHEN mc.estado = 'activo' THEN 1 ELSE 0 END), 0) AS activas,
            COALESCE(SUM(CASE
                WHEN DATE(mc.fecha_vencimiento) BETWEEN ? AND ? THEN 1 ELSE 0 END), 0) AS vencidas
         FROM membresia AS m
         LEFT JOIN membresia_cliente AS mc ON mc.id_membresia = m.id_membresia
         GROUP BY m.id_membresia, m.nombre_tipo
         ORDER BY m.nombre_tipo",
        array_merge($rango, $rango, $rango));
    $tablaMembresias = [];
    foreach ($filasMembresias as $fila)
    {
        $tablaMembresias[] = [
            "tipo" => $fila["tipo"],
            "nuevas" => (int)$fila["nuevas"],
            "renovaciones" => (int)$fila["renovaciones"],
            "activas" => (int)$fila["activas"],
            "vencidas" => (int)$fila["vencidas"]
        ];
    }

    $filasIngresos = filasTabla($conexion,
        "SELECT DATE(p.fecha_pago) AS fecha,
            COALESCE(SUM(CASE WHEN d.id_membresia IS NOT NULL THEN d.cantidad * d.precio_unitario ELSE 0 END), 0) AS membresias,
            COALESCE(SUM(CASE WHEN d.id_producto IS NOT NULL THEN d.cantidad * d.precio_unitario ELSE 0 END), 0) AS productos
         FROM pago AS p
         JOIN detalle_venta AS d ON d.id_venta = p.id_venta
         WHERE p.estado = 'completada' AND DATE(p.fecha_pago) BETWEEN ? AND ?
         GROUP BY DATE(p.fecha_pago)
         ORDER BY DATE(p.fecha_pago)",
        $rango);
    $tablaIngresos = [];
    foreach ($filasIngresos as $fila)
    {
        $membresiasDia = round((float)$fila["membresias"], 2);
        $productosDia = round((float)$fila["productos"], 2);
        $tablaIngresos[] = [
            "fecha" => $fila["fecha"],
            "membresias" => $membresiasDia,
            "productos" => $productosDia,
            "total" => round($membresiasDia + $productosDia, 2)
        ];
    }

    $filasVentas = filasTabla($conexion,
        "SELECT p.nombre AS producto,
            COALESCE(c.nombre_categoria, 'Sin categoria') AS categoria,
            SUM(dv.cantidad) AS unidades,
            SUM(dv.cantidad * dv.precio_unitario) AS importe
         FROM detalle_venta AS dv
         JOIN venta AS v ON v.id_venta = dv.id_venta
         JOIN producto AS p ON p.id_producto = dv.id_producto
         LEFT JOIN categoria_producto AS c ON c.id_categoria = p.id_categoria
         WHERE v.estado <> 'cancelada' AND DATE(v.fecha_venta) BETWEEN ? AND ?
         GROUP BY p.id_producto, p.nombre, c.nombre_categoria
         ORDER BY importe DESC",
        $rango);
    $tablaVentas = [];
    foreach ($filasVentas as $fila)
    {
        $tablaVentas[] = [
            "producto" => $fila["producto"],
            "categoria" => $fila["categoria"],
            "unidades" => (int)$fila["unidades"],
            "importe" => round((float)$fila["importe"], 2)
        ];
    }

    $filasRutinas = filasTabla($conexion,
        "SELECT r.nombre_rutina AS rutina,
            COUNT(*) AS asignaciones,
            COUNT(DISTINCT a.id_usuario) AS clientes,
            MIN(DATE(a.fecha_inicio)) AS desde,
            MAX(DATE(a.fecha_inicio)) AS hasta
         FROM asignacion_rutinas AS a
         JOIN rutinas AS r ON r.id_rutina = a.id_rutina
         WHERE DATE(a.fecha_inicio) BETWEEN ? AND ?
         GROUP BY r.id_rutina, r.nombre_rutina
         ORDER BY asignaciones DESC, r.nombre_rutina",
        $rango);
    $tablaRutinas = [];
    foreach ($filasRutinas as $fila)
    {
        $tablaRutinas[] = [
            "rutina" => $fila["rutina"],
            "asignaciones" => (int)$fila["asignaciones"],
            "clientes" => (int)$fila["clientes"],
            "periodo" => $fila["desde"] . " a " . $fila["hasta"]
        ];
    }

    $filasCaja = filasTabla($conexion,
        "SELECT k.id_corte, c.fecha, k.efectivo_esperado, k.efectivo_contado, k.diferencia
         FROM corte_caja AS k
         JOIN caja AS c ON c.id_caja = k.id_caja
         WHERE c.fecha BETWEEN ? AND ?
         ORDER BY c.fecha DESC, c.hora_apertura DESC",
        $rango);
    $tablaCaja = [];
    foreach ($filasCaja as $fila)
    {
        $tablaCaja[] = [
            "id_corte" => $fila["id_corte"],
            "fecha" => $fila["fecha"],
            "efectivo_esperado" => round((float)$fila["efectivo_esperado"], 2),
            "efectivo_contado" => round((float)$fila["efectivo_contado"], 2),
            "diferencia" => round((float)$fila["diferencia"], 2)
        ];
    }
}
catch (PDOException $errorConsulta)
{
    error_log("Error al consultar las estadisticas en tabla: " . $errorConsulta->getMessage());
    responderTabla("error", "No se pudieron cargar las estadisticas en tabla", [], 500);
}

responderTabla("success", "", [
    "resumen" => $tablaResumen,
    "membresias" => $tablaMembresias,
    "ingresos" => $tablaIngresos,
    "ventas" => $tablaVentas,
    "rutinas" => $tablaRutinas,
    "caja" => $tablaCaja
]);