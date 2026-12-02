<?php
require_once("libreria.php");

$conexion=conectaDB();
$respuesta=[];

try {
    // clientes activos

    // mes actual
    $consulta=" select count(*) as total
                from membresia_cliente
                where estado='activo'";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $clientes_actual=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    // mes anterior
    $consulta="select count(*) as total
                 from membresia_cliente
                 where estado='activo'
                 and month(fecha_inicio) = month(date_sub(curdate(), interval 1 month))
                 and year(fecha_inicio) = year(date_sub(curdate(), interval 1 month))";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $clientes_anterior=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $respuesta["clientes_activos"]=$clientes_actual;
    $respuesta["clientes_anterior"]=$clientes_anterior;

    if($clientes_anterior > 0){
        $respuesta["clientes_variacion"]=round((($clientes_actual - $clientes_anterior)/$clientes_anterior) * 100,2);
    }else{
        $respuesta["clientes_variacion"] = 0;
    }


    // membresias por vencer
    $consulta=" select count(*) as total
                from membresia_cliente
                where estado = 'activo'
                and date(fecha_vencimiento)
                between curdate()
                and date_add(curdate(), interval 7 day)";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $membresias_vencer_actual=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    // mes anterior
    $consulta=" select count(*) as total
                from membresia_cliente
                where estado = 'activo'
                and date(fecha_vencimiento)
                between date_sub(curdate(), interval 1 month)
                and date_add(date_sub(curdate(), interval 1 month), interval 7 day)";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $membresias_vencer_anterior=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $respuesta["membresias_por_vencer"]=$membresias_vencer_actual;
    $respuesta["membresias_vencer_anterior"]=$membresias_vencer_anterior;

    if($membresias_vencer_anterior > 0){
        $respuesta["membresias_vencer_variacion"]=round((($membresias_vencer_actual - $membresias_vencer_anterior)/$membresias_vencer_anterior) * 100,2); 
    }else{
        $respuesta["membresias_vencer_variacion"]=0;
    }

    // membresias vencidas
    $consulta=" select count(*) as total
                from membresia_cliente
                where date(fecha_vencimiento) < curdate()";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $vencidas_actual=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $consulta=" select count(*) as total
                from membresia_cliente
                where date(fecha_vencimiento)
                between date_sub(curdate(), interval 1 month)
                and curdate()";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $vencidas_anterior=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $respuesta["membresias_vencidas"]=$vencidas_actual;
    $respuesta["vencidas_anterior"]=$vencidas_anterior;

    if($vencidas_anterior > 0){
        $respuesta["vencidas_variacion"]=round((($vencidas_actual - $vencidas_anterior)/$vencidas_anterior) * 100,2);
    }else{
        $respuesta["vencidas_variacion"]=0;
    }


    // ingresos del mes
    $consulta=" select ifnull(sum(monto),0) as total
                from pago
                where month(fecha_pago)=month(curdate())
                and year(fecha_pago)=year(curdate())";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $ingresos_actual=(float)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $consulta=" select ifnull(sum(monto),0) as total
                from pago
                where month(fecha_pago)=month(date_sub(curdate(), interval 1 month))
                and year(fecha_pago)=year(date_sub(curdate(), interval 1 month))";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $ingresos_anterior=(float)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $respuesta["ingresos_mes"]=$ingresos_actual;
    $respuesta["ingresos_anterior"]=$ingresos_anterior;

    if($ingresos_anterior > 0){
        $respuesta["ingresos_variacion"]=round((($ingresos_actual - $ingresos_anterior)/$ingresos_anterior) * 100,2);
    }else{
        $respuesta["ingresos_variacion"]=0;
    }


    // ventas del mes
    $consulta=" select count(*) as total
                from venta
                where month(fecha_venta)=month(curdate())
                and year(fecha_venta)=year(curdate())";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $ventas_actual=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $consulta=" select count(*) as total
                from venta
                where month(fecha_venta) = month(date_sub(curdate(), interval 1 month))
                and year(fecha_venta) = year(date_sub(curdate(), interval 1 month))";
 
    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $ventas_anterior=(int)$resultado->fetch(PDO::FETCH_ASSOC)["total"];

    $respuesta["ventas_mes"]=$ventas_actual;
    $respuesta["ventas_anterior"]=$ventas_anterior;

    if($ventas_anterior > 0){
        $respuesta["ventas_variacion"]=round((($ventas_actual - $ventas_anterior)/$ventas_anterior) * 100,2);
    }else{
        $respuesta["ventas_variacion"]=0;
    }

    echo json_encode($respuesta);

}catch(PDOException $e){
    echo json_encode([
        "error"=>true,
        "mensaje"=>$e->getMessage()
    ]);
}
?>