<?php
require_once("libreria.php");
date_default_timezone_set('America/Mexico_City');
session_start();
header('Content-Type: application/json; charset=utf-8');
ini_set('display_errors', '0');

set_exception_handler(function (Throwable $error) {
    responder("error", "Error del servidor: " . $error->getMessage());
});

function responder(string $status, string $mensaje, array $datosExtra = [])
{
    echo json_encode(
        array_merge(["status" => $status, "mensaje" => $mensaje], $datosExtra),
        JSON_UNESCAPED_UNICODE
    );
    exit;
}

function cajaActual(PDO $conexion, string $fechaHoy)
{
    $consulta = "SELECT id_caja, fecha, hora_apertura, fondo_inicial, estado
                 FROM caja
                 WHERE estado = 'abierta' OR fecha = ?
                 ORDER BY (estado = 'abierta') DESC, fecha DESC, hora_apertura DESC
                 LIMIT 1";
    $puente = $conexion->prepare($consulta);
    $puente->execute([$fechaHoy]);
    return $puente->fetch(PDO::FETCH_ASSOC);
}

function fechaValida(string $texto)
{
    $fecha = DateTime::createFromFormat('Y-m-d', $texto);
    return $fecha !== false && $fecha->format('Y-m-d') === $texto;
}

function totalesDeCaja(PDO $conexion, string $fecha, string $desde, string $hasta)
{
    $consulta = "SELECT
                    COALESCE(SUM(CASE WHEN LOWER(p.metodo_pago) LIKE 'efectivo%' THEN p.monto END), 0) AS efectivo,
                    COALESCE(SUM(CASE WHEN LOWER(p.metodo_pago) LIKE 'transfer%' THEN p.monto END), 0) AS transferencias,
                    COALESCE(SUM(CASE WHEN LOWER(p.metodo_pago) LIKE 'tarjeta%' THEN p.monto END), 0) AS tarjeta,
                    COALESCE(SUM(p.monto), 0) AS total
                 FROM pago AS p
                 LEFT JOIN venta AS v ON v.id_venta = p.id_venta
                 WHERE p.fecha_pago = ? AND p.estado = 'completada'
                   AND (v.fecha_venta IS NULL OR v.fecha_venta BETWEEN ? AND ?)";
    $puente = $conexion->prepare($consulta);
    $puente->execute([$fecha, $desde, $hasta]);
    $totales = $puente->fetch(PDO::FETCH_ASSOC);

    return [
        "efectivo" => round((float)$totales["efectivo"], 2),
        "transferencias" => round((float)$totales["transferencias"], 2),
        "tarjeta" => round((float)$totales["tarjeta"], 2),
        "total" => round((float)$totales["total"], 2)
    ];
}

