<?php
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

if (!isset($_GET["id_usuario"], $_GET["medida"])
    || !is_string($_GET["id_usuario"])
    || !is_string($_GET["medida"])) {
    responderError(400, "Se requiere un cliente y una medida.");
}

$idUsuario = trim($_GET["id_usuario"]);
$medida = trim($_GET["medida"]);

if ($idUsuario === "" || $medida === "") {
    responderError(400, "Se requiere un cliente y una medida.");
}

$campos = [
    "peso" => ["peso"],
    "grasa_corporal" => ["porcentaje_grasa"],
    "musculo" => ["porcentaje_musculo"],
    "cintura" => ["cintura"],
    "cadera" => ["cadera"],
    "pecho" => ["pecho"],
    "brazo" => ["brazo"],
    "espalda" => ["espalda"],
    "abdomen" => ["abdomen"],
    "pierna" => ["pierna"],
    "gluteo" => ["gluteo"],
    "pantorrilla" => ["pantorrilla"],
    "imb" => ["imb", "imd", "imc"],
    "grasa_visceral" => ["grasa_visceral", "grasa_bisceral", "bceral", "visceral"]
];

if (!isset($campos[$medida])) {
    responderError(400, "La medida solicitada no es válida.");
}

try {
    $conexion = conectaDB();
    $consulta = $conexion->prepare(
        "SELECT * FROM medida_corporal
         WHERE id_usuario = ?
         ORDER BY fecha_registro ASC, id_medida ASC"
    );
    $consulta->execute([$idUsuario]);
    $registros = $consulta->fetchAll(PDO::FETCH_ASSOC);

    $columna = null;
    if (count($registros) > 0) {
        foreach ($campos[$medida] as $posibleColumna) {
            if (array_key_exists($posibleColumna, $registros[0])) {
                $columna = $posibleColumna;
                break;
            }
        }

        if ($columna === null) {
            responderError(422, "La medida no está disponible en la base de datos.");
        }
    }

    $datos = [];
    foreach ($registros as $registro) {
        $valor = $columna !== null ? $registro[$columna] : null;
        $datos[] = [
            "fecha_registro" => $registro["fecha_registro"],
            "valor" => is_numeric($valor) ? (float)$valor : null
        ];
    }

    echo json_encode([
        "status" => "success",
        "datos" => $datos
    ], JSON_UNESCAPED_UNICODE);
} catch (PDOException $e) {
    error_log("Error al consultar estadísticas de medidas: " . $e->getMessage());
    responderError(500, "No fue posible consultar las medidas del cliente.");
}
?>
