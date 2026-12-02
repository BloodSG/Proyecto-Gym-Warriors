<?php
//obtiene los datos reales del reporte de estadisticas y los devuelve en formato JSON
require_once("libreria.php");
date_default_timezone_set('America/Mexico_City');
header('Content-Type: application/json; charset=utf-8');

//respuesta JSON comun para datos y errores
function responderReporte($datos, $codigoHttp = 200)
{
    http_response_code($codigoHttp);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

//revisa que una fecha tenga el formato AAAA-MM-DD y exista en el calendario
function fechaValida($valor)
{
    if (!is_string($valor) || $valor === '')
    {
        return false;
    }
    $fecha = DateTime::createFromFormat('Y-m-d', $valor);
    return $fecha && $fecha->format('Y-m-d') === $valor;
}

//ejecuta una consulta preparada y regresa todas las filas
function consultar($conexion, $query, $parametros = [])
{
    $puente = $conexion->prepare($query);
    $puente->execute($parametros);
    return $puente->fetchAll(PDO::FETCH_ASSOC);
}

//ejecuta una consulta preparada y regresa solo el primer valor
function consultarValor($conexion, $query, $parametros = [])
{
    $puente = $conexion->prepare($query);
    $puente->execute($parametros);
    return $puente->fetchColumn();
}

$conexion = conectaDB();

//periodo: si no llega por la URL se usa el año actual completo
$anio = date('Y');
$desde = $_GET['desde'] ?? '';
$hasta = $_GET['hasta'] ?? '';

if (!fechaValida($desde))
{
    $desde = $anio . '-01-01';
}
if (!fechaValida($hasta))
{
    $hasta = $anio . '-12-31';
}
if ($desde > $hasta)
{
    $auxiliar = $desde;
    $desde = $hasta;
    $hasta = $auxiliar;
}
$rango = [$desde, $hasta];

try
{
    //ingresos del periodo: pagos completados
    $ingresosPeriodo = (float)consultarValor(
        $conexion,
        "select coalesce(sum(monto), 0)
         from pago
         where estado = 'completada'
         and date(fecha_pago) between ? and ?",
        $rango
    );

    //ventas registradas: todas menos las canceladas
    $ventasRegistradas = (int)consultarValor(
        $conexion,
        "select count(*)
         from venta
         where estado <> 'cancelada'
         and date(fecha_venta) between ? and ?",
        $rango
    );

    //membresias vigentes actualmente
    $membresiasActivas = (int)consultarValor(
        $conexion,
        "select count(*)
         from membresia_cliente
         where estado = 'activo'"
    );

    //comprobantes por revisar actualmente
    $comprobantesPendientes = (int)consultarValor(
        $conexion,
        "select count(*)
         from comprobante_pago
         where estado = 'pendiente'"
    );

    //membresias por tipo: nueva si el cliente no tenia una membresia anterior, renovacion si ya la tenia
    $filas = consultar(
        $conexion,
        "select m.nombre_tipo as tipo,
            coalesce(sum(case
                when date(mc.fecha_inicio) between ? and ?
                and not exists (
                    select 1 from membresia_cliente anterior
                    where anterior.id_usuario = mc.id_usuario
                    and anterior.fecha_inicio < mc.fecha_inicio
                ) then 1 else 0 end), 0) as nuevas,
            coalesce(sum(case
                when date(mc.fecha_inicio) between ? and ?
                and exists (
                    select 1 from membresia_cliente anterior
                    where anterior.id_usuario = mc.id_usuario
                    and anterior.fecha_inicio < mc.fecha_inicio
                ) then 1 else 0 end), 0) as renovaciones,
            coalesce(sum(case when mc.estado = 'activo' then 1 else 0 end), 0) as activas,
            coalesce(sum(case
                when date(mc.fecha_vencimiento) between ? and ? then 1 else 0 end), 0) as vencidas
         from membresia m
         left join membresia_cliente mc on mc.id_membresia = m.id_membresia
         group by m.id_membresia, m.nombre_tipo
         order by m.nombre_tipo",
        array_merge($rango, $rango, $rango)
    );
    $membresias = [];
    foreach ($filas as $fila)
    {
        $membresias[] = [
            'tipo' => $fila['tipo'],
            'nuevas' => (int)$fila['nuevas'],
            'renovaciones' => (int)$fila['renovaciones'],
            'activas' => (int)$fila['activas'],
            'vencidas' => (int)$fila['vencidas']
        ];
    }

    //ingresos por fecha: el total sale de pago y se reparte entre membresias y productos con detalle_venta
    $filas = consultar(
        $conexion,
        "select date(p.fecha_pago) as fecha,
            sum(p.monto) as total,
            coalesce(sum(lineas.membresias), 0) as membresias,
            coalesce(sum(lineas.productos), 0) as productos
         from pago p
         left join (
            select id_venta,
                sum(case when id_membresia is not null then cantidad * precio_unitario else 0 end) as membresias,
                sum(case when id_producto is not null then cantidad * precio_unitario else 0 end) as productos
            from detalle_venta
            group by id_venta
         ) lineas on lineas.id_venta = p.id_venta
         where p.estado = 'completada'
         and date(p.fecha_pago) between ? and ?
         group by date(p.fecha_pago)
         order by date(p.fecha_pago)",
        $rango
    );
    $ingresos = [];
    $ingresosMembresias = 0.0;
    $ingresosProductos = 0.0;
    foreach ($filas as $fila)
    {
        $ingresos[] = [
            'fecha' => $fila['fecha'],
            'membresias' => (float)$fila['membresias'],
            'productos' => (float)$fila['productos'],
            'total' => (float)$fila['total']
        ];
        $ingresosMembresias += (float)$fila['membresias'];
        $ingresosProductos += (float)$fila['productos'];
    }

    //productos vendidos en ventas no canceladas
    $filas = consultar(
        $conexion,
        "select p.nombre as producto,
            coalesce(c.nombre_categoria, 'Sin categoria') as categoria,
            sum(dv.cantidad) as unidades,
            sum(dv.cantidad * dv.precio_unitario) as importe
         from detalle_venta dv
         inner join venta v on v.id_venta = dv.id_venta
         inner join producto p on p.id_producto = dv.id_producto
         left join categoria_producto c on c.id_categoria = p.id_categoria
         where v.estado <> 'cancelada'
         and date(v.fecha_venta) between ? and ?
         group by p.id_producto, p.nombre, c.nombre_categoria
         order by importe desc",
        $rango
    );
    $ventasProductos = [];
    $unidadesVendidas = 0;
    foreach ($filas as $fila)
    {
        $ventasProductos[] = [
            'producto' => $fila['producto'],
            'categoria' => $fila['categoria'],
            'unidades' => (int)$fila['unidades'],
            'importe' => (float)$fila['importe']
        ];
        $unidadesVendidas += (int)$fila['unidades'];
    }

    //rutinas asignadas en el periodo y clientes distintos
    $filas = consultar(
        $conexion,
        "select r.nombre_rutina as rutina,
            count(a.id_asignacion) as asignaciones,
            count(distinct a.id_usuario) as clientes
         from rutinas r
         left join asignacion_rutinas a on a.id_rutina = r.id_rutina
            and date(a.fecha_inicio) between ? and ?
         group by r.id_rutina, r.nombre_rutina
         order by asignaciones desc, r.nombre_rutina",
        $rango
    );
    $rutinas = [];
    foreach ($filas as $fila)
    {
        $rutinas[] = [
            'rutina' => $fila['rutina'],
            'asignaciones' => (int)$fila['asignaciones'],
            'clientes' => (int)$fila['clientes']
        ];
    }

    //cajas del periodo con los totales de su corte
    $filas = consultar(
        $conexion,
        "select date(c.fecha) as fecha,
            c.fondo_inicial as fondo_inicial,
            coalesce(sum(cc.total_efectivo), 0) as efectivo,
            coalesce(sum(cc.total_transferencias), 0) as transferencias,
            coalesce(sum(cc.total_tarjeta), 0) as tarjeta,
            coalesce(sum(cc.total_dia), 0) as total_dia
         from caja c
         left join corte_caja cc on cc.id_caja = c.id_caja
         where date(c.fecha) between ? and ?
         group by c.id_caja, c.fecha, c.fondo_inicial
         order by c.fecha",
        $rango
    );
    $caja = [];
    $totalCaja = 0.0;
    foreach ($filas as $fila)
    {
        $caja[] = [
            'fecha' => $fila['fecha'],
            'fondo_inicial' => (float)$fila['fondo_inicial'],
            'efectivo' => (float)$fila['efectivo'],
            'transferencias' => (float)$fila['transferencias'],
            'tarjeta' => (float)$fila['tarjeta'],
            'total_dia' => (float)$fila['total_dia']
        ];
        $totalCaja += (float)$fila['total_dia'];
    }

    responderReporte([
        'ok' => true,
        'periodo' => ['desde' => $desde, 'hasta' => $hasta],
        'kpis' => [
            'ingresos' => $ingresosPeriodo,
            'ventas' => $ventasRegistradas,
            'membresias_activas' => $membresiasActivas,
            'comprobantes_pendientes' => $comprobantesPendientes,
            'ingresos_membresias' => $ingresosMembresias,
            'ingresos_productos' => $ingresosProductos,
            'unidades_vendidas' => $unidadesVendidas,
            'total_caja' => $totalCaja
        ],
        'membresias' => $membresias,
        'ingresos' => $ingresos,
        'ventas_productos' => $ventasProductos,
        'rutinas' => $rutinas,
        'caja' => $caja
    ]);
}
catch (Throwable $error)
{
    error_log('Reporte de estadisticas: ' . $error->getMessage());
    responderReporte([
        'ok' => false,
        'mensaje' => 'No se pudo generar el reporte de estadisticas.'
    ], 500);
}
?>
