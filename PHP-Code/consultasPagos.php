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

if($action=="subir")
{   
    if((!isset($_SESSION["logueado"])) || ($_SESSION["tipo_usuario"] !== "Cliente"))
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

    

    $conexion=conectaDB();
    $id_usuario=$_SESSION["id_usuario"];

    try
    {   
        if(!isset($_POST["id_pago"]) || $_POST["id_pago"]=="" || $_POST["id_pago"]==null)
        {   
            $status="error";
            $mensaje="No hay un pago definido";
            salidaForzosa($status,$mensaje);
        }
        $id_pago=$_POST["id_pago"];

        $conexion->beginTransaction();

        $query="SELECT  p.id_pago,
                        c.id_comprobante,
                        c.ruta_archivo
                FROM pago AS p
                INNER JOIN venta AS v
                ON p.id_venta=v.id_venta
                AND v.estado='pendiente'
                AND p.metodo_pago IN ('tarjeta', 'transferencia')
                AND v.id_usuario=?
                LEFT JOIN comprobante_pago as c
                ON c.id_pago= p.id_pago
                AND (c.estado='pendiente' OR c.estado='aprobado')
                WHERE p.estado=v.estado
                ANd p.id_pago=?";
        $Puente=$conexion->prepare($query);
        $Puente->execute([$id_usuario,$id_pago]);
        $pagodeusuario=$Puente->fetch(PDO::FETCH_ASSOC);
        
        $idComprobante=$pagodeusuario['id_comprobante'] ?? null;
        $rutaComprobanteExistente=$pagodeusuario['ruta_archivo'] ?? null;
        

        if (!$pagodeusuario || !empty($idComprobante))
        {
            $conexion->rollBack();
            http_response_code(401);
            echo json_encode([
            "status" => "error",
            "data" => null,
            "mensaje"=> "No hay un pago valido seleccionado.",
            "redirect" => "../HTML-Code/estadodepago.html"]);
            exit();
        }

        if(!isset($_FILES["comprobante"]) || $_FILES["comprobante"]["error"]!=0)
        {
            $conexion->rollBack();
            $status="error";
            $mensaje="No se ha subido nada";
            salidaForzosa($status,$mensaje);
        }

        $limiteBytes=5 * 1024 * 1024; // 5 megabites
        if ($_FILES['comprobante']['size'] > $limiteBytes) 
        {
            $conexion->rollBack();
            $status="error";
            $mensaje="El archivo cargado no puede pesar mas de 5 Mb";
            salidaForzosa($status,$mensaje);
        }

        $carpetaDeServidor="Recursos/rec_pagos/";
        $rutaFinalGuardado=null;
        $archivo=$_FILES["comprobante"];
        $rutaOriginal=$archivo["tmp_name"];

        if($archivo["type"]!="image/png" &&
        $archivo["type"]!="image/jpeg" && 
        $archivo["type"]!="image/jpg" && 
        $archivo["type"]!="application/pdf")
        {
            $conexion->rollBack();
            $status="error";
            $mensaje="El archivo cargado no es de tipo valido";
            salidaForzosa($status,$mensaje);
        }
      
        $hoy=(new DateTimeImmutable())->format('Y-m-d');

        if($idComprobante)
        {   
            $rutaComprobante=$carpetaDeServidor.$idComprobante;
            $query="UPDATE comprobante_pago
                    SET ruta_archivo=?,
                        fecha_subida=?,
                        estado=?
                    WHERE id_comprobante=?";
            $Puente=$conexion->prepare($query);
            $Puente->execute([$rutaComprobante,$hoy,'pendiente',$idComprobante]);

            if($rutaComprobanteExistente)
            {
                unlink("../".$rutaComprobanteExistente);
            }
            move_uploaded_file($rutaOriginal,$rutaComprobante);
        }
        else
        {   
            $id_comprobante="COMP". strtoupper(bin2hex(random_bytes(3)));
            $nombreArchivo=$archivo["name"];
            $extensionArchivo=pathinfo($nombreArchivo, PATHINFO_EXTENSION);
            $nombreArchivoFinal=$id_usuario."_".$id_comprobante.".".$extensionArchivo;
            $rutaFinalGuardado="../".$carpetaDeServidor.$nombreArchivoFinal;
            $rutaComprobante=$carpetaDeServidor.$nombreArchivoFinal;

            $query="INSERT INTO comprobante_pago (
                                id_comprobante,
                                id_pago,
                                fecha_subida,
                                ruta_archivo,
                                estado)
                    VALUES (?,?,?,?,?)";
            $Puente=$conexion->prepare($query);
            $Puente->execute([$id_comprobante,$id_pago,$hoy,$rutaComprobante,'pendiente']);

            move_uploaded_file($rutaOriginal,$rutaFinalGuardado);
        }

        
        $query="UPDATE pago 
                SET fecha_pago=?
                WHERE id_pago=?";
        $Puente=$conexion->prepare($query);
        $Puente->execute([$hoy,$id_pago]);

        
        
        $mensaje="Archivo cargado correctamente";
        $status="success";
        $conexion->commit();
    }
    catch(Exception $e)
    {
        $conexion->rollBack();

        if(isset($rutaFinalGuardado))
        {unlink("../".$rutaFinalGuardado);}
        $mensaje="El comprobante no se pudo subir, vuelva a intentarlo";
        $status="error";
        salidaForzosa($status,$mensaje);
    }
    
}

