<?php
require_once("libreria.php");
date_default_timezone_set('America/Mexico_City');
session_start();
header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');

function responderEstadisticasCaja(string $status, string $mensaje, array $datos = [], int $codigoHttp = 200)
{
    http_response_code($codigoHttp);
    echo json_encode(
        array_merge(["status" => $status, "mensaje" => $mensaje], $datos),
        JSON_UNESCAPED_UNICODE
    );
    exit;
}

function fechaValidaEstadisticasCaja(string $texto)
{
    $fecha = DateTime::createFromFormat('Y-m-d', $texto);
    return $fecha !== false && $fecha->format('Y-m-d') === $texto;
}

if (empty($_SESSION["logueado"]) || ($_SESSION["tipo_usuario"] ?? "") !== "empleado")
{
    responderEstadisticasCaja(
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
    error_log("Error al conectar para consultar las estadisticas de caja: " . $errorConexion->getMessage());
    responderEstadisticasCaja("error", "No se pudieron consultar las estadisticas de caja", [], 500);
}

$fechaDesde = trim($_GET["fecha_desde"] ?? "");
$fechaHasta = trim($_GET["fecha_hasta"] ?? "");

if (($fechaDesde !== "" && $fechaHasta === "") || ($fechaDesde === "" && $fechaHasta !== ""))
{
    responderEstadisticasCaja("error", "Debes seleccionar ambas fechas para filtrar", [], 400);
}
if ($fechaDesde !== "" && (!fechaValidaEstadisticasCaja($fechaDesde) || !fechaValidaEstadisticasCaja($fechaHasta)))
{
    responderEstadisticasCaja("error", "El rango de fechas no es valido", [], 400);
}
if ($fechaDesde !== "" && $fechaDesde > $fechaHasta)
{
    responderEstadisticasCaja("error", "La fecha inicial no puede ser mayor que la fecha final", [], 400);
}

$filtro = "";
$parametros = [];
if ($fechaDesde !== "")
{
    $filtro = "WHERE c.fecha BETWEEN ? AND ?";
    $parametros = [$fechaDesde, $fechaHasta];
}

$consulta = "SELECT k.id_corte, c.fecha, k.efectivo_esperado, k.efectivo_contado, k.diferencia
             FROM corte_caja AS k
             JOIN caja AS c ON c.id_caja = k.id_caja
             $filtro
             ORDER BY c.fecha DESC, c.hora_apertura DESC";

try
{
    $puente = $conexion->prepare($consulta);
    $puente->execute($parametros);

    $cortes = [];
    $diferenciaTotal = 0.0;
    foreach ($puente->fetchAll(PDO::FETCH_ASSOC) as $fila)
    {
        $diferencia = round((float)$fila["diferencia"], 2);
        $diferenciaTotal += $diferencia;
        $cortes[] = [
            "id_corte" => $fila["id_corte"],
            "fecha" => $fila["fecha"],
            "efectivo_esperado" => (float)$fila["efectivo_esperado"],
            "efectivo_contado" => (float)$fila["efectivo_contado"],
            "diferencia" => $diferencia
        ];
    }

    responderEstadisticasCaja("success", "", [
        "cortes" => $cortes,
        "diferencia_total" => round($diferenciaTotal, 2)
    ]);
}
catch (PDOException $errorConsulta)
{
    error_log("Error al consultar las estadisticas de caja: " . $errorConsulta->getMessage());
    responderEstadisticasCaja("error", "No se pudieron cargar las estadisticas de caja", [], 500);
}
