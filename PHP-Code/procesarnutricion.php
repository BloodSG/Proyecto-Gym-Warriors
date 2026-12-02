<?php
// procesarNutricion.php
require_once __DIR__ . "/libreria.php";
$conexion = conectaDB();

function siguienteId(PDO $conexion, string $tabla, string $columna, string $prefijo): string {
    $inicioNumero = strlen($prefijo) + 1;
    $sql = "SELECT IFNULL(MAX(CAST(SUBSTRING($columna, $inicioNumero) AS UNSIGNED)), 0) + 1
            FROM $tabla
            WHERE $columna LIKE ?";
    $consulta = $conexion->prepare($sql);
    $consulta->execute([$prefijo . "%"]);
    return $prefijo . $consulta->fetchColumn();
}

function valorTexto(array $entrada, string $campo): string {
    $valor = $entrada[$campo] ?? "";
    return is_string($valor) || is_numeric($valor) ? trim((string)$valor) : "";
}

function listaTexto(array $entrada, string $campo): array {
    $valores = $entrada[$campo] ?? [];
    if (!is_array($valores)) return [];
    return array_values(array_filter($valores, "is_string"));
}

function obtenerDatosNutricion(): array {
    return [
        "nombre" => valorTexto($_POST, "nombre"),
        "correo" => valorTexto($_POST, "correo"), 
        "sexo" => valorTexto($_POST, "sexo"),
        "telefono" => valorTexto($_POST, "telefono"),
        "fechaNac" => valorTexto($_POST, "fechaNac"),
        "entrena" => valorTexto($_POST, "entrena"),
        "diasEntrenamiento" => valorTexto($_POST, "diasporSem"),
        "objetivoOtro" => valorTexto($_POST, "objetivoOtroText"),
        "peso" => valorTexto($_POST, "peso"),
        "estatura" => valorTexto($_POST, "estatura"),
        "ocupacion" => valorTexto($_POST, "ocupacion"),
        "objetivos" => listaTexto($_POST, "objetivo"),
        "tiempoInvertir" => valorTexto($_POST, "tiempoInvertir"),
        "enfermedades" => listaTexto($_POST, "enfermedad"),
        "enfermedadOtra" => valorTexto($_POST, "otratext"),
        "numComidas" => valorTexto($_POST, "numComidas"),
        "desayuno" => valorTexto($_POST, "desayuno"),
        "agua" => valorTexto($_POST, "agua"), 
        "refresco" => valorTexto($_POST, "refresco"),
        "alcohol" => valorTexto($_POST, "alcohol"),
        "frecuenciaAlcohol" => valorTexto($_POST, "frecuenciaAlcohol"),
        "comidaRapida" => valorTexto($_POST, "comidaRapida"),
        "horasSueno" => valorTexto($_POST, "horasSueno"), 
        "nivelEstres" => valorTexto($_POST, "nivelEstres"), 
        "suplementos" => listaTexto($_POST, "suplementos"), 
        "cualesSuplementos" => valorTexto($_POST, "cualesSuplementos"), 
        "favoritos" => valorTexto($_POST, "alimentosFavoritos"), 
        "noGustan" => valorTexto($_POST, "alimentosDisgusto"), 
        "restringidos" => valorTexto($_POST, "alimentosRestriccion"), 
        "comidasDia" => valorTexto($_POST, "comidasDia"), 
        "preparaAlimentos" => valorTexto($_POST, "preparaAlimentos"),
        "comesFuera" => valorTexto($_POST, "comesFuera"),
        "compromiso" => valorTexto($_POST, "compromiso"),
        "aceptoConsentimiento" => valorTexto($_POST, "aceptoConsentimiento")
    ];
}

