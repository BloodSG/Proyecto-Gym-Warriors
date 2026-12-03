<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once 'libreria.php';

try{
    if(empty($_SESSION["logueado"]) || empty($_SESSION["id_empleado"])){
        http_response_code(401);
        echo json_encode(["error"=>"Sesión no válida"], JSON_UNESCAPED_UNICODE);
        exit();
    }

    $conexion=conectaDB();
    $consultaPermisos=$conexion->prepare(
        "SELECT 1
         FROM empleados AS e
         INNER JOIN rol AS r ON e.id_rol = r.id_rol
         WHERE e.id_empleado = ?
           AND r.nombre_rol IN ('Manager', 'Recepcionista')
         LIMIT 1"
    );
    $consultaPermisos->execute([$_SESSION["id_empleado"]]);
    if(!$consultaPermisos->fetchColumn()){
        http_response_code(403);
        echo json_encode(["error"=>"No tienes permisos para consultar medidas"], JSON_UNESCAPED_UNICODE);
        exit();
    }

    if(isset($_GET["id_usuario"]) && is_string($_GET["id_usuario"]) && trim($_GET["id_usuario"]) !== ""){
        $id_usuario=trim($_GET["id_usuario"]);

        $consulta="
                select
                    id_medida,
                    fecha_registro,
                    peso,
                    porcentaje_grasa,
                    porcentaje_musculo,
                    cintura,
                    cadera,
                    pecho,
                    brazo,
                    espalda,
                    abdomen,
                    pierna,
                    gluteo,
                    pantorrilla,
                    imd,
                    biceral,
                    edad
                from medida_corporal
                where id_usuario = ?
                order by fecha_registro desc";

        $resultado=$conexion->prepare($consulta);
        $resultado->execute([$id_usuario]);

        $medidas=$resultado->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode($medidas);

    }else{
        echo json_encode([
            "error"=>"No se recibió el cliente"
        ]);
    }
}catch(PDOException $e){
    echo json_encode([
        "error"=>"Error en la base de datos: ".$e->getMessage()
    ]);
}
?>