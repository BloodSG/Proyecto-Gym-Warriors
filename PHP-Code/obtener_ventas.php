<?php
require_once("libreria.php");

header('Content-Type: application/json; charset=utf-8');

try {
    $conexion=conectaDB();

    // Repara ventas en efectivo antiguas que se hayan guardado con la venta pendiente.
    $conexion->exec(
        "UPDATE venta v
         INNER JOIN pago p ON p.id_venta = v.id_venta
         SET v.estado = 'completada'
         WHERE LOWER(v.metodo_pago) = 'efectivo'
           AND LOWER(p.estado) = 'completada'
           AND LOWER(v.estado) = 'pendiente'"
    );

    $consulta=" select 
                    venta.id_venta,
                    date(venta.fecha_venta) as fecha_venta,
                    concat_ws(' ', empleados.nombre, empleados.apellido_1, empleados.apellido_2) as empleado,
                    venta.total,
                    venta.metodo_pago,
                    venta.estado as estado_venta,
                    pago.estado as estado_pago
                from venta
                inner join empleados
                on venta.id_empleado=empleados.id_empleado
                left join pago
                on pago.id_venta=venta.id_venta
                order by venta.fecha_venta desc";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute();

    $ventas=$resultado->fetchAll();

    echo json_encode([
        "estado" => true,
        "datos" => $ventas
    ]);

}catch(PDOException $e){
    echo json_encode([
        "estado" => false,
        "mensaje" => $e->getMessage()
    ]);
}
?>