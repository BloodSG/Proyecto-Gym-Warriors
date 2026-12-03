<?php
require_once "libreria.php";
 
header('Content-Type: application/json; charset=utf-8');
date_default_timezone_set('America/Mexico_City');
session_start();
 
// Verifica que el cliente haya iniciado sesion
if (empty($_SESSION['logueado']) || empty($_SESSION['id_usuario'])) {
    http_response_code(401);
    echo json_encode([
        "status" => "error",
        "mensaje" => "Debes iniciar sesión para continuar.",
        "data" => []
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
 
function salidaForzosa(string $status, string $mensaje)
{
    echo json_encode([
        "status" => $status,
        "mensaje" => $mensaje,
        "data" => []
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
 
try
{
    $conexion = conectaDB();
}
catch (Exception $e)
{
    salidaForzosa("error", "error al conectar a base de datos");
}
 
$usuario = $_SESSION['id_usuario'];
$accion = $_GET['action'] ?? $_POST['action'] ?? '';
$hoy = date('Y-m-d');
 
$status = "error";
$mensaje = "No se ha validado nada";
$data = [];
 
try
{
    if ($accion === 'guardar')
    {
        // Convierte el dia al formato de la base de datos
        $dias = [
            'lunes' => 'lunes', 'martes' => 'martes', 'miercoles' => 'miercoles',
            'miércoles' => 'miercoles', 'jueves' => 'jueves', 'viernes' => 'viernes',
            'sabado' => 'sabado', 'sábado' => 'sabado', 'domingo' => 'domingo'
        ];
        $dia_recibido = $_POST['dia'] ?? '';
        $dia = $dias[mb_strtolower(trim($dia_recibido), 'UTF-8')] ?? null;
 
        if ($dia === null)
        {
            salidaForzosa("error", "El día no es válido");
        }
 
        // Ejercicios que el cliente marco
        $marcados = $_POST['realizados'] ?? [];
        if (!is_array($marcados))
        {
            $marcados = [];
        }
        $pesos = $_POST['pesos'] ?? [];
        if (!is_array($pesos))
        {
            salidaForzosa("error", "Los pesos enviados no son válidos");
        }
 
        // Ejercicios de la rutina del cliente en ese dia
        $query = "SELECT DISTINCT detalle.id_detalle_rutina,
                                  detalle.id_rutina,
                                  detalle.nombre_ejercicio,
                                  detalle.dia_semana
                  FROM detalle_rutinas AS detalle
                  INNER JOIN rutinas AS rutina ON rutina.id_rutina = detalle.id_rutina
                  INNER JOIN asignacion_rutinas AS asignacion
                          ON asignacion.id_rutina = rutina.id_rutina
                  WHERE asignacion.id_usuario = ?
                    AND LOWER(asignacion.estatus) = 'activa'
                    AND DATE(asignacion.fecha_inicio) <= CURDATE()
                    AND (asignacion.fecha_fin IS NULL OR DATE(asignacion.fecha_fin) >= CURDATE())
                    AND REPLACE(REPLACE(REPLACE(LOWER(detalle.dia_semana), 'á', 'a'), 'í', 'i'), 'é', 'e') = ?";
        $Puente = $conexion->prepare($query);
        $Puente->execute([$usuario, $dia]);
        $ejercicios = $Puente->fetchAll(PDO::FETCH_ASSOC);
 
        if (empty($ejercicios))
        {
            salidaForzosa("error", "No hay actividades para este día");
        }

        $pesosPorEjercicio = [];
        foreach ($ejercicios as $ejercicio)
        {
            $idEjercicio = $ejercicio['id_detalle_rutina'];
            $valorPeso = $pesos[$idEjercicio] ?? '';
            if (!is_scalar($valorPeso) || trim((string)$valorPeso) === '')
            {
                salidaForzosa("error", "Ingresa el peso cargado de todas las actividades.");
            }

            $pesoTexto = trim((string)$valorPeso);
            if (!is_numeric($pesoTexto) || (float)$pesoTexto < 0 || (float)$pesoTexto > 300)
            {
                salidaForzosa("error", "Ingresa un peso válido entre 0 y 300 kg.");
            }

            $pesosPorEjercicio[$idEjercicio] = number_format((float)$pesoTexto, 2, '.', '');
        }
 
        $guardar = $conexion->prepare("INSERT IGNORE INTO actividad_realizada
                                       (id_usuario, id_detalle_rutina, fecha)
                                       VALUES (?, ?, ?)");
        $quitar = $conexion->prepare("DELETE FROM actividad_realizada
                                      WHERE id_usuario = ? AND id_detalle_rutina = ? AND fecha = ?");
        $buscarProgreso = $conexion->prepare("SELECT id_progreso
                                              FROM progreso_ejercicios
                                              WHERE id_usuario = ?
                                                AND id_detalle_rutina = ?
                                                AND DATE(fecha_registro) = ?
                                              ORDER BY id_progreso DESC
                                              LIMIT 1");
        $actualizarProgreso = $conexion->prepare("UPDATE progreso_ejercicios
                                                  SET peso_kg = ?
                                                  WHERE id_progreso = ? AND id_usuario = ?");
        $insertarProgreso = $conexion->prepare("INSERT INTO progreso_ejercicios
                                               (id_usuario, id_rutina, id_detalle_rutina,
                                                nombre_ejercicio, dia_semana, peso_kg, fecha_registro)
                                               VALUES (?, ?, ?, ?, ?, ?, ?)");
        $conexion->beginTransaction();
 
        $marcadosTexto = array_map('strval', $marcados);

        foreach ($ejercicios as $ejercicio)
        {
            $idEjercicio = $ejercicio['id_detalle_rutina'];
            $pesoCargado = $pesosPorEjercicio[$idEjercicio];

            if (in_array((string)$idEjercicio, $marcadosTexto, true))
            {
                $guardar->execute([$usuario, $idEjercicio, $hoy]);
            }
            else
            {
                $quitar->execute([$usuario, $idEjercicio, $hoy]);
            }

            $buscarProgreso->execute([$usuario, $idEjercicio, $hoy]);
            $idProgreso = $buscarProgreso->fetchColumn();

            if ($idProgreso)
            {
                $actualizarProgreso->execute([
                    $pesoCargado,
                    $idProgreso,
                    $usuario
                ]);
            }
            else
            {
                $insertarProgreso->execute([
                    $usuario,
                    $ejercicio['id_rutina'],
                    $idEjercicio,
                    $ejercicio['nombre_ejercicio'],
                    $ejercicio['dia_semana'],
                    $pesoCargado,
                    date('Y-m-d H:i:s')
                ]);
            }
        }
 
        $conexion->commit();
 
        $status = "success";
        $mensaje = "Avances guardados correctamente";
    }
    elseif ($accion === 'historial')
    {
        // completados = ejercicios marcados ese dia, total = ejercicios del dia en la rutina
        $query = "SELECT actividad.fecha,
                         rutina.nombre_rutina,
                         detalle.dia_semana,
                         COUNT(*) AS completados,
                         (SELECT COUNT(*)
                          FROM detalle_rutinas AS todos
                          WHERE todos.id_rutina = rutina.id_rutina
                            AND todos.dia_semana = detalle.dia_semana) AS total
                  FROM actividad_realizada AS actividad
                  INNER JOIN detalle_rutinas AS detalle ON detalle.id_detalle_rutina = actividad.id_detalle_rutina
                  INNER JOIN rutinas AS rutina ON rutina.id_rutina = detalle.id_rutina
                  WHERE actividad.id_usuario = ?
                  GROUP BY actividad.fecha, rutina.id_rutina, rutina.nombre_rutina, detalle.dia_semana
                  ORDER BY actividad.fecha DESC
                  LIMIT 30";
        $Puente = $conexion->prepare($query);
        $Puente->execute([$usuario]);
        $data = $Puente->fetchAll(PDO::FETCH_ASSOC);
 
        $status = "success";
        $mensaje = empty($data) ? "Todavía no tienes actividades registradas" : "Historial cargado correctamente";
    }
    else
    {
        $mensaje = "Acción no válida";
    }
}
catch (PDOException $e)
{
    if ($conexion->inTransaction())
    {
        $conexion->rollBack();
    }
    salidaForzosa("error", "No se pudo completar la operación");
}
 
echo json_encode([
    "status" => $status,
    "mensaje" => $mensaje,
    "data" => $data
], JSON_UNESCAPED_UNICODE);
exit;