else if($action=="consulta" && $comando=="sesion")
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

    $id_usuario=$_SESSION["id_empleado"];

    $query="SELECT  1 AS encontrado
            FROM empleados as e
            INNER JOIN rol as r
            ON e.id_rol=r.id_rol
            AND (r.nombre_rol='Manager'
            OR r.nombre_rol='Recepcionista')
            WHERE e.id_empleado=?";
    
    $Puente=$conexion->prepare($query);
    $Puente->execute([$id_usuario]);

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
    $status="success";
    $mensaje="El usuario se ha validado";
    
}

else if($action=="consulta" && $comando=="PagosAdmin")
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

    $id_usuario=$_SESSION["id_empleado"];

    $query="SELECT  1 AS encontrado
            FROM empleados as e
            INNER JOIN rol as r
            ON e.id_rol=r.id_rol
            AND (r.nombre_rol='Manager'
            OR r.nombre_rol='Recepcionista')
            WHERE e.id_empleado=?";
    
    $Puente=$conexion->prepare($query);
    $Puente->execute([$id_usuario]);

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

    $query1="SELECT p.id_pago,
                    p.id_venta,
                    CONCAT_WS(' ', u.nombre, u.apellido_1) AS nombre_completo,
                    p.monto,
                    p.fecha_pago,
                    c.fecha_subida,
                    p.estado AS estado_pago,
                    c.id_comprobante,
                    c.ruta_archivo,
                    c.estado AS estado_comprobante,
                    MAX(d.id_membresia) AS id_membresia,
                    MAX(d.id_producto) AS id_producto
            FROM comprobante_pago AS c
            INNER JOIN pago AS p
            ON c.id_pago=p.id_pago
            INNER JOIN venta AS v
            ON p.id_venta=v.id_venta
            INNER JOIN usuariocliente as u 
            ON v.id_usuario=u.id_usuario
            LEFT JOIN detalle_venta as d
            ON d.id_venta=v.id_venta
            GROUP BY c.id_comprobante, p.id_pago, p.id_venta, u.nombre, u.apellido_1,
                     p.monto, p.fecha_pago, c.fecha_subida, p.estado, c.ruta_archivo, c.estado
            ORDER BY c.fecha_subida DESC";
    
    $Puente=$conexion->prepare($query1);
    $Puente->execute();

    $historial=$Puente->fetchAll(PDO::FETCH_ASSOC);
    if(!$historial)
    {
        $status="success";
        $mensaje="No hay ventas registradas aun";
        salidaForzosa($status,$mensaje);
    }
    $status="success";
    $mensaje="Historial de pagos obtenido";
    $data=$historial;

    
}


