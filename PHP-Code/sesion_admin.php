<?php
// Iniciamos sesión solo si aún no está activa para leer los datos guardados en el login
if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

header('Content-Type: application/json; charset=utf-8');

$tipo = $_SESSION['tipo_usuario'] ?? '';
$subrol = $_SESSION['subrol'] ?? '';
$esManager = ($tipo === 'empleado' && $subrol === 'Manager');

echo json_encode([
    "es_manager" => $esManager,
    "tipo_usuario" => $tipo,
    "subrol" => $subrol
]);
?>