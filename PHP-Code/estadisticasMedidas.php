<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

require_once 'libreria.php';

function responderError(int $codigo, string $mensaje): void
{
    http_response_code($codigo);
    echo json_encode([
        "status" => "error",
        "mensaje" => $mensaje
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if (!isset($_GET["medida"]) || !is_string($_GET["medida"])) {
    responderError(400, "Se requiere una medida.");
}

$medida = trim($_GET["medida"]);
$campos = [
    "peso" => ["nombre" => "Peso", "columnas" => ["peso"]],
    "porcentaje_grasa" => ["nombre" => "Porcentaje de grasa", "columnas" => ["porcentaje_grasa"]],
    "porcentaje_musculo" => ["nombre" => "Porcentaje de músculo", "columnas" => ["porcentaje_musculo"]],
    "cintura" => ["nombre" => "Cintura", "columnas" => ["cintura"]],
    "cadera" => ["nombre" => "Cadera", "columnas" => ["cadera"]],
    "pecho" => ["nombre" => "Pecho", "columnas" => ["pecho"]],
    "brazo" => ["nombre" => "Brazo", "columnas" => ["brazo"]],
    "espalda" => ["nombre" => "Espalda", "columnas" => ["espalda"]],
    "abdomen" => ["nombre" => "Abdomen", "columnas" => ["abdomen"]],
    "pierna" => ["nombre" => "Pierna", "columnas" => ["pierna"]],
    "gluteo" => ["nombre" => "Glúteo", "columnas" => ["gluteo"]],
    "pantorrilla" => ["nombre" => "Pantorrilla", "columnas" => ["pantorrilla"]],
    "imd" => ["nombre" => "IMD", "columnas" => ["imd", "imb", "imc"]],
    "biceral" => ["nombre" => "Grasa visceral (biceral)", "columnas" => ["biceral", "bceral", "grasa_visceral", "grasa_bisceral", "visceral"]],
    "edad" => ["nombre" => "Edad", "columnas" => ["edad"]]
];

if ($medida !== "todas" && !isset($campos[$medida])) {
    responderError(400, "La medida solicitada no es válida.");
}

$modoCliente = isset($_GET["modo"]) && $_GET["modo"] === "cliente";
if ($modoCliente) {
    if (empty($_SESSION["logueado"])
        || ($_SESSION["tipo_usuario"] ?? "") !== "Cliente"
        || empty($_SESSION["id_usuario"])) {
        responderError(401, "Debes iniciar sesión como cliente para consultar tus medidas.");
    }
    $idUsuario = trim((string)$_SESSION["id_usuario"]);
} else {
    if (empty($_SESSION["logueado"])
        || empty($_SESSION["id_empleado"])
        || !isset($_GET["id_usuario"])
        || !is_string($_GET["id_usuario"])
        || trim($_GET["id_usuario"]) === "") {
        responderError(401, "Debes iniciar sesión para consultar las medidas.");
    }
    $idUsuario = trim($_GET["id_usuario"]);
}

try {
    $conexion = conectaDB();
    if (!$modoCliente) {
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
            responderError(403, "No tienes permisos para consultar medidas de clientes.");
        }
    }

    $consulta = $conexion->prepare(
        "SELECT * FROM medida_corporal
         WHERE id_usuario = ?
         ORDER BY fecha_registro ASC, id_medida ASC"
    );
    $consulta->execute([$idUsuario]);
    $registros = $consulta->fetchAll(PDO::FETCH_ASSOC);

    $series = [];
    if (count($registros) > 0) {
        $columnasDisponibles = array_keys($registros[0]);
        $camposSolicitados = $medida === "todas"
            ? $campos
            : [$medida => $campos[$medida]];

        foreach ($camposSolicitados as $clave => $campo) {
            $columna = null;
            foreach ($campo["columnas"] as $posibleColumna) {
                if (in_array($posibleColumna, $columnasDisponibles, true)) {
                    $columna = $posibleColumna;
                    break;
                }
            }

            if ($columna === null) {
                if ($medida !== "todas") {
                    responderError(422, "La medida no está disponible en la base de datos.");
                }
                continue;
            }

            $datos = [];
            foreach ($registros as $registro) {
                $valor = $registro[$columna];
                $datos[] = [
                    "fecha_registro" => $registro["fecha_registro"],
                    "valor" => is_numeric($valor) ? (float)$valor : null
                ];
            }

            $series[] = [
                "clave" => $clave,
                "nombre" => $campo["nombre"],
                "datos" => $datos
            ];
        }
    }

    echo json_encode([
        "status" => "success",
        "series" => $series
    ], JSON_UNESCAPED_UNICODE);
} catch (PDOException $e) {
    error_log("Error al consultar estadísticas de medidas: " . $e->getMessage());
    responderError(500, "No fue posible consultar las medidas del cliente.");
}
?>