else if($action=="consulta" && $comando=="historial")
{
    if((!isset($_SESSION["logueado"])) || ($_SESSION["tipo_usuario"] !== "Cliente"))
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

    $id_usuario=$_SESSION["id_usuario"];

    $query="SELECT  p.id_pago,
                    p.id_venta,
                    p.monto,
                    p.metodo_pago,
                    p.fecha_pago,
                    p.estado AS estado_pago,
                    v.id_usuario,
                    c.id_comprobante,
                    c.estado AS estado_comprobante
            FROM pago AS p
            INNER JOIN venta AS v
            ON p.id_venta=v.id_venta
            AND v.id_usuario=?
            LEFT JOIN comprobante_pago as c
            ON c.id_pago= p.id_pago";
    
    $Puente=$conexion->prepare($query);
    $Puente->execute([$id_usuario]);

    $historial=$Puente->fetchAll(PDO::FETCH_ASSOC);
    if(!$historial)
    {
        $status="success";
        $mensaje="No hay pagos pendientes aun :D";
        salidaForzosa($status,$mensaje);
    }
    $status="success";
    $mensaje="Historial de pagos obtenido";
    $data=$historial;
}



else if($action=="consulta" && $comando=="estadoPago")
{
    if((!isset($_SESSION["logueado"])) || ($_SESSION["tipo_usuario"] !== "Cliente"))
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
    $id_usuario=$_SESSION["id_usuario"];

    $query="SELECT  p.id_pago,
                    p.id_venta,
                    p.monto,
                    p.metodo_pago,
                    p.fecha_pago,
                    p.estado AS estado_pago,
                    v.id_usuario,
                    NULL AS id_comprobante,
                    NULL AS estado_comprobante,
                    MAX(d.id_membresia) AS id_membresia,
                    MAX(d.id_producto) AS id_producto
            FROM pago AS p
            INNER JOIN venta AS v
            ON p.id_venta=v.id_venta
            AND v.estado='pendiente'
            AND p.metodo_pago IN ('tarjeta', 'transferencia')
            AND v.id_usuario=?
            LEFT JOIN detalle_venta as d
            ON d.id_venta=v.id_venta
            WHERE p.estado=v.estado
            AND NOT EXISTS (
                SELECT 1
                FROM comprobante_pago AS c
                WHERE c.id_pago=p.id_pago
                AND c.estado IN ('pendiente', 'aprobado')
            )
            GROUP BY p.id_pago, p.id_venta, p.monto, p.metodo_pago,
                     p.fecha_pago, p.estado, v.id_usuario
            ORDER BY v.fecha_venta DESC, p.id_pago DESC";
    
    $Puente=$conexion->prepare($query);
    $Puente->execute([$id_usuario]);

    $estado=$Puente->fetchAll(PDO::FETCH_ASSOC);
    if(!$estado)
    {
        $status="success";
        $mensaje="No hay pagos pendientes aun :D";
        salidaForzosa($status,$mensaje);
    }
    /*
    $fechaBD=$estado["fecha_vencimiento"];
    $hoy=new DateTimeImmutable();
    $fechaVencimiento=new DateTimeImmutable($fechaBD);

    if ($hoy > $fechaVencimiento)
    {
        $status="vencida";
        $mensaje="La membrecia ha caducado";
    }
    if ($hoy >= $fechaVencimiento->modify('-2 days')) 
    {
        $status="proxima";
        $mensaje="Queda poco para que expire la membresia";
    }
    if ($hoy < $fechaVencimiento->modify('-2 days')) 
    {
        $status="vigente";
        $mensaje="Todo en orden";
    }
    */
    $status="success";
    $mensaje="Hay pagos pendientes";
    $data=$estado;
}

