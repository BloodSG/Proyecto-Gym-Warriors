<?php
require_once("libreria.php");
date_default_timezone_set('America/Mexico_City');
header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');

set_exception_handler(function (Throwable $error) {
    echo json_encode([
        "status" => "error",
        "mensaje" => "Error del servidor: " . $error->getMessage()
    ], JSON_UNESCAPED_UNICODE);
    exit;
});

function normalizarFechaSql(string $campoFecha): string
{
    // Convierte fechas guardadas como YYYY-MM-DD o DD/MM/YYYY a fecha real para comparar rangos
    return "COALESCE(
                STR_TO_DATE(TRIM(SUBSTRING_INDEX($campoFecha, ' ', 1)), '%Y-%m-%d'),
                STR_TO_DATE(TRIM(SUBSTRING_INDEX($campoFecha, ' ', 1)), '%d/%m/%Y')
            )";
}

function armarTopCinco(PDO $conexion, string $whereSql, array $parametros, string $campoOrden, string $campoDesempate): array
{
    $sql = "SELECT
                p.id_producto,
                p.nombre,
                COALESCE(SUM(dv.cantidad), 0) AS cantidad_vendida,
                COALESCE(SUM(dv.cantidad * dv.precio_unitario), 0) AS monto_total
            FROM detalle_venta AS dv
            INNER JOIN venta AS v ON v.id_venta = dv.id_venta
            INNER JOIN producto AS p ON p.id_producto = dv.id_producto
            $whereSql
            GROUP BY p.id_producto, p.nombre
            HAVING $campoOrden > 0
            ORDER BY $campoOrden DESC, $campoDesempate DESC
            LIMIT 5";

    $stmt = $conexion->prepare($sql);
    $stmt->execute($parametros);
    $filas = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $maximo = 0.0;
    foreach ($filas as $fila) {
        $valor = (float)$fila[$campoOrden];
        if ($valor > $maximo) {
            $maximo = $valor;
        }
    }

    $resultado = [];
    foreach ($filas as $fila) {
        $cantidad = (float)$fila["cantidad_vendida"];
        $monto = round((float)$fila["monto_total"], 2);
        $base = $campoOrden === "monto_total" ? $monto : $cantidad;
        $porcentaje = $maximo > 0 ? (int)round(($base / $maximo) * 100) : 0;

        $resultado[] = [
            "id_producto" => $fila["id_producto"],
            "nombre" => $fila["nombre"],
            "cantidad" => $cantidad,
            "monto" => $monto,
            "ancho" => max(5, min(100, $porcentaje))
        ];
    }

    return $resultado;
}

try {
    $conexion = conectaDB();
} catch (Exception $e) {
    echo json_encode([
        "status" => "error",
        "mensaje" => "Error al conectar a la base de datos"
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$fechaDesde = trim($_GET["fecha_desde"] ?? "");
$fechaHasta = trim($_GET["fecha_hasta"] ?? "");
$condiciones = ["LOWER(TRIM(v.estado)) <> 'cancelada'", "dv.id_producto IS NOT NULL"];
$parametros = [];

if ($fechaDesde !== "") {
    $dtDesde = DateTime::createFromFormat('Y-m-d', $fechaDesde);
    if ($dtDesde && $dtDesde->format('Y-m-d') === $fechaDesde) {
        $condiciones[] = normalizarFechaSql("v.fecha_venta") . " >= ?";
        $parametros[] = $fechaDesde;
    }
}

if ($fechaHasta !== "") {
    $dtHasta = DateTime::createFromFormat('Y-m-d', $fechaHasta);
    if ($dtHasta && $dtHasta->format('Y-m-d') === $fechaHasta) {
        $condiciones[] = normalizarFechaSql("v.fecha_venta") . " <= ?";
        $parametros[] = $fechaHasta;
    }
}

$whereSql = "WHERE " . implode(" AND ", $condiciones);

$porCantidad = armarTopCinco($conexion, $whereSql, $parametros, "cantidad_vendida", "monto_total");
$porMonto = armarTopCinco($conexion, $whereSql, $parametros, "monto_total", "cantidad_vendida");

$sqlStockBajo = "SELECT
                     p.id_producto,
                     p.nombre,
                     COALESCE(cp.nombre_categoria, 'Sin categoría') AS categoria,
                     p.stock
                 FROM producto AS p
                 LEFT JOIN categoria_producto AS cp ON cp.id_categoria = p.id_categoria
                 WHERE p.stock BETWEEN 0 AND 5
                 ORDER BY p.stock ASC, p.nombre ASC";

$stmtStock = $conexion->query($sqlStockBajo);
$productosBajos = [];
foreach ($stmtStock->fetchAll(PDO::FETCH_ASSOC) as $fila) {
    $stockNum = (int)$fila["stock"];
    $productosBajos[] = [
        "id_producto" => $fila["id_producto"],
        "nombre" => $fila["nombre"],
        "categoria" => $fila["categoria"],
        "stock" => $stockNum,
        "clase_estado" => $stockNum === 0 ? "stock-cero" : "stock-bajo"
    ];
}

echo json_encode([
    "status" => "success",
    "top_cantidad" => $porCantidad,
    "top_monto" => $porMonto,
    "bajo_inventario" => $productosBajos
], JSON_UNESCAPED_UNICODE);
?>