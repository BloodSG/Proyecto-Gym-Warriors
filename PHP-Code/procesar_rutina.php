<?php
include 'libreria.php';
date_default_timezone_set('America/Mexico_City');

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $nombre_rutina = trim($_POST['nombre_rutina']);

    if (empty($nombre_rutina)) {
        echo "<script>alert('El nombre de la rutina es obligatorio.'); window.history.back();</script>";
        exit();
    }

    $conexion = conectaDB();

    try {
        // Saco el numero mas grande real de RUT para seguir incrementando sin repetir IDs
        $queryMax = "SELECT MAX(CAST(SUBSTRING(id_rutina, 4) AS UNSIGNED)) AS max_numero
                     FROM rutinas
                     WHERE id_rutina LIKE 'RUT%'";
        $stmtMax = $conexion->query($queryMax);
        $filaMax = $stmtMax->fetch(PDO::FETCH_ASSOC);

        $num = 1;
        if ($filaMax && $filaMax['max_numero'] !== null)
        {
            $num = intval($filaMax['max_numero']) + 1;
        }
        $id_rutina = 'RUT' . str_pad($num, 2, '0', STR_PAD_LEFT);

        //los usuaruios fijos ya que la fokin base no acepta null
        
        $fecha_creacion = date('Y-m-d');
        

        //creo la rutina en la tabla
        $query = "INSERT INTO rutinas (id_rutina,nombre_rutina, fecha_creacion) VALUES (?, ?, ?)";
        $stmt = $conexion->prepare($query);
        $stmt->execute([$id_rutina, $nombre_rutina, $fecha_creacion]);

        //redirijo a la pagina para comenzar a agregarle ejercicios
        header("Location: ../HTML-Code/nueva_rutina.html?id_rutina=" . $id_rutina . "#ejercicios");
        exit(); 

    } catch (PDOException $e) {
        echo "<script>alert('Error al crear la rutina: " . addslashes($e->getMessage()) . "'); window.history.back();</script>";
    }
}
?>