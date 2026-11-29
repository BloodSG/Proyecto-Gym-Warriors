<?php

require_once 'libreria.php';

function cargar_roles($correo) {
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }

    try {
        $conexion = conectaDB();
        $correo = trim($correo);

        //busco en empleados el correo que me envia el jorch
        $query_empleado = "SELECT id_empleado, puesto, turno, salario, correo, nombre
                           FROM Empleados
                           WHERE correo = :correo
                           LIMIT 1";

        $stmt_emp = $conexion->prepare($query_empleado);
        $stmt_emp->bindParam(":correo", $correo);
        $stmt_emp->execute();
        $empleado = $stmt_emp->fetch(PDO::FETCH_ASSOC);

        if ($empleado) {
            $_SESSION["id_empleado"] = $empleado["id_empleado"];
            $_SESSION["id_usuario"] = $empleado["id_empleado"];
            $_SESSION["nombre"] = $empleado["nombre"] ?? "";
            $_SESSION["subrol"] = $empleado["puesto"] ?? "";
            $_SESSION["tipo_usuario"] = "empleado";
            return true;
        }

        //busco en clientes el correo que me envia el modulo del jorch
        $query_cliente = "SELECT uc.id_usuario, uc.nombre, uc.apellido_1, r.nombre_rol
                          FROM usuariocliente uc
                          LEFT JOIN rol r ON uc.id_rol = r.id_rol
                          WHERE uc.correo = :correo
                          LIMIT 1";

        $stmt_cli = $conexion->prepare($query_cliente);
        $stmt_cli->bindParam(":correo", $correo);
        $stmt_cli->execute();
        $usuario = $stmt_cli->fetch(PDO::FETCH_ASSOC);

        if ($usuario) {
            $_SESSION["id_usuario"] = $usuario["id_usuario"];
            $_SESSION["nombre"] = $usuario["nombre"] ?? "";
            $_SESSION["subrol"] = $usuario["nombre_rol"] ?? "Cliente";
            $_SESSION["tipo_usuario"] = "Cliente";
            return false;
        }

        return false;
    } catch (PDOException $e) {
        return false;
    }
}
?>