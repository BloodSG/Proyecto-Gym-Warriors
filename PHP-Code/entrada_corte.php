<?php
require_once("libreria.php");

$conexion=conectaDB();

$consulta=" select id_caja
            from caja
            where estado='abierta'
            limit 1";

$resultado=$conexion->query($consulta);
$caja=$resultado->fetch(PDO::FETCH_ASSOC);

if($caja){
    // Existe una caja abierta
    header("Location: ../HTML-Code/cortedecaja.html");
}
else{
    // No existe caja abierta
    header("Location: ../HTML-Code/detalle_cortedecaja.html");
}
exit();
?>