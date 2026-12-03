<?php
require_once("libreria.php");
date_default_timezone_set('America/Mexico_City');

session_start();
header('Content-Type: application/json; charset=utf-8');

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
$data=null;
$action=$_GET["action"] ?? "";
$comando=$_GET["comando"] ?? "";

if($action=="consulta" && $comando=="membresias")
{
    if((!isset($_SESSION["logueado"])) || 
    (!isset($_SESSION["id_usuario"])) ||
    (!isset($_SESSION["id_empleado"])))
    {
        session_unset();
        session_destroy();

        http_response_code(401);
        echo json_encode([
            "logueado" => false,
            "datos" => null,
            "mensaje"=> "Hubo un error en la session, favor de volver a inicira session",
            "redirect" => "../HTML-Code/loginView.html"
        ]);
        exit();
    }

    $id_empleado=$_SESSION["id_empleado"];

    $query="SELECT  1 AS encontrado
            FROM empleados as e
            INNER JOIN rol as r
            ON e.id_rol=r.id_rol
            AND (r.nombre_rol='Manager'
            OR r.nombre_rol='Recepcionista')
            WHERE e.id_empleado=?";

    $Puente=$conexion->prepare($query);
    $Puente->execute([$id_empleado]);

    $encontrado=$Puente->fetch(PDO::FETCH_ASSOC);
    if(!$encontrado)
    {
        http_response_code(401);
        echo json_encode([
            "logueado" => false,
            "datos" => null,
            "mensaje"=> "No tienes permisos para acceder a este modulo",
            "redirect" => "../HTML-Code/loginView.html"
        ]);
        exit();
    }

    $fechaInicio=trim($_GET["fecha_inicio"] ?? "");
    $fechaFin=trim($_GET["fecha_fin"] ?? "");

    if(($fechaInicio != "" && $fechaFin == "") || ($fechaInicio == "" && $fechaFin != ""))
    {
        salidaForzosa("error", "Debes seleccionar ambas fechas para filtrar");
    }

    if($fechaInicio != "" && $fechaFin != "")
    {
        if($fechaInicio > $fechaFin)
        {
            salidaForzosa("error", "La fecha inicial no puede ser mayor que la fecha final");
        }
    }

    try
    {
        // Si hay rango de fechas, se filtra en el ON para que sigan saliendo todas las membresias aunque tengan 0
        if($fechaInicio != "" && $fechaFin != "")
        {
            $desde=$fechaInicio . " 00:00:00";
            $hasta=$fechaFin . " 23:59:59";
            $query1="SELECT m.id_membresia,
                            m.nombre_tipo,
                            COUNT(
                                CASE
                                    WHEN (mc.id_venta IS NOT NULL AND LOWER(v.estado) = 'completada')
                                      OR (mc.id_venta IS NULL AND LOWER(mc.estado) = 'activo')
                                    THEN mc.id_membresia_cliente
                                END
                            ) AS cantidad
                     FROM membresia AS m
                     LEFT JOIN membresia_cliente AS mc
                     ON m.id_membresia=mc.id_membresia
                     AND mc.fecha_inicio>=?
                     AND mc.fecha_inicio<=?
                     LEFT JOIN venta AS v
                     ON mc.id_venta=v.id_venta
                     GROUP BY m.id_membresia, m.nombre_tipo
                     ORDER BY cantidad DESC, m.id_membresia ASC";
            $Puente=$conexion->prepare($query1);
            $Puente->execute([$desde, $hasta]);
        }
        else
        {
            $query1="SELECT m.id_membresia,
                            m.nombre_tipo,
                            COUNT(
                                CASE
                                    WHEN (mc.id_venta IS NOT NULL AND LOWER(v.estado) = 'completada')
                                      OR (mc.id_venta IS NULL AND LOWER(mc.estado) = 'activo')
                                    THEN mc.id_membresia_cliente
                                END
                            ) AS cantidad
                     FROM membresia AS m
                     LEFT JOIN membresia_cliente AS mc
                     ON m.id_membresia=mc.id_membresia
                     LEFT JOIN venta AS v
                     ON mc.id_venta=v.id_venta
                     GROUP BY m.id_membresia, m.nombre_tipo
                     ORDER BY cantidad DESC, m.id_membresia ASC";
            $Puente=$conexion->prepare($query1);
            $Puente->execute();
        }

        $membresias=$Puente->fetchAll(PDO::FETCH_ASSOC);

        $totalClientes=0;
        foreach($membresias as $fila)
        {
            $totalClientes=$totalClientes + (int)$fila["cantidad"];
        }

        $porTipo=[];
        foreach($membresias as $fila)
        {
            $cantidad=(int)$fila["cantidad"];
            $porcentaje=0;
            if($totalClientes > 0)
            {
                $porcentaje=round(($cantidad * 100) / $totalClientes, 1);
            }

            $porTipo[]=[
                "id_membresia" => $fila["id_membresia"],
                "nombre_tipo" => $fila["nombre_tipo"],
                "cantidad" => $cantidad,
                "porcentaje" => $porcentaje
            ];
        }

        // Se lee en orden cronologico para distinguir la primera membresia (nuevo) de las siguientes (renovacion)
        // Solo entran ventas completadas o membresias asignadas sin venta que esten activas
        $query2="SELECT mc.id_usuario, mc.fecha_inicio
                 FROM membresia_cliente AS mc
                 LEFT JOIN venta AS v
                 ON mc.id_venta=v.id_venta
                 WHERE (mc.id_venta IS NOT NULL AND LOWER(v.estado) = 'completada')
                    OR (mc.id_venta IS NULL AND LOWER(mc.estado) = 'activo')
                 ORDER BY mc.fecha_inicio ASC";
        $Puente=$conexion->prepare($query2);
        $Puente->execute();
        $registros=$Puente->fetchAll(PDO::FETCH_ASSOC);

        $nombresMes=[
            "01" => "Enero", "02" => "Febrero", "03" => "Marzo",
            "04" => "Abril", "05" => "Mayo", "06" => "Junio",
            "07" => "Julio", "08" => "Agosto", "09" => "Septiembre",
            "10" => "Octubre", "11" => "Noviembre", "12" => "Diciembre"
        ];
        $nombresCortos=[
            "01" => "Ene", "02" => "Feb", "03" => "Mar",
            "04" => "Abr", "05" => "May", "06" => "Jun",
            "07" => "Jul", "08" => "Ago", "09" => "Sep",
            "10" => "Oct", "11" => "Nov", "12" => "Dic"
        ];

        $clientesVistos=[];
        $meses=[];

        foreach($registros as $fila)
        {
            $idUsuario=$fila["id_usuario"];
            $fechaCompleta=$fila["fecha_inicio"];
            $fechaSoloDia=substr($fechaCompleta, 0, 10);

            $esNuevo=false;
            if(!isset($clientesVistos[$idUsuario]))
            {
                $esNuevo=true;
                $clientesVistos[$idUsuario]=true;
            }

            if($fechaInicio != "" && $fechaFin != "")
            {
                if($fechaSoloDia < $fechaInicio || $fechaSoloDia > $fechaFin)
                {
                    continue;
                }
            }

            $mesClave=substr($fechaCompleta, 0, 7);
            $anio=substr($fechaCompleta, 0, 4);
            $numMes=substr($fechaCompleta, 5, 2);

            if(!isset($meses[$mesClave]))
            {
                $nombreMes=$nombresMes[$numMes] ?? $numMes;
                $nombreCorto=$nombresCortos[$numMes] ?? $numMes;

                $meses[$mesClave]=[
                    "clave" => $mesClave,
                    "mes" => $nombreMes . " " . $anio,
                    "mes_corto" => $nombreCorto . " " . $anio,
                    "nuevos" => 0,
                    "renovaciones" => 0
                ];
            }

            if($esNuevo)
            {
                $meses[$mesClave]["nuevos"]++;
            }
            else
            {
                $meses[$mesClave]["renovaciones"]++;
            }
        }

        $porMes=array_values($meses);

        $status="success";
        $mensaje="Estadisticas de membresias obtenidas";
        $data=[
            "total" => $totalClientes,
            "por_tipo" => $porTipo,
            "por_mes" => $porMes
        ];
    }
    catch(Exception $e)
    {
        salidaForzosa("error", "No se pudieron consultar las estadisticas de membresias");
    }
}

echo json_encode([
    "status" => $status,
    "mensaje" => $mensaje,
    "data" => $data
], JSON_UNESCAPED_UNICODE);
exit;
?>
