<?php

include 'libreria.php';
date_default_timezone_set('America/Mexico_City');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $id_usuario = trim($_POST['cliente'] ?? '');
    $fecha_inicio = trim($_POST['fecha_inicio'] ?? '');
    $fecha_fin = trim($_POST['fecha_fin'] ?? '');
    $observaciones = trim($_POST['observaciones'] ?? '');
    $id_membresia = trim($_POST['id_membresia'] ?? '');

    if ($id_usuario !== '' && $fecha_inicio !== '' && $fecha_fin !== '' && $id_membresia !== '') {
        try {
            $conn = conectaDB();

            // Se checa que la fecha no sea pasada
            $hoy_num = intval(date('Ymd'));

            // Soporta tanto YYYY-MM-DD (input date) como d/m/Y
            $obj_fecha = DateTime::createFromFormat('Y-m-d', $fecha_inicio);
            if (!$obj_fecha) {
                $obj_fecha = DateTime::createFromFormat('d/m/Y', $fecha_inicio);
            }

            if ($obj_fecha) {
                $fecha_inicio_num = intval($obj_fecha->format('Ymd'));
            } else {
                $fecha_inicio_num = intval(date('Ymd', strtotime(str_replace('/', '-', $fecha_inicio))));
            }

            if ($fecha_inicio_num < $hoy_num) {
                echo "<script>alert('Error: No puedes seleccionar una fecha de inicio que ya pasó.'); window.history.back();</script>";
                exit();
            }

            // Checo si el cliente ya tiene una membresía activa
            $stmtCheck = $conn->prepare(
                "SELECT COUNT(*) FROM membresia_cliente WHERE id_usuario = :id_usu AND LOWER(TRIM(estado)) = 'activo'"
            );
            $stmtCheck->execute([':id_usu' => $id_usuario]);
            $tieneMembresiaActiva = intval($stmtCheck->fetchColumn());

            if ($tieneMembresiaActiva > 0) {
                echo "<script>alert('Error: Este cliente ya cuenta con una membresía activa y no puede adquirir otra por el momento.'); window.history.back();</script>";
                exit();
            }

            // Detecta el largo máximo exacto de id_membresia_cliente en la tabla
            $stmtCol = $conn->prepare(
                "SELECT CHARACTER_MAXIMUM_LENGTH
                 FROM INFORMATION_SCHEMA.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE()
                   AND TABLE_NAME = 'membresia_cliente'
                   AND COLUMN_NAME = 'id_membresia_cliente'
                 LIMIT 1"
            );
            $stmtCol->execute();
            $maxLen = intval($stmtCol->fetchColumn());
            if ($maxLen <= 2) {
                $maxLen = 10;
            }
            $largoDigitos = max(3, $maxLen - 2);

            // Calcula el siguiente consecutivo real y arma el ID largo
            $stmtMax = $conn->query(
                "SELECT COALESCE(MAX(CAST(SUBSTRING(id_membresia_cliente, 3) AS UNSIGNED)), 0) AS max_num
                 FROM membresia_cliente
                 WHERE id_membresia_cliente LIKE 'MC%'"
            );
            $maxNum = intval($stmtMax->fetchColumn());
            $siguiente_numero = $maxNum + 1;
            $nuevo_id_cliente = 'MC' . str_pad((string)$siguiente_numero, $largoDigitos, '0', STR_PAD_LEFT);

            $sql = "INSERT INTO membresia_cliente (
                        id_membresia_cliente, fecha_inicio, fecha_vencimiento, estado, id_membresia, id_usuario
                    ) VALUES (
                        :id_cliente, :f_inicio, :f_fin, 'inactivo', :id_membres, :id_usu
                    )";

            $stmt = $conn->prepare($sql);
            $resultado = $stmt->execute([
                ':id_cliente' => $nuevo_id_cliente,
                ':f_inicio'   => $fecha_inicio,
                ':f_fin'      => $fecha_fin,
                ':id_membres' => $id_membresia,
                ':id_usu'     => $id_usuario
            ]);

            if ($resultado) {
                header("Location: ../HTML-Code/membrdispoadmin.html");
                exit();
            }
        } catch (PDOException $e) {
            echo "Error al asignar la membresía: " . $e->getMessage();
        }
    } else {
        echo "Llene todos los campos del formulario";
    }
}