else if($action=="consulta" && $comando=="comprobante")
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

    $id_usuario=$_SESSION["id_empleado"];

    $query="SELECT  1 AS encontrado
            FROM empleados as e
            INNER JOIN rol as r
            ON e.id_rol=r.id_rol
            AND (r.nombre_rol='Manager'
            OR r.nombre_rol='Recepcionista')
            WHERE e.id_empleado=?";
    
    $Puente=$conexion->prepare($query);
    $Puente->execute([$id_usuario]);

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
    $idComprobante=$_GET['id'] ?? '';

    if(!$idComprobante)
    {
        $status="error";
        $mensaje="Falta el id del comprobante";
        salidaForzosa($status,$mensaje);
    }

    $query1="SELECT ruta_archivo
            FROM comprobante_pago
            WHERE id_comprobante=?";
    
    $Puente=$conexion->prepare($query1);
    $Puente->execute([$idComprobante]);

    $ruta=$Puente->fetch(PDO::FETCH_ASSOC);
    if(!$ruta)
    {
        $status="error";
        $mensaje="No hay un archivo pre-cargado con ese id";
        salidaForzosa($status,$mensaje);
    }
    $status="success";
    $mensaje="Historial de pagos obtenido";
    $data=$ruta;

    
}

else if($action=="validar" && $comando=="aprobar")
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

    $idComprobante=$_POST["id_comprobante"] ?? "";
    if(!$idComprobante)
    {
        $status="error";
        $mensaje="Falta el id del comprobante";
        salidaForzosa($status,$mensaje);
    }

    try
    {
        $conexion->beginTransaction();

        // Bloquea el comprobante para evitar que dos admins lo aprueben al mismo tiempo
        $query="SELECT c.id_comprobante, c.id_pago, c.estado, p.id_venta,
                       v.estado AS estado_venta
                FROM comprobante_pago AS c
                INNER JOIN pago AS p
                ON c.id_pago=p.id_pago
                INNER JOIN venta AS v
                ON p.id_venta=v.id_venta
                WHERE c.id_comprobante=?
                FOR UPDATE";
        $Puente=$conexion->prepare($query);
        $Puente->execute([$idComprobante]);
        $comprobante=$Puente->fetch(PDO::FETCH_ASSOC);

        if(!$comprobante)
        {
            $conexion->rollBack();
            salidaForzosa("error", "No se encontro el comprobante seleccionado");
        }
        if($comprobante["estado"] !== "pendiente")
        {
            $conexion->rollBack();
            salidaForzosa("error", "Este comprobante ya fue revisado");
        }
        if($comprobante["estado_venta"] !== "pendiente")
        {
            $conexion->rollBack();
            salidaForzosa("error", "La venta ya no esta pendiente y no se puede aprobar.");
        }

        $ahora=date('Y-m-d H:i:s');

        $query1="UPDATE comprobante_pago
                SET estado='aprobado',
                    id_empleado=?,
                    fecha_revision=?
                WHERE id_comprobante=?";
        $Puente=$conexion->prepare($query1);
        $Puente->execute([$id_empleado, $ahora, $idComprobante]);

        $query2="UPDATE pago
                SET estado='completada'
                WHERE id_pago=?";
        $Puente=$conexion->prepare($query2);
        $Puente->execute([$comprobante["id_pago"]]);

        $query3="UPDATE venta
                SET estado='completada'
                WHERE id_venta=?";
        $Puente=$conexion->prepare($query3);
        $Puente->execute([$comprobante["id_venta"]]);

        // Si la venta incluye membresia, la activa desde el momento de aprobacion
        $query4="UPDATE membresia_cliente AS mc
                INNER JOIN membresia AS m
                ON mc.id_membresia=m.id_membresia
                INNER JOIN detalle_venta AS d
                ON d.id_venta=mc.id_venta
                AND d.id_membresia=mc.id_membresia
                SET mc.estado='activo',
                    mc.fecha_inicio=?,
                    mc.fecha_vencimiento=DATE_ADD(?, INTERVAL m.duracion_dias DAY)
                WHERE mc.id_venta=?
                AND d.id_membresia IS NOT NULL";
        $Puente=$conexion->prepare($query4);
        $Puente->execute([$ahora, $ahora, $comprobante["id_venta"]]);

        $conexion->commit();
        $status="success";
        $mensaje="Comprobante aprobado correctamente";
    }
    catch(Exception $e)
    {
        if($conexion->inTransaction())
        {
            $conexion->rollBack();
        }
        salidaForzosa("error", "No se pudo aprobar el comprobante, vuelva a intentarlo");
    }
}

