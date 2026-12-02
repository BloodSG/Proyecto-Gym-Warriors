<?php
require_once("libreria.php");
date_default_timezone_set('America/Mexico_City');
session_start();
header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');

function responderIngresos(string $status, string $mensaje, array $datos = [], int $codigoHttp = 200)
{
    http_response_code($codigoHttp);
    echo json_encode(
        array_merge(["status" => $status, "mensaje" => $mensaje], $datos),
        JSON_UNESCAPED_UNICODE
    );
    exit;
}

function fechaValidaIngresos(string $texto)
{
    $fecha = DateTime::createFromFormat('Y-m-d', $texto);
    return $fecha !== false && $fecha->format('Y-m-d') === $texto;
}

function porcentajeIngresos(float $parte, float $total)
{
    if ($total <= 0)
    {
        return 0.0;
    }
    return round($parte * 100 / $total, 1);
}

if (empty($_SESSION["logueado"]) || ($_SESSION["tipo_usuario"] ?? "") !== "empleado")
{
    responderIngresos(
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
    error_log("Error al conectar para consultar las estadisticas de ingresos: " . $errorConexion->getMessage());
    responderIngresos("error", "No se pudieron consultar los ingresos", [], 500);
}

$fechaDesde = trim($_GET["fecha_desde"] ?? "");
$fechaHasta = trim($_GET["fecha_hasta"] ?? "");

if (($fechaDesde !== "" && $fechaHasta === "") || ($fechaDesde === "" && $fechaHasta !== ""))
{
    responderIngresos("error", "Debes seleccionar ambas fechas para filtrar", [], 400);
}
if ($fechaDesde !== "" && (!fechaValidaIngresos($fechaDesde) || !fechaValidaIngresos($fechaHasta)))
{
    responderIngresos("error", "El rango de fechas no es valido", [], 400);
}
if ($fechaDesde !== "" && $fechaDesde > $fechaHasta)
{
    responderIngresos("error", "La fecha inicial no puede ser mayor que la fecha final", [], 400);
}

$condicionFechas = "";
$parametros = [];
if ($fechaDesde !== "")
{
    $condicionFechas = " AND p.fecha_pago BETWEEN ? AND ?";
    $parametros = [$fechaDesde, $fechaHasta];
}

$consultaMetodos = "SELECT
                        COALESCE(SUM(CASE WHEN LOWER(p.metodo_pago) LIKE 'efectivo%' THEN p.monto END), 0) AS efectivo,
                        COALESCE(SUM(CASE WHEN LOWER(p.metodo_pago) LIKE 'transfer%' THEN p.monto END), 0) AS transferencia,
                        COALESCE(SUM(CASE WHEN LOWER(p.metodo_pago) LIKE 'tarjeta%' THEN p.monto END), 0) AS tarjeta,
                        COALESCE(SUM(p.monto), 0) AS total
                    FROM pago AS p
                    WHERE p.estado = 'completada'" . $condicionFechas;

$consultaOrigen = "SELECT
                        COALESCE(SUM(CASE WHEN d.id_membresia IS NOT NULL THEN d.cantidad * d.precio_unitario ELSE 0 END), 0) AS membresias,
                        COALESCE(SUM(CASE WHEN d.id_producto IS NOT NULL THEN d.cantidad * d.precio_unitario ELSE 0 END), 0) AS ventas
                   FROM pago AS p
                   JOIN detalle_venta AS d ON d.id_venta = p.id_venta
                   WHERE p.estado = 'completada'" . $condicionFechas;

$consultaMeses = "SELECT
                        SUBSTR(p.fecha_pago, 1, 7) AS mes,
                        COALESCE(SUM(CASE WHEN d.id_membresia IS NOT NULL THEN d.cantidad * d.precio_unitario ELSE 0 END), 0) AS membresias,
                        COALESCE(SUM(CASE WHEN d.id_producto IS NOT NULL THEN d.cantidad * d.precio_unitario ELSE 0 END), 0) AS ventas
                  FROM pago AS p
                  JOIN detalle_venta AS d ON d.id_venta = p.id_venta
                  WHERE p.estado = 'completada'" . $condicionFechas . "
                  GROUP BY SUBSTR(p.fecha_pago, 1, 7)
                  ORDER BY mes";

try
{
    $puente = $conexion->prepare($consultaMetodos);
    $puente->execute($parametros);
    $metodos = $puente->fetch(PDO::FETCH_ASSOC);

    $puente = $conexion->prepare($consultaOrigen);
    $puente->execute($parametros);
    $origen = $puente->fetch(PDO::FETCH_ASSOC);

    $puente = $conexion->prepare($consultaMeses);
    $puente->execute($parametros);
    $filasMeses = $puente->fetchAll(PDO::FETCH_ASSOC);
}
catch (PDOException $errorConsulta)
{
    error_log("Error al consultar las estadisticas de ingresos: " . $errorConsulta->getMessage());
    responderIngresos("error", "No se pudieron cargar los ingresos", [], 500);
}

$totalIngresos = round((float)$metodos["total"], 2);
$efectivo = round((float)$metodos["efectivo"], 2);
$transferencia = round((float)$metodos["transferencia"], 2);
$tarjeta = round((float)$metodos["tarjeta"], 2);

$montoMembresias = round((float)$origen["membresias"], 2);
$montoVentas = round((float)$origen["ventas"], 2);
$totalOrigen = $montoMembresias + $montoVentas;

$porMes = [];
foreach ($filasMeses as $filaMes)
{
    $membresiasMes = round((float)$filaMes["membresias"], 2);
    $ventasMes = round((float)$filaMes["ventas"], 2);
    $porMes[] = [
        "mes" => $filaMes["mes"],
        "membresias" => $membresiasMes,
        "ventas" => $ventasMes,
        "total" => round($membresiasMes + $ventasMes, 2)
    ];
}

responderIngresos("success", "", [
    "hay_datos" => $totalIngresos > 0,
    "total" => $totalIngresos,
    "por_metodo" => [
        "efectivo" => ["monto" => $efectivo, "porcentaje" => porcentajeIngresos($efectivo, $totalIngresos)],
        "transferencia" => ["monto" => $transferencia, "porcentaje" => porcentajeIngresos($transferencia, $totalIngresos)],
        "tarjeta" => ["monto" => $tarjeta, "porcentaje" => porcentajeIngresos($tarjeta, $totalIngresos)]
    ],
    "por_origen" => [
        "membresias" => ["monto" => $montoMembresias, "porcentaje" => porcentajeIngresos($montoMembresias, $totalOrigen)],
        "ventas" => ["monto" => $montoVentas, "porcentaje" => porcentajeIngresos($montoVentas, $totalOrigen)]
    ],
    "por_mes" => $porMes
]);