if (empty($_SESSION["logueado"]) || ($_SESSION["tipo_usuario"] ?? "") !== "empleado")
{
    http_response_code(401);
    echo json_encode([
        "logueado" => false,
        "datos" => null,
        "mensaje" => "No se encuentra logueado, favor de iniciar sesion",
        "redirect" => "../HTML-Code/loginView.html"
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

try
{
    $conexion = conectaDB();
}
catch (Exception $errorConexion)
{
    responder("error", "error al conectar a base de datos");
}

$accion = $_GET["action"] ?? "";
$fechaHoy = date('Y-m-d');

if ($accion === "estado")
{
    $consulta = "SELECT c.id_caja, c.fecha, c.hora_apertura, c.fondo_inicial, c.estado,
                        e.nombre AS responsable
                 FROM caja AS c
                 LEFT JOIN Empleados AS e ON e.id_empleado = c.id_usuario_apertura
                 WHERE c.estado = 'abierta' OR c.fecha = ?
                 ORDER BY (c.estado = 'abierta') DESC, c.fecha DESC, c.hora_apertura DESC
                 LIMIT 1";
    $puente = $conexion->prepare($consulta);
    $puente->execute([$fechaHoy]);
    $cajaDelDia = $puente->fetch(PDO::FETCH_ASSOC);

    responder("success", "", ["caja" => $cajaDelDia ?: null]);
}

if ($accion === "abrir")
{
    if ($_SERVER["REQUEST_METHOD"] !== "POST")
    {
        responder("error", "Metodo no permitido");
    }

    $fondoInicial = trim($_POST["fondo_inicial"] ?? "");
    if (!is_numeric($fondoInicial) || $fondoInicial < 0)
    {
        responder("error", "El fondo inicial debe ser un numero mayor o igual a 0");
    }

    $puente = $conexion->query("SELECT id_caja FROM caja WHERE estado = 'abierta' LIMIT 1");
    if ($puente->fetch(PDO::FETCH_ASSOC))
    {
        responder("error", "Ya hay una caja abierta, hay que cerrarla antes de abrir otra");
    }

    $idCaja = "C" . date('ymdHi');
    $horaApertura = date('H:i:s');

    $consultaInsertar = "INSERT INTO caja (id_caja, fecha, hora_apertura, fondo_inicial, id_usuario_apertura)
                         VALUES (?, ?, ?, ?, ?)";
    try
    {
        $puente = $conexion->prepare($consultaInsertar);
        $puente->execute([$idCaja, $fechaHoy, $horaApertura, $fondoInicial, $_SESSION["id_usuario"]]);
    }
    catch (PDOException $errorInsertar)
    {
        responder("error", "No se pudo abrir la caja, intenta de nuevo en un minuto");
    }

    responder("success", "Caja abierta correctamente", [
        "caja" => [
            "id_caja" => $idCaja,
            "fecha" => $fechaHoy,
            "hora_apertura" => $horaApertura,
            "fondo_inicial" => $fondoInicial
        ]
    ]);
}

if ($accion === "resumen")
{
    $cajaDelDia = cajaActual($conexion, $fechaHoy);
    if (!$cajaDelDia)
    {
        responder("error", "No hay caja abierta el dia de hoy");
    }

    if ($cajaDelDia["estado"] === "cerrada")
    {
        $puente = $conexion->prepare("SELECT total_efectivo, total_transferencias, total_tarjeta, total_dia,
                                             efectivo_esperado, efectivo_contado, diferencia
                                      FROM corte_caja WHERE id_caja = ?");
        $puente->execute([$cajaDelDia["id_caja"]]);
        $corteGuardado = $puente->fetch(PDO::FETCH_ASSOC);
        if (!$corteGuardado)
        {
            responder("error", "No se encontro el corte de la caja");
        }

        responder("success", "", [
            "cerrada" => true,
            "fondo_inicial" => round((float)$cajaDelDia["fondo_inicial"], 2),
            "totales" => [
                "efectivo" => (float)$corteGuardado["total_efectivo"],
                "transferencias" => (float)$corteGuardado["total_transferencias"],
                "tarjeta" => (float)$corteGuardado["total_tarjeta"],
                "total" => (float)$corteGuardado["total_dia"]
            ],
            "efectivo_esperado" => (float)$corteGuardado["efectivo_esperado"],
            "efectivo_contado" => (float)$corteGuardado["efectivo_contado"],
            "diferencia" => (float)$corteGuardado["diferencia"]
        ]);
    }

    $desde = $cajaDelDia["fecha"] . " " . $cajaDelDia["hora_apertura"];
    $totales = totalesDeCaja($conexion, $cajaDelDia["fecha"], $desde, date('Y-m-d H:i:s'));
    $fondoInicial = round((float)$cajaDelDia["fondo_inicial"], 2);

    responder("success", "", [
        "fondo_inicial" => $fondoInicial,
        "totales" => $totales,
        "efectivo_esperado" => round($fondoInicial + $totales["efectivo"], 2)
    ]);
}

if ($accion === "cerrar")
{
    if ($_SERVER["REQUEST_METHOD"] !== "POST")
    {
        responder("error", "Metodo no permitido");
    }

    $efectivoContado = trim($_POST["efectivo_contado"] ?? "");
    if (!is_numeric($efectivoContado) || $efectivoContado < 0)
    {
        responder("error", "El efectivo contado debe ser un numero mayor o igual a 0");
    }
    $efectivoContado = round((float)$efectivoContado, 2);

    $cajaDelDia = cajaActual($conexion, $fechaHoy);
    if (!$cajaDelDia)
    {
        responder("error", "No hay caja abierta el dia de hoy");
    }
    if ($cajaDelDia["estado"] === "cerrada")
    {
        responder("error", "La caja ya fue cerrada");
    }

    $idCorte = "K" . date('ymdHi');
    $horaCierre = date('H:i:s');
    $idCierre = $_SESSION["id_empleado"] ?? $_SESSION["id_usuario"];

    $consultaCorte = "INSERT INTO corte_caja (
                        id_corte, id_caja, hora_cierre, id_usuario_cierre,
                        total_efectivo, total_transferencias, total_tarjeta, total_dia,
                        efectivo_esperado, efectivo_contado, diferencia
                      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
    try
    {
        $conexion->beginTransaction();

        $bloquearCaja = $conexion->prepare(
            "SELECT id_caja, fecha, hora_apertura, fondo_inicial
             FROM caja
             WHERE id_caja = ? AND estado = 'abierta'
             FOR UPDATE"
        );
        $bloquearCaja->execute([$cajaDelDia["id_caja"]]);
        $cajaAbierta = $bloquearCaja->fetch(PDO::FETCH_ASSOC);
        if (!$cajaAbierta)
        {
            $conexion->rollBack();
            responder("error", "La caja ya fue cerrada");
        }

        $desde = $cajaAbierta["fecha"] . " " . $cajaAbierta["hora_apertura"];
        $totales = totalesDeCaja(
            $conexion,
            $cajaAbierta["fecha"],
            $desde,
            date('Y-m-d H:i:s')
        );
        $efectivoEsperado = round(
            (float)$cajaAbierta["fondo_inicial"] + $totales["efectivo"],
            2
        );
        $diferencia = round($efectivoContado - $efectivoEsperado, 2);

        $puente = $conexion->prepare($consultaCorte);
        $puente->execute([
            $idCorte,
            $cajaAbierta["id_caja"],
            $horaCierre,
            $idCierre,
            $totales["efectivo"],
            $totales["transferencias"],
            $totales["tarjeta"],
            $totales["total"],
            $efectivoEsperado,
            $efectivoContado,
            $diferencia
        ]);

        $puente = $conexion->prepare("UPDATE caja SET estado = 'cerrada' WHERE id_caja = ?");
        $puente->execute([$cajaAbierta["id_caja"]]);

        $conexion->commit();
    }
    catch (PDOException $errorCierre)
    {
        $conexion->rollBack();
        responder("error", "No se pudo cerrar la caja: " . $errorCierre->getMessage());
    }

    responder("success", "Caja cerrada correctamente", [
        "corte" => [
            "id_corte" => $idCorte,
            "efectivo_esperado" => $efectivoEsperado,
            "efectivo_contado" => $efectivoContado,
            "diferencia" => $diferencia
        ]
    ]);
}

if ($accion === "historial")
{
    $fechaDesde = trim($_GET["fecha_desde"] ?? "");
    $fechaHasta = trim($_GET["fecha_hasta"] ?? "");
    $condiciones = [];
    $parametros = [];

    if ($fechaDesde !== "")
    {
        if (!fechaValida($fechaDesde))
        {
            responder("error", "La fecha inicial no es valida");
        }
        $condiciones[] = "c.fecha >= ?";
        $parametros[] = $fechaDesde;
    }
    if ($fechaHasta !== "")
    {
        if (!fechaValida($fechaHasta))
        {
            responder("error", "La fecha final no es valida");
        }
        $condiciones[] = "c.fecha <= ?";
        $parametros[] = $fechaHasta;
    }

    $filtro = count($condiciones) > 0 ? "WHERE " . implode(" AND ", $condiciones) : "";
    $consulta = "SELECT k.id_corte, c.fecha, e.nombre AS responsable, k.total_dia, k.diferencia
                 FROM corte_caja AS k
                 JOIN caja AS c ON c.id_caja = k.id_caja
                 LEFT JOIN Empleados AS e ON e.id_empleado = k.id_usuario_cierre
                 $filtro
                 ORDER BY c.fecha DESC, c.hora_apertura DESC";
    $puente = $conexion->prepare($consulta);
    $puente->execute($parametros);

    $cortes = [];
    foreach ($puente->fetchAll(PDO::FETCH_ASSOC) as $fila)
    {
        $cortes[] = [
            "id_corte" => $fila["id_corte"],
            "fecha" => $fila["fecha"],
            "responsable" => $fila["responsable"] ?: "Administrador",
            "total_dia" => (float)$fila["total_dia"],
            "diferencia" => (float)$fila["diferencia"]
        ];
    }

    responder("success", "", ["cortes" => $cortes]);
}

if ($accion === "detalle")
{
    $idCorteConsulta = trim($_GET["id_corte"] ?? "");
    if ($idCorteConsulta === "")
    {
        responder("error", "Falta el corte a consultar");
    }

    $consultaCorte = "SELECT c.fecha, c.hora_apertura, k.hora_cierre, c.fondo_inicial, e.nombre AS responsable,
                             k.total_efectivo, k.total_transferencias, k.total_tarjeta, k.total_dia,
                             k.efectivo_esperado, k.efectivo_contado, k.diferencia
                      FROM corte_caja AS k
                      JOIN caja AS c ON c.id_caja = k.id_caja
                      LEFT JOIN Empleados AS e ON e.id_empleado = k.id_usuario_cierre
                      WHERE k.id_corte = ?";
    $puente = $conexion->prepare($consultaCorte);
    $puente->execute([$idCorteConsulta]);
    $corte = $puente->fetch(PDO::FETCH_ASSOC);
    if (!$corte)
    {
        responder("error", "No existe ese corte de caja");
    }

    $consultaMovimientos = "SELECT p.id_venta, p.monto, p.metodo_pago, v.fecha_venta
                            FROM pago AS p
                            LEFT JOIN venta AS v ON v.id_venta = p.id_venta
                            WHERE p.fecha_pago = ? AND p.estado = 'completada'
                              AND (v.fecha_venta IS NULL OR v.fecha_venta BETWEEN ? AND ?)
                            ORDER BY v.fecha_venta, p.id_pago";
    $puente = $conexion->prepare($consultaMovimientos);
    $puente->execute([
        $corte["fecha"],
        $corte["fecha"] . " " . $corte["hora_apertura"],
        $corte["fecha"] . " " . $corte["hora_cierre"]
    ]);

    $movimientos = [];
    foreach ($puente->fetchAll(PDO::FETCH_ASSOC) as $fila)
    {
        $movimientos[] = [
            "hora" => $fila["fecha_venta"] ? substr($fila["fecha_venta"], 11, 5) : "",
            "tipo" => $fila["id_venta"] ? "venta" : "pago",
            "metodo" => strtolower((string)$fila["metodo_pago"]),
            "monto" => (float)$fila["monto"]
        ];
    }

    responder("success", "", [
        "corte" => [
            "fecha" => $corte["fecha"],
            "responsable" => $corte["responsable"] ?: "Administrador",
            "fondo_inicial" => (float)$corte["fondo_inicial"],
            "total_efectivo" => (float)$corte["total_efectivo"],
            "total_transferencias" => (float)$corte["total_transferencias"],
            "total_tarjeta" => (float)$corte["total_tarjeta"],
            "total_dia" => (float)$corte["total_dia"],
            "efectivo_esperado" => (float)$corte["efectivo_esperado"],
            "efectivo_contado" => (float)$corte["efectivo_contado"],
            "diferencia" => (float)$corte["diferencia"]
        ],
        "movimientos" => $movimientos
    ]);
}

responder("error", "Accion no valida");