function validarNutricion(array $datos): array {
    $errores = [];
    $longitud = function_exists("mb_strlen") ? "mb_strlen" : "strlen";
    $patronNombre = '/^[\p{L}\p{M}][\p{L}\p{M}\.\' \-]*$/u';

    if ($datos["nombre"] === "" || $longitud($datos["nombre"]) > 50 || !preg_match($patronNombre, $datos["nombre"])) $errores[] = "El nombre es inválido. Usa letras y espacios, con máximo 50 caracteres.";
    if ($longitud($datos["correo"]) > 100 || !filter_var($datos["correo"], FILTER_VALIDATE_EMAIL)) $errores[] = "Ingresa un correo electrónico válido (máximo 100 caracteres).";
    if (!preg_match('/^[0-9]{10}$/', $datos["telefono"])) $errores[] = "El teléfono debe tener exactamente 10 números.";
    if (!in_array(strtolower($datos["sexo"]), ["femenino", "masculino"], true)) $errores[] = "Selecciona un sexo válido.";
    if (!is_numeric($datos["peso"]) || (float)$datos["peso"] < 20 || (float)$datos["peso"] > 300) $errores[] = "El peso debe ser un número real entre 20 y 300 kg.";
    if (!is_numeric($datos["estatura"]) || (float)$datos["estatura"] < 80 || (float)$datos["estatura"] > 250) $errores[] = "La estatura debe ser un número real en centímetros (ej. 170).";
    if ($longitud($datos["ocupacion"]) > 30) $errores[] = "La ocupación admite máximo 30 caracteres.";

    $fecha = DateTimeImmutable::createFromFormat("!Y-m-d", $datos["fechaNac"]);
    $erroresFecha = DateTimeImmutable::getLastErrors();
    $hoy = new DateTimeImmutable("today");
    if (!$fecha || ($erroresFecha !== false && ($erroresFecha["warning_count"] > 0 || $erroresFecha["error_count"] > 0)) || $fecha->format("Y-m-d") !== $datos["fechaNac"]) {
        $errores[] = "La fecha de nacimiento no es válida.";
    } elseif ($fecha > $hoy) {
        $errores[] = "La fecha de nacimiento no puede ser futura.";
    } elseif ($fecha < $hoy->modify("-100 years")) {
        $errores[] = "La edad no puede ser mayor de 100 años.";
    }

    $objetivosValidos = ["Perder grasa corporal", "Aumentar masa muscular", "Tonificar", "Mejorar rendimiento deportivo", "Ganar fuerza", "Mejorar salud", "Otro"];
    if (!$datos["objetivos"] || array_diff($datos["objetivos"], $objetivosValidos)) $errores[] = "Selecciona al menos un objetivo válido.";
    if (in_array("Otro", $datos["objetivos"], true) && $datos["objetivoOtro"] === "") $errores[] = "Especifica el otro objetivo.";
    if ($longitud($datos["objetivoOtro"]) > 30) $errores[] = "La descripción del otro objetivo admite máximo 30 caracteres.";

    if (!in_array($datos["entrena"], ["si", "no"], true)) $errores[] = "Indica si entrenas actualmente.";
    if ($datos["diasEntrenamiento"] !== "" && (!filter_var($datos["diasEntrenamiento"], FILTER_VALIDATE_INT) || (int)$datos["diasEntrenamiento"] < 0 || (int)$datos["diasEntrenamiento"] > 7)) $errores[] = "Los días de entrenamiento deben estar entre 0 y 7.";

    $enfermedadesValidas = ["Diabetes", "Hipertensión", "Hipotiroidismo", "Colesterol alto", "Problemas renales", "ninguna", "otra"];
    if (array_diff($datos["enfermedades"], $enfermedadesValidas)) $errores[] = "Selecciona una condición de salud válida.";
    if (in_array("ninguna", $datos["enfermedades"], true) && count($datos["enfermedades"]) > 1) $errores[] = "No combines 'Ninguna' con otra condición.";
    if (in_array("otra", $datos["enfermedades"], true) && $datos["enfermedadOtra"] === "") $errores[] = "Especifica la otra condición de salud.";
    if ($longitud($datos["enfermedadOtra"]) > 100) $errores[] = "La condición de salud admite máximo 100 caracteres.";

    if (!filter_var($datos["numComidas"], FILTER_VALIDATE_INT) || (int)$datos["numComidas"] < 1 || (int)$datos["numComidas"] > 10) $errores[] = "Las comidas actuales deben ser un número entero entre 1 y 10.";
    if (!in_array($datos["desayuno"], ["siempre", "aveces", "nunca"], true)) $errores[] = "Indica con qué frecuencia desayunas.";
    if (!is_numeric($datos["agua"]) || (float)$datos["agua"] < 0 || (float)$datos["agua"] > 10) $errores[] = "El consumo de agua debe estar entre 0 y 10 litros.";
    if (!in_array($datos["refresco"], ["diario", "ocasional", "nunca"], true)) $errores[] = "Selecciona una frecuencia válida para el refresco.";
    if (!in_array($datos["alcohol"], ["alcoholSi", "alcoholNo"], true)) $errores[] = "Indica si consumes alcohol.";
    if ($datos["alcohol"] === "alcoholSi" && $datos["frecuenciaAlcohol"] === "") $errores[] = "Indica la frecuencia con la que consumes alcohol.";
    if (!in_array($datos["comidaRapida"], ["Nunca", "1 vez por semana", "2-3 veces por semana", "Más de 3 veces"], true)) $errores[] = "Selecciona una frecuencia válida para la comida rápida.";
    if (!filter_var($datos["horasSueno"], FILTER_VALIDATE_INT) || (int)$datos["horasSueno"] < 0 || (int)$datos["horasSueno"] > 24) $errores[] = "Las horas de sueño deben ser un número entre 0 y 24.";
    if (!in_array($datos["nivelEstres"], ["bajo", "medio", "alto"], true)) $errores[] = "Selecciona un nivel de estrés válido.";
    if (!filter_var($datos["comidasDia"], FILTER_VALIDATE_INT) || (int)$datos["comidasDia"] < 1 || (int)$datos["comidasDia"] > 10) $errores[] = "Las comidas disponibles deben ser un número entero entre 1 y 10.";
    if (!in_array($datos["preparaAlimentos"], ["si", "no"], true)) $errores[] = "Indica si preparas tus alimentos.";
    if (!in_array($datos["comesFuera"], ["si", "no"], true)) $errores[] = "Indica si comes fuera de casa.";

    $suplementosValidos = ["Proteína", "Creatina", "Pre-entreno", "Multivitamínico", "Omega 3", "Colágeno", "Magnesio", "Ninguno"];
    if (array_diff($datos["suplementos"], $suplementosValidos)) $errores[] = "Selecciona suplementos válidos.";
    if (in_array("Ninguno", $datos["suplementos"], true) && count($datos["suplementos"]) > 1) $errores[] = "No combines 'Ninguno' con otros suplementos.";
    if ($longitud($datos["cualesSuplementos"]) > 100) $errores[] = "La descripción de suplementos admite máximo 100 caracteres.";
    foreach (["favoritos", "noGustan", "restringidos"] as $campo) {
        if ($longitud($datos[$campo]) > 200) $errores[] = "Las preferencias de alimentos admiten máximo 200 caracteres.";
    }

    if (!filter_var($datos["compromiso"], FILTER_VALIDATE_INT) || (int)$datos["compromiso"] < 1 || (int)$datos["compromiso"] > 10) $errores[] = "El nivel de compromiso debe ser un número del 1 al 10.";
    if ($datos["aceptoConsentimiento"] !== "on") $errores[] = "Debes aceptar el consentimiento para enviar el formulario.";

    return $errores;
}

