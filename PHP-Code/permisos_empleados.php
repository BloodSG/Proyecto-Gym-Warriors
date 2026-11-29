<?php
function verificar_permisos($roles_permitidos = ['Manager']) {
    if (session_status() === PHP_SESSION_NONE) {
        session_start();
    }

    // Verificamos que haya iniciado sesión
    if (!isset($_SESSION['tipo_usuario'])) {
        echo "<script>
                alert('Acceso no autorizado.');
                window.location.href = '../HTML-Code/loginView.html';
              </script>";
        exit();
    }

    $tipo_actual = $_SESSION['tipo_usuario'] ?? '';
    $subrol_actual = $_SESSION['subrol'] ?? '';

    // Solo dejamos pasar si es empleado y su puesto/rol está permitido 
    if ($tipo_actual !== 'empleado' || !in_array($subrol_actual, $roles_permitidos, true)) {
        http_response_code(403);
        echo "<script>
                alert('Acceso denegado: No tienes permiso para ver este módulo.');
                window.location.href = '../HTML-Code/loginView.html';
              </script>";
        exit();
    }
}
?>