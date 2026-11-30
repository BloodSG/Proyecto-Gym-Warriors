<?php

function validarRangoFechasEstadisticas($fechaInicio, $fechaFin)
{
    if (!is_string($fechaInicio) || !is_string($fechaFin) || $fechaInicio === '' || $fechaFin === '') {
        throw new InvalidArgumentException('Selecciona una fecha inicial y una fecha final.');
    }

    $inicio = DateTimeImmutable::createFromFormat('!Y-m-d', $fechaInicio);
    $erroresInicio = DateTimeImmutable::getLastErrors();
    $fin = DateTimeImmutable::createFromFormat('!Y-m-d', $fechaFin);
    $erroresFin = DateTimeImmutable::getLastErrors();

    if (
        !$inicio ||
        ($erroresInicio !== false && ($erroresInicio['warning_count'] > 0 || $erroresInicio['error_count'] > 0)) ||
        !$fin ||
        ($erroresFin !== false && ($erroresFin['warning_count'] > 0 || $erroresFin['error_count'] > 0))
    ) {
        throw new InvalidArgumentException('Las fechas deben tener un formato válido.');
    }

    if ($inicio > $fin) {
        throw new InvalidArgumentException('La fecha inicial no puede ser posterior a la fecha final.');
    }

    $rango = $inicio->diff($fin);
    if ($rango->y > 1 || ($rango->y === 1 && ($rango->m > 0 || $rango->d > 0))) {
        throw new InvalidArgumentException('El rango de fechas no puede superar 12 meses.');
    }

    return [
        'fecha_inicio' => $inicio->format('Y-m-d'),
        'fecha_fin' => $fin->format('Y-m-d')
    ];
}