function guardarEntrevistaNutricional(PDO $conexion, array $datos): string {
    $conexion->beginTransaction();
    try {
        $consulta = $conexion->prepare("SELECT id_usuario FROM usuariocliente WHERE correo = ?");
        $consulta->execute([$datos["correo"]]);
        $idUsuario = $consulta->fetchColumn();
        
        if (!$idUsuario) throw new DomainException("Ese correo no tiene una cuenta registrada en el sistema. Crea tu cuenta primero.");

        $idEntrevista = siguienteId($conexion, "entrevista", "id_entrevista", "E");
        $consulta = $conexion->prepare("INSERT INTO entrevista (id_entrevista, id_usuario, fecha_registro, tipo_plan, nivel_compromiso) VALUES (?, ?, NOW(), 'Nutricional', ?)");
        $consulta->execute([$idEntrevista, $idUsuario, (int)$datos["compromiso"]]);

        $preparaAlimentos = (strtolower($datos["preparaAlimentos"]) === 'si') ? 1 : 0;
        $comeFuera = (strtolower($datos["comesFuera"]) === 'si') ? 1 : 0;
        $objetivos = $datos["objetivos"];
        if (in_array("Otro", $objetivos, true)) $objetivos[array_search("Otro", $objetivos, true)] = $datos["objetivoOtro"];
        $objetivoPrincipal = implode(", ", $objetivos);

        $idEntrevistaNutri = siguienteId($conexion, "entrevista_nutri_sup", "id_entrevista_nutricional", "EN");
        $sqlNutri = "INSERT INTO entrevista_nutri_sup 
                    (id_entrevista_nutricional, id_entrevista, objetivo_principal, comidas_al_dia, consumo_agua_litros, horas_sueño, 
                     nivel_estres, frecuencia_refresco, frecuencia_alcohol, frecuencia_comida_rapida, prepara_alimentos, come_fuera) 
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        $consulta = $conexion->prepare($sqlNutri);
        $consulta->execute([
            $idEntrevistaNutri, $idEntrevista, substr($objetivoPrincipal, 0, 300), 
            (int)$datos["numComidas"] ?: null, (int)$datos["agua"] ?: null, (int)$datos["horasSueno"] ?: null,
            $datos["nivelEstres"] ?: null, $datos["refresco"] ?: null, 
            ($datos["alcohol"] === "alcoholSi" ? $datos["frecuenciaAlcohol"] : "Nunca"), 
            $datos["comidaRapida"] ?: null, $preparaAlimentos, $comeFuera
        ]);

        if (!empty($datos["enfermedades"])) {
            $idDetalleSalud = (int)$conexion->query("SELECT IFNULL(MAX(id_detalle_salud), 0) + 1 FROM detalle_salud_cliente")->fetchColumn();
            $consulta = $conexion->prepare("INSERT INTO detalle_salud_cliente (id_detalle_salud, id_entrevista_nutricional) VALUES (?, ?)");
            $consulta->execute([$idDetalleSalud, $idEntrevistaNutri]);

            $consultaEnfermedad = $conexion->prepare("INSERT INTO detalle_condiciones_salud (id_detalle_salud, descripcion_condicion, tipo_condicion) VALUES (?, ?, 'enfermedad')");
            foreach ($datos["enfermedades"] as $enfermedad) {
                if ($enfermedad === "ninguna") continue;
                $desc = ($enfermedad === "otra" && !empty($datos["enfermedadOtra"])) ? $datos["enfermedadOtra"] : $enfermedad;
                $consultaEnfermedad->execute([$idDetalleSalud, substr($desc, 0, 100)]);
            }
        }

        $categoriasAlimentos = [
            "favorito" => $datos["favoritos"],
            "no gusta" => $datos["noGustan"],
            "restringido" => $datos["restringidos"]
        ];

        $consultaAlimento = $conexion->prepare("INSERT INTO detalle_alimentos_cliente (id_entrevista_nutricional, nombre_alimento, categoria) VALUES (?, ?, ?)");
        foreach ($categoriasAlimentos as $cat => $texto) {
            $alimentos = array_filter(array_map("trim", explode(",", $texto)));
            foreach ($alimentos as $alimento) {
                if (!empty($alimento)) {
                    $consultaAlimento->execute([$idEntrevistaNutri, substr($alimento, 0, 50), $cat]);
                }
            }
        }

        if (!empty($datos["suplementos"])) {
            $consultaSuplemento = $conexion->prepare("INSERT INTO detalle_suplementos_actuales (id_suplemento_cliente, id_entrevista_nutricional, nombre_suplemento, cantidad_y_frecuencia) VALUES (?, ?, ?, ?)");
            foreach ($datos["suplementos"] as $sup) {
                if ($sup === "Ninguno") continue;
                $idSup = siguienteId($conexion, "detalle_suplementos_actuales", "id_suplemento_cliente", "SU");
                // Modificado: El límite del detalle del suplemento pasa de 30 a 100 caracteres.
                $consultaSuplemento->execute([$idSup, $idEntrevistaNutri, substr($sup, 0, 30), substr($datos["cualesSuplementos"], 0, 100) ?: "No especificada"]);
            }
        }

        $conexion->commit();
        return $idEntrevista;
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }
}

