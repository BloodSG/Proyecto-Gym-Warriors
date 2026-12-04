<?php
require_once __DIR__ . '/libreria.php';

// Todas las respuestas de este archivo se consumen como JSON desde JavaScript.
header('Content-Type: application/json; charset=utf-8');

//Inicia la sesion para identificar al usuario
session_start();

//Verifica que el usuario haya iniciado sesion
if (empty($_SESSION['logueado']) || empty($_SESSION['id_usuario'])) {
    //Redirige al login cuando se solicita la página desde el navegador osea no lo va dejar entrar a menos de q haya iniciado sesion xd
    if (strpos($_SERVER['HTTP_ACCEPT'] ?? '', 'text/html') !== false) {
        echo '<script>
            alert("Debes iniciar sesión para consultar tu rutina.");
            window.location.href = "../HTML-Code/loginView.html";
        </script>';
        exit;
    }

    //Devuelve un error cuando la solicitud es de tipo API
    header('Content-Type: application/json; charset=utf-8');
    http_response_code(401);
    echo json_encode([
        "status" => "error",
        "mensaje" => "Debes iniciar sesión para continuar."
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

function salidaForzosa(string $status, string $mensaje)
{
    echo json_encode([
        "status" => $status,
        "mensaje" => $mensaje
        ], JSON_UNESCAPED_UNICODE);
        exit;
}

try 
{
    $conexion=conectaDB();
}
catch (Exception $e)
{
    echo json_encode([
        "status" => "error",
        "mensaje" => "error al conectar a base de datos"
        ], JSON_UNESCAPED_UNICODE);
        exit;
}

$mensaje="No se ha validado nada";
$status="error";
$data="";

if (($_GET['action'] ?? '') === 'cargar' && ($_GET['comando'] ?? '') === 'semana')
{
        if (isset($_GET['dia']))
        {   
            //Convierte el dia recibido desde la vista al formato de la base de datos
            $dias = [
                'lunes' => 'lunes',
                'martes' => 'martes',
                'miercoles' => 'miercoles',
                'miércoles' => 'miercoles',
                'jueves' => 'jueves',
                'viernes' => 'viernes',
                'sabado' => 'sabado',
                'sábado' => 'sabado',
                'domingo' => 'domingo'
            ];
            $dia = $dias[mb_strtolower(trim($_GET['dia']), 'UTF-8')] ?? null;
            //Obtiene el usuario actual desde la sesion
            $usuario=$_SESSION['id_usuario'];
            if ($dia === null)
                {
                    $mensaje="EL dia no es valido";
                    $status="error";
                    salidaForzosa($status,$mensaje);
                }

            // Busca solo la rutina del usuario que inició sesión.
            $query="SELECT DISTINCT rutina.id_rutina,rutina.nombre_rutina
                    FROM rutinas as rutina
                    INNER JOIN detalle_rutinas as detalle
                    ON rutina.id_rutina=detalle.id_rutina
                    AND REPLACE(REPLACE(REPLACE(LOWER(detalle.dia_semana), 'á', 'a'), 'í', 'i'), 'é', 'e')=?
                    INNER JOIN asignacion_rutinas as asignacion
                    ON rutina.id_rutina=asignacion.id_rutina
                    WHERE asignacion.id_usuario=?
                    AND LOWER(asignacion.estatus)='activa'
                    AND DATE(asignacion.fecha_inicio)<=CURDATE()
                    AND (asignacion.fecha_fin IS NULL OR DATE(asignacion.fecha_fin)>=CURDATE())";

            //Filtra la rutina por el usuario actual
            $Puente=$conexion->prepare($query);
            $Puente->execute([$dia,$usuario]);
            $data=$Puente->fetch(PDO::FETCH_ASSOC);
            if(empty($data))
            {
                $status="Not Data";
                $mensaje="No hay rutinas para el día seleccionado";
                salidaForzosa($status,$mensaje);
            }
            $status="success";
            $mensaje="rutina del dia encontrada";
            
        }
}
elseif (($_GET['action'] ?? '') === 'cargar' && ($_GET['comando'] ?? '') === 'lista')
{
    if(isset($_GET["id"]) && isset($_GET["dia"]))
    {
        $id_rutina=$_GET["id"];
        $dia=mb_strtolower(trim($_GET["dia"]), 'UTF-8');

        $query="SELECT d.id_detalle_rutina AS id_ejercicio,
                        d.nombre_ejercicio,
                        d.series,
                        d.repeticiones,
                        d.peso_sugerido,
                        d.tiempo_descanso,
                        d.video_url,
                        d.imagen_url,
                        d.orden
                FROM detalle_rutinas AS d
                INNER JOIN asignacion_rutinas AS a
                ON a.id_rutina=d.id_rutina
                WHERE d.id_rutina=? 
                AND LOWER(d.dia_semana)=?
                AND a.id_usuario=?
                AND LOWER(a.estatus)='activa'
                AND DATE(a.fecha_inicio)<=CURDATE()
                AND (a.fecha_fin IS NULL OR DATE(a.fecha_fin)>=CURDATE())
                ORDER BY d.orden ASC";
        $Puente=$conexion->prepare($query);
        $Puente->execute([$id_rutina, $dia, $_SESSION['id_usuario']]);
        $data=$Puente->fetchAll(PDO::FETCH_ASSOC);

        if(empty($data))
        {
            $status="Not Data";
            $mensaje="No hay ejercicios para esta rutina";
            salidaForzosa($status,$mensaje);
        }
        $status="success";
        $mensaje="ejercicios listados corrctamente";
    }
}
elseif (($_GET['action'] ?? '') === 'cargar' && ($_GET['comando'] ?? '') === 'rutinas')
{
    //Lista el historial de rutinas asignadas al usuario actual
    $query = "SELECT r.id_rutina, r.nombre_rutina,
                     DATE(a.fecha_inicio) AS fecha_inicio,
                     CASE
                         WHEN a.fecha_fin IS NULL THEN 'Sin fecha'
                         WHEN CURDATE() > DATE(a.fecha_fin) THEN 'Finalizada'
                         WHEN DATEDIFF(DATE(a.fecha_fin), CURDATE()) <= 5 THEN 'Por vencer'
                         ELSE 'Activa'
                     END AS estatus
              FROM asignacion_rutinas AS a
              INNER JOIN rutinas AS r ON r.id_rutina=a.id_rutina
              WHERE a.id_usuario=?
              ORDER BY a.fecha_inicio DESC";
    $Puente = $conexion->prepare($query);
    $Puente->execute([$_SESSION['id_usuario']]);
    $data = $Puente->fetchAll(PDO::FETCH_ASSOC);
    $status = 'success';
    $mensaje = empty($data) ? 'No tienes rutinas asignadas' : 'Rutinas listadas correctamente';
}
elseif (($_GET['action'] ?? '') === 'cargar' && ($_GET['comando'] ?? '') === 'actividades')
{
    //Normaliza el dia antes de consultar las actividades
    $dias = [
        'lunes' => 'lunes', 'martes' => 'martes', 'miercoles' => 'miercoles',
        'miércoles' => 'miercoles', 'jueves' => 'jueves', 'viernes' => 'viernes',
        'sabado' => 'sabado', 'sábado' => 'sabado', 'domingo' => 'domingo'
    ];
    $dia = $dias[mb_strtolower(trim($_GET['dia'] ?? ''), 'UTF-8')] ?? null;
    if ($dia === null) {
        salidaForzosa('error', 'El día no es válido');
    }

    //Obtiene los ejercicios del dia siempre limitados al usuario logueado
    $hoy = (new DateTime('now', new DateTimeZone('America/Mexico_City')))->format('Y-m-d');
    $query = "SELECT detalle.id_detalle_rutina AS id_ejercicio,
                     detalle.dia_semana, detalle.nombre_ejercicio,
                     detalle.peso_sugerido, detalle.series, detalle.repeticiones,
                     detalle.tiempo_descanso, detalle.orden,
           (actividad.id_actividad IS NOT NULL) AS realizado,
           progreso.peso_kg AS peso_cargado
              FROM detalle_rutinas AS detalle
              INNER JOIN rutinas AS rutina ON rutina.id_rutina=detalle.id_rutina
              INNER JOIN asignacion_rutinas AS asignacion
                     ON asignacion.id_rutina=rutina.id_rutina
              LEFT JOIN actividad_realizada AS actividad
                     ON actividad.id_detalle_rutina=detalle.id_detalle_rutina
                    AND actividad.id_usuario=? AND actividad.fecha=?
              LEFT JOIN progreso_ejercicios AS progreso
                     ON progreso.id_progreso = (
                         SELECT MAX(p.id_progreso)
                         FROM progreso_ejercicios AS p
                         WHERE p.id_usuario=asignacion.id_usuario
                           AND p.id_detalle_rutina=detalle.id_detalle_rutina
                           AND DATE(p.fecha_registro)=?
                     )
              WHERE asignacion.id_usuario=?
                AND LOWER(asignacion.estatus)='activa'
                AND DATE(asignacion.fecha_inicio)<=CURDATE()
                AND (asignacion.fecha_fin IS NULL OR DATE(asignacion.fecha_fin)>=CURDATE())
                AND REPLACE(REPLACE(REPLACE(LOWER(detalle.dia_semana), 'á', 'a'), 'í', 'i'), 'é', 'e')=?
              ORDER BY detalle.orden ASC";
    $Puente = $conexion->prepare($query);
    $Puente->execute([$_SESSION['id_usuario'], $hoy, $hoy, $_SESSION['id_usuario'], $dia]);
    $data = $Puente->fetchAll(PDO::FETCH_ASSOC);
    $status = 'success';
    $mensaje = empty($data) ? 'No hay actividades para el día seleccionado' : 'Actividades listadas correctamente';
}




echo json_encode([
    "status" => $status,
    "mensaje" => $mensaje,
    "data" => $data
    ], JSON_UNESCAPED_UNICODE);
exit;
?>