else if($action=="validar" && $comando=="rechazar")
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

    $idComprobante=$_POST["id_comprobante"] ?? "";
    if(!$idComprobante)
    {
        $status="error";
        $mensaje="Falta el id del comprobante";
        salidaForzosa($status,$mensaje);
    }

    try
    {
        $conexion->beginTransaction();

        $query="SELECT c.id_comprobante, 
                        c.id_pago, 
                        c.estado, 
                        p.id_venta, 
                        v.estado AS estado_venta
                FROM comprobante_pago AS c
                INNER JOIN pago AS p
                ON c.id_pago=p.id_pago
                INNER JOIN venta AS v
                ON p.id_venta=v.id_venta
                WHERE c.id_comprobante=?
                FOR UPDATE";
        $Puente=$conexion->prepare($query);
        $Puente->execute([$idComprobante]);
        $comprobante=$Puente->fetch(PDO::FETCH_ASSOC);

        if(!$comprobante)
        {
            $conexion->rollBack();
            salidaForzosa("error", "No se encontro el comprobante seleccionado");
        }
        if($comprobante["estado"] !== "pendiente")
        {
            $conexion->rollBack();
            salidaForzosa("error", "Este comprobante ya fue revisado");
        }

        $ahora=date('Y-m-d H:i:s');

        $query1="UPDATE comprobante_pago
                 SET estado='rechazado',
                     id_empleado=?,
                     fecha_revision=?
                 WHERE id_comprobante=?";
        $Puente=$conexion->prepare($query1);
        $Puente->execute([$id_empleado, $ahora, $idComprobante]);

        $query2="UPDATE pago
                 SET estado='cancelada'
                 WHERE id_pago=?";
        $Puente=$conexion->prepare($query2);
        $Puente->execute([$comprobante["id_pago"]]);

        $query3="UPDATE venta
                 SET estado='cancelada',
                     motivo_cancelacion='Comprobante de pago rechazado',
                     fecha_cancelacion=?,
                     cancelado_por=?
                 WHERE id_venta=?";
        $Puente=$conexion->prepare($query3);
        $Puente->execute([$ahora, $id_empleado, $comprobante["id_venta"]]);

        // Devuelve el stock solo si la venta seguia pendiente cuando se cancelo
        if($comprobante["estado_venta"] === "pendiente")
        {
            $query4="UPDATE producto AS prod
                     INNER JOIN (
                         SELECT id_producto, SUM(cantidad) AS cantidad_total
                         FROM detalle_venta
                         WHERE id_venta=? AND id_producto IS NOT NULL
                         GROUP BY id_producto
                     ) AS d
                     ON d.id_producto=prod.id_producto
                     SET prod.stock=prod.stock + d.cantidad_total";
            $Puente=$conexion->prepare($query4);
            $Puente->execute([$comprobante["id_venta"]]);
        }

        $conexion->commit();
        $status="success";
        $mensaje="Comprobante rechazado y venta cancelada";
    }
    catch(Exception $e)
    {
        if($conexion->inTransaction())
        {
            $conexion->rollBack();
        }
        salidaForzosa("error", "No se pudo rechazar el comprobante, vuelva a intentarlo");
    }
}

echo json_encode([
    "status" => $status,
    "mensaje" => $mensaje,
    "data" => $data
    ], JSON_UNESCAPED_UNICODE);
exit;
?>