function procesarNutricion(PDO $conexion): void {
    header('Content-Type: application/json');

    if ($_SERVER["REQUEST_METHOD"] !== "POST") {
        http_response_code(405);
        echo json_encode(['status' => 'error', 'message' => 'Por favor, envía el formulario correctamente.']);
        exit;
    }
    
    $datos = obtenerDatosNutricion();
    $errores = validarNutricion($datos);
    
    if ($errores) {
        http_response_code(422);
        $mensaje = "Corrige los siguientes errores:\n- " . implode("\n- ", $errores);
        echo json_encode(['status' => 'error', 'message' => $mensaje], JSON_UNESCAPED_UNICODE);
        return;
    }
    
    try {
        $folio = guardarEntrevistaNutricional($conexion, $datos);
        $mensaje = "¡Tu entrevista nutricional fue registrada correctamente!\nFolio de registro: " . $folio;
        echo json_encode(['status' => 'success', 'message' => $mensaje], JSON_UNESCAPED_UNICODE);
    } catch (DomainException $error) {
        http_response_code(422);
        echo json_encode(['status' => 'error', 'message' => $error->getMessage()], JSON_UNESCAPED_UNICODE);
    } catch (Throwable $error) {
        error_log("Error al guardar entrevista nutricional: " . $error->getMessage());
        http_response_code(500);
        echo json_encode(['status' => 'error', 'message' => "No fue posible guardar la entrevista. Revisa la conexión y la configuración de la BD."], JSON_UNESCAPED_UNICODE);
    }
}

procesarNutricion($conexion);
?>