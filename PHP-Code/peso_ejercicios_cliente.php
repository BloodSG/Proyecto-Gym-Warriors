<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');
require_once("libreria.php");

if (empty($_SESSION["logueado"])) {
    http_response_code(401);
    echo json_encode([
        "status" => "error",
        "mensaje" => "Debes iniciar sesión para consultar el progreso."
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$modoCliente = ($_SESSION["tipo_usuario"] ?? "") === "Cliente"
    && !empty($_SESSION["id_usuario"]);
$modoAdmin = !empty($_SESSION["id_empleado"])
    && isset($_GET["id_usuario"])
    && is_string($_GET["id_usuario"])
    && trim($_GET["id_usuario"]) !== "";

if (!$modoCliente && !$modoAdmin) {
    http_response_code(401);
    echo json_encode([
        "status" => "error",
        "mensaje" => "No tienes permisos para consultar este progreso."
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

date_default_timezone_set('America/Mexico_City');

function soloFechaSinHora(string $fechaTexto): string
{
    $limpia = trim($fechaTexto);
    if (preg_match('/^(\d{4}-\d{2}-\d{2})/', $limpia, $m)) {
        $dt = DateTime::createFromFormat('Y-m-d', $m[1]);
        return $dt ? $dt->format('d/m/Y') : $m[1];
    }
    if (preg_match('/^(\d{2}\/\d{2}\/\d{2,4})/', $limpia, $m)) {
        return $m[1];
    }
    return $limpia;
}

function formatearFechaCorta(string $fechaTexto, ?DateTime $dt): string
{
    if ($dt) {
        return $dt->format('d/m/y');
    }
    return soloFechaSinHora($fechaTexto);
}

try {
    $conexion = conectaDB();

    if ($modoCliente) {
        $idUsuario = trim((string)$_SESSION["id_usuario"]);
    } else {
        $consultaPermisos = $conexion->prepare(
            "SELECT 1
             FROM empleados AS e
             INNER JOIN rol AS r ON e.id_rol = r.id_rol
             WHERE e.id_empleado = ?
               AND r.nombre_rol IN ('Manager', 'Recepcionista')
             LIMIT 1"
        );
        $consultaPermisos->execute([$_SESSION["id_empleado"]]);
        if (!$consultaPermisos->fetchColumn()) {
            http_response_code(403);
            echo json_encode([
                "status" => "error",
                "mensaje" => "No tienes permisos para consultar el progreso de este cliente."
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $idUsuario = trim($_GET["id_usuario"]);
    }

    $sql = "SELECT
                id_progreso,
                fecha_registro,
                nombre_ejercicio,
                dia_semana,
                peso_kg,
                COALESCE(
                    STR_TO_DATE(SUBSTRING_INDEX(TRIM(fecha_registro), ' ', 1), '%d/%m/%Y'),
                    STR_TO_DATE(SUBSTRING_INDEX(TRIM(fecha_registro), ' ', 1), '%Y-%m-%d'),
                    STR_TO_DATE(SUBSTRING_INDEX(TRIM(fecha_registro), ' ', 1), '%d/%m/%y')
                ) AS fecha_real
            FROM progreso_ejercicios
            WHERE id_usuario = :id_usuario
            ORDER BY fecha_real ASC, id_progreso ASC";

    $stmt = $conexion->prepare($sql);
    $stmt->execute([":id_usuario" => $idUsuario]);
    $filas = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $ejerciciosDetectados = [];
    $fechasAgrupadas = [];

    foreach ($filas as $fila) {
        $ejercicio = trim((string)($fila["nombre_ejercicio"] ?? "Ejercicio"));
        $peso = round((float)($fila["peso_kg"] ?? 0), 2);
        $fechaTexto = trim((string)($fila["fecha_registro"] ?? ""));
        $fechaSinHora = soloFechaSinHora($fechaTexto);
        $dt = !empty($fila["fecha_real"]) ? DateTime::createFromFormat('Y-m-d', $fila["fecha_real"]) : null;

        $claveFecha = $dt ? $dt->format('Y-m-d') : $fechaSinHora;
        $etiquetaFecha = formatearFechaCorta($fechaTexto, $dt);
        $fechaCompleta = $dt ? $dt->format('d/m/Y') : $fechaSinHora;

        if (!in_array($ejercicio, $ejerciciosDetectados, true)) {
            $ejerciciosDetectados[] = $ejercicio;
        }

        if (!isset($fechasAgrupadas[$claveFecha])) {
            $fechasAgrupadas[$claveFecha] = [
                "clave" => $claveFecha,
                "etiqueta" => $etiquetaFecha,
                "fecha_completa" => $fechaCompleta,
                "ejercicios" => []
            ];
        }

        $fechasAgrupadas[$claveFecha]["ejercicios"][$ejercicio] = $peso;
    }

    echo json_encode([
        "status" => "success",
        "id_usuario" => $idUsuario,
        "ejercicios" => $ejerciciosDetectados,
        "fechas" => array_values($fechasAgrupadas)
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    echo json_encode([
        "status" => "error",
        "mensaje" => "Error al consultar el progreso por fecha: " . $e->getMessage()
    ], JSON_UNESCAPED_UNICODE);
}
