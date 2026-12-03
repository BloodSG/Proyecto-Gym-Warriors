<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once "libreria.php";

try{
    if(empty($_SESSION["logueado"])
        || ($_SESSION["tipo_usuario"] ?? "") !== "Cliente"
        || empty($_SESSION["id_usuario"])){
        http_response_code(401);
        echo json_encode([
            "estado"=>false,
            "mensaje"=>"Sesión no válida"
        ]);
        exit();
    }

    $id_usuario=$_SESSION["id_usuario"];

    $conexion=conectaDB();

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
            where id_usuario=?
            order by fecha_registro desc, id_medida desc";

    $resultado=$conexion->prepare($consulta);
    $resultado->execute([$id_usuario]);
    $mismedidas=$resultado->fetchAll(PDO::FETCH_ASSOC);

    echo json_encode([
        "estado"=>true,
        "medidas"=>$mismedidas
    ]);


}catch(PDOException $e){
    echo json_encode([
        "estado"=>false,
        "mensaje"=>$e->getMessage()
    ]);
}
?>