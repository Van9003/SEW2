<?php
/*
 * Clase GestorBaseDatos - Capa de Modelo y Persistencia (LaVuelta2026)
 * 
 * Gestiona la conexión con el servidor MySQL, la creación y mantenimiento de la
 * base de datos en Tercera Forma Normal (3FN), la importación de datos desde
 * ficheros heterogéneos (SQL, CSV, JSON y XML), la extracción web mediante scraping
 * y las consultas SQL necesarias para generar las clasificaciones oficiales de LaVuelta 2026.
 *
 * v1 - Jaime Solís Martínez 
 * v2 - B. Cristina Pelayo García-Bustelo
 */

declare(strict_types=1);
require_once 'scraper.php';

class GestorBaseDatos
{
    /* URL base que contiene las clasificaciones para usar en el scraper */
    private string $urlBaseEtapa = "https://www.lavuelta.es/es/clasificaciones/etapa-";

    /* Datos de conexión con el servidor de bases de datos */
    private string $server;
    private string $username;
    private string $password;
    private string $database;

    public function __construct()
    {
        $this->server   = "localhost";
        $this->username = "DBUSERSEW";
        $this->password = "DBPSWDSEW";
        $this->database = "lavuelta2026";
    }
    
    /* Establece una conexión con el servidor de bases de datos MySQL */
    private function conectarServidor(): mysqli
    {
        try {
            return new mysqli($this->server, $this->username, $this->password);
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con el servidor de base de datos: " . $e->getMessage());
        }
    }   

    /* Establece una conexión con la base de datos */
    private function conectarBaseDatos(): mysqli
    {
        try {
            $conexion = new mysqli($this->server, $this->username, $this->password, $this->database);
            $conexion->set_charset("utf8mb4"); /* Codificación de caracteres para nombres con tildes */
            return $conexion;
        } catch (mysqli_sql_exception $e) {
            throw new Exception("No se pudo conectar con la base de datos '{$this->database}': " . $e->getMessage());
        }
    }

    /* Lee y valida el contenido de un archivo .sql ubicado en la carpeta scripts-SQL */
    private function leerScriptSQL(string $nombreScript): string
    {
        $ruta = "scripts-SQL/" . $nombreScript;

        if (!file_exists($ruta)) {
            throw new Exception("No se encuentra el archivo '$ruta'.");
        }

        $contenido = file_get_contents($ruta);
        if ($contenido === false) {
            throw new Exception("No se pudo leer el contenido de '$ruta'.");
        }

        return $contenido;
    }

    /* Ejecuta un script con varias sentencias y recorre todos los resultados
       para que cualquier error en una sentencia posterior lance su excepción */
    private function ejecutarScript(mysqli $conexion, string $sql): void
    {
        $conexion->multi_query($sql);
        do {
            $resultado = $conexion->store_result();
            if ($resultado instanceof mysqli_result) {
                $resultado->free();
            }
        } while ($conexion->more_results() && $conexion->next_result());
    }

    /* Convierte segundos a formato hh:mm:ss (las horas pueden superar 24) */
    private function segundosATexto(int $segundos): string
    {
        return sprintf("%02d:%02d:%02d",
                       intdiv($segundos, 3600),
                       intdiv($segundos % 3600, 60),
                       $segundos % 60);
    }

    /* Crea la base de datos y todas sus tablas ejecutando el script SQL inicial */
    public function crearBaseDatos(): string
    {
        $conexion = null;
        try {
            $sql = $this->leerScriptSQL("crearBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();
            $this->ejecutarScript($conexion, $sql);
            return "Base de datos creada correctamente.";
        } catch (Exception $e) {
            return "Error al crear la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion instanceof mysqli) {
                $conexion->close();
            }
        }
    }

    /* Elimina por completo la base de datos (estructura y datos) ejecutando el script SQL de borrado */
    public function borrarBaseDatos(): string
    {
        $conexion = null;
        try {
            $sql = $this->leerScriptSQL("borrarBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();
            $this->ejecutarScript($conexion, $sql);
            return "Base de datos borrada correctamente.";
        } catch (Exception $e) {
            return "Error al borrar la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion instanceof mysqli) {
                $conexion->close();
            }
        }
    }
    
    /* Vacía el contenido de todas las tablas ejecutando el script SQL de reinicialización */
    /* Se reactivan las claves foráneas antes de finalizar el método */ 
    public function inicializarBaseDatos(): string
    {
        $conexion = null;
        try {
            $sql = $this->leerScriptSQL("reinicializarBD-Lavuelta2026.sql");
            $conexion = $this->conectarServidor();
            $this->ejecutarScript($conexion, $sql);
            return "Base de datos inicializada correctamente.";
        } catch (Exception $e) {
            return "Error al inicializar la base de datos: " . $e->getMessage();
        } finally {
            if ($conexion instanceof mysqli) {
                try {
                    $conexion->query("SET FOREIGN_KEY_CHECKS = 1");
                } catch (Exception $e) {
                    /* Si falla, la conexión se cierra igualmente y el ajuste es solo de sesión */
                }
                $conexion->close();
            }
        }
    }
    
    /* Carga la información de las 21 etapas de la carrera desde el archivo en formato CSV (etapas.csv) */
    public function cargarCSV(): string
    {
        $conexion = null;
        $sentencia = null;
        $fichero = null;
        try {
            $archivo = __DIR__ . "/etapas.csv";
            if (!file_exists($archivo)) {
                throw new Exception("No se encuentra el archivo '$archivo'.");
            }
            $fichero = fopen($archivo, "r");
            if ($fichero === false) {
                throw new Exception("No se pudo abrir el archivo '$archivo'.");
            }

            $sql = $this->leerScriptSQL("insertarEtapa.sql");
            $conexion = $this->conectarBaseDatos();
            $sentencia = $conexion->prepare($sql);

            fgetcsv($fichero, 0, ";", "\"", ""); /* Se salta la cabecera */

            $insertadas = 0;
            while (($fila = fgetcsv($fichero, 0, ";", "\"", "")) !== false) {
                if (count($fila) < 5) {
                    continue; /* Línea vacía o incompleta */
                }
                $etapa      = (int) $fila[0];
                $fecha      = $fila[1];
                $salida     = $fila[2];
                $llegada    = $fila[3];
                $kilometros = (float) str_replace(" km", "", $fila[4]);

                $sentencia->bind_param("isssd", $etapa, $fecha, $salida, $llegada, $kilometros);
                $sentencia->execute();
                $insertadas++;
            }

            return "Etapas cargadas correctamente: $insertadas.";
        } catch (Exception $e) {
            return "Error al cargar las etapas: " . $e->getMessage();
        } finally {
            if (is_resource($fichero)) {
                fclose($fichero);
            }
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
            if ($conexion instanceof mysqli) {
                $conexion->close();
            }
        }
    }

    /* Carga los equipos y sus corredores desde el archivo en formato JSON (lavuelta.json) */
    public function cargarJSON(): string
    {
        $conexion = null;
        $sentenciaEquipo = null;
        $sentenciaCorredor = null;
        try {
            $archivo = __DIR__ . "/../js/lavuelta.json";
            if (!file_exists($archivo)) {
                throw new Exception("No se encuentra el archivo '$archivo'.");
            }
            $contenido = file_get_contents($archivo);
            if ($contenido === false) {
                throw new Exception("No se pudo leer el archivo '$archivo'.");
            }
            $datos = json_decode($contenido, true, 512, JSON_THROW_ON_ERROR);

            $sqlEquipo   = $this->leerScriptSQL("insertarEquipo.sql");
            $sqlCorredor = $this->leerScriptSQL("insertarCorredor.sql");

            $conexion = $this->conectarBaseDatos();
            $conexion->begin_transaction();
            $sentenciaEquipo   = $conexion->prepare($sqlEquipo);
            $sentenciaCorredor = $conexion->prepare($sqlCorredor);

            $idEquipo = 0;
            $totalCorredores = 0;
            foreach ($datos["equipos"] as $equipo) {
                $idEquipo++;
                $codigoUci = $equipo["codigo_uci"];
                $nombreEquipo = $equipo["nombre"];
                $sentenciaEquipo->bind_param("iss", $idEquipo, $codigoUci, $nombreEquipo);
                $sentenciaEquipo->execute();

                foreach ($equipo["corredores"] as $corredor) {
                    $dorsal = (int) $corredor["dorsal"];
                    $nombre = trim($corredor["nombre"] . " " . $corredor["apellidos"]);
                    $nacionalidad = $corredor["nacionalidad_codigo"];
                    $sentenciaCorredor->bind_param("issi", $dorsal, $nombre, $nacionalidad, $idEquipo);
                    $sentenciaCorredor->execute();
                    $totalCorredores++;
                }
            }
            $conexion->commit();

            return "Equipos y corredores cargados correctamente: $idEquipo equipos y $totalCorredores corredores.";
        } catch (Exception $e) {
            if ($conexion instanceof mysqli) {
                try {
                    $conexion->rollback();
                } catch (Exception $e2) {
                    /* Sin transacción activa: no hay nada que deshacer */
                }
            }
            return "Error al cargar equipos y corredores: " . $e->getMessage();
        } finally {
            if ($sentenciaEquipo instanceof mysqli_stmt) {
                $sentenciaEquipo->close();
            }
            if ($sentenciaCorredor instanceof mysqli_stmt) {
                $sentenciaCorredor->close();
            }
            if ($conexion instanceof mysqli) {
                $conexion->close();
            }
        }
    }

    /* Carga los abandonos de la carrera desde el archivo en formato XML (abandonos.xml) */
    public function cargarXML(): string
    {
        $conexion = null;
        $sentencia = null;
        try {
            $archivo = __DIR__ . "/abandonos.xml";
            if (!file_exists($archivo)) {
                throw new Exception("No se encuentra el archivo '$archivo'.");
            }
            $contenido = file_get_contents($archivo);
            if ($contenido === false) {
                throw new Exception("No se pudo leer el archivo '$archivo'.");
            }
            $xml = new SimpleXMLElement($contenido);

            $sql = $this->leerScriptSQL("insertarAbandono.sql");
            $conexion = $this->conectarBaseDatos();
            $conexion->begin_transaction();
            $sentencia = $conexion->prepare($sql);

            $total = 0;
            foreach ($xml->etapa as $etapa) {
                $numeroEtapa = (int) $etapa["numero"];
                foreach ($etapa->abandono as $abandono) {
                    $dorsal = (int) $abandono["dorsal"];
                    $motivo = trim((string) $abandono);
                    $sentencia->bind_param("iis", $dorsal, $numeroEtapa, $motivo);
                    $sentencia->execute();
                    $total++;
                }
            }
            $conexion->commit();

            return "Abandonos cargados correctamente: $total.";
        } catch (Exception $e) {
            if ($conexion instanceof mysqli) {
                try {
                    $conexion->rollback();
                } catch (Exception $e2) {
                    /* Sin transacción activa: no hay nada que deshacer */
                }
            }
            return "Error al cargar los abandonos: " . $e->getMessage();
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
            if ($conexion instanceof mysqli) {
                $conexion->close();
            }
        }
    }

    /* Llama al scraper para obtener los corredores clasificados en una etapa concreta */
    /* Para la etapa 21 los datos se leen de etapa21.csv */
    private function descargarDatosEtapa(int $numEtapa): array
    {
        if ($numEtapa === 21) {
            $archivo = __DIR__ . "/etapa21.csv";
            $fichero = null;
            $corredores = [];
            try {
                if (!file_exists($archivo)) {
                    throw new Exception("No se encuentra el archivo '$archivo'.");
                }
                $fichero = fopen($archivo, "r");
                if ($fichero === false) {
                    throw new Exception("No se pudo abrir el archivo '$archivo'.");
                }

                fgetcsv($fichero, 0, ";", "\"", ""); /* Se salta la cabecera */

                while (($fila = fgetcsv($fichero, 0, ";", "\"", "")) !== false) {
                    if (count($fila) < 8) {
                        continue; /* Línea vacía o incompleta */
                    }
                    $corredores[] = new Corredor(
                        trim($fila[0]), trim($fila[1]), trim($fila[2]), trim($fila[3]),
                        trim($fila[4]), trim($fila[5]), trim($fila[6]), trim($fila[7])
                    );
                }
            } catch (Exception $e) {
                throw new Exception("Error al leer la etapa 21: " . $e->getMessage());
            } finally {
                if (is_resource($fichero)) {
                    fclose($fichero);
                }
            }
            return $corredores;
        }

        /* Etapas 1 a 20: se obtienen de la web oficial mediante ScraperVuelta */
        $scraper = new ScraperVuelta($this->urlBaseEtapa . $numEtapa);
        return $scraper->procesar();
    }
    
    /* Vacía las clasificaciones previas y carga desde la etapa 1 hasta la etapa indicada */
    public function obtenerClasificacionEtapas(int $etapa): string
    {
        $conexion = null;
        $sentencia = null;
        try {
            if ($etapa < 1 || $etapa > 21) {
                throw new Exception("El número de etapa debe estar entre 1 y 21.");
            }
            set_time_limit(600); /* Descargar varias etapas puede superar el límite por defecto */

            $sqlInsertar = $this->leerScriptSQL("insertarClasificacionEtapa.sql");
            $sqlVaciar   = $this->leerScriptSQL("vaciarClasificacionEtapa.sql");

            /* Primero se descargan todas las etapas, así un fallo de red no deja la tabla a medias */
            $datosEtapas = [];
            for ($numero = 1; $numero <= $etapa; $numero++) {
                $datosEtapas[$numero] = $this->descargarDatosEtapa($numero);
            }

            $conexion = $this->conectarBaseDatos();

            /* Dorsales existentes, para no violar la clave foránea con datos inesperados */
            $validos = [];
            $resultado = $conexion->query("SELECT dorsal FROM corredores");
            while ($fila = $resultado->fetch_assoc()) {
                $validos[(int) $fila["dorsal"]] = true;
            }
            $resultado->free();

            /* El vaciado va antes de la transacción por si el script usa TRUNCATE */
            $this->ejecutarScript($conexion, $sqlVaciar);

            $conexion->begin_transaction();
            $sentencia = $conexion->prepare($sqlInsertar);

            $total = 0;
            foreach ($datosEtapas as $numero => $corredores) {
                $vistos = [];
                foreach ($corredores as $corredor) {
                    if (!ctype_digit($corredor->dorsal) || !ctype_digit($corredor->puesto)) {
                        continue;
                    }
                    $dorsal   = (int) $corredor->dorsal;
                    $posicion = (int) $corredor->puesto;
                    if ($dorsal === 0 || $posicion === 0
                        || !isset($validos[$dorsal]) || isset($vistos[$dorsal])) {
                        continue; /* Registro vacío, dorsal desconocido o repetido */
                    }
                    $vistos[$dorsal] = true;

                    $tiempo        = $this->tiempoEnSegundos($corredor->tiempo);
                    $bonificacion  = $this->tiempoEnSegundos($corredor->bonificacion);
                    $penalizacion  = $this->tiempoEnSegundos($corredor->penalizacion);

                    $sentencia->bind_param("iiiiii", $numero, $dorsal, $posicion,
                                           $tiempo, $bonificacion, $penalizacion);
                    $sentencia->execute();
                    $total++;
                }
            }
            $conexion->commit();

            return "Clasificaciones cargadas desde la etapa 1 hasta la $etapa: $total registros.";
        } catch (Exception $e) {
            if ($conexion instanceof mysqli) {
                try {
                    $conexion->rollback();
                } catch (Exception $e2) {
                    /* Sin transacción activa: no hay nada que deshacer */
                }
            }
            return "Error al obtener las clasificaciones: " . $e->getMessage();
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
            if ($conexion instanceof mysqli) {
                $conexion->close();
            }
        }
    }
    
    /* Abre una única conexión, detecta cual es la última etapa y devuelve todos los datos de las clasificaciones */
    public function obtenerDatosClasificaciones(): array
    {
        $vacio = [
            'etapaActual' => 0,
            'infoEtapa'   => "",
            'etapa'       => [],
            'general'     => [],
            'equipos'     => []
        ];
        $conexion = null;
        try {
            $conexion = $this->conectarBaseDatos();

            /* Última etapa con clasificación cargada */
            $sql = $this->leerScriptSQL("consultarUltimaEtapa.sql");
            $resultado = $conexion->query($sql);
            $fila = $resultado->fetch_row();
            $resultado->free();
            $etapa = (int) ($fila[0] ?? 0);

            if ($etapa === 0) {
                return $vacio;
            }

            return [
                'etapaActual' => $etapa,
                'infoEtapa'   => $this->obtenerInfoEtapa($conexion, $etapa),
                'etapa'       => $this->obtenerClasificacionEtapaIndividual($conexion, $etapa),
                'general'     => $this->obtenerClasificacionGeneral($conexion, $etapa),
                'equipos'     => $this->obtenerClasificacionEquipos($conexion, $etapa)
            ];
        } catch (Exception $e) {
            return $vacio;
        } finally {
            if ($conexion instanceof mysqli) {
                $conexion->close();
            }
        }
    }

    /* Devuelve el texto ("Salida > Llegada - dd/mm/aaaa") de una etapa concreta */
    private function obtenerInfoEtapa(mysqli $conexion, int $etapa): string
    {
        $sentencia = null;
        try {
            $sql = $this->leerScriptSQL("consultarInfoEtapa.sql");
            $sentencia = $conexion->prepare($sql);
            $sentencia->bind_param("i", $etapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();
            $fila = $resultado->fetch_assoc();
            $resultado->free();

            if ($fila === null) {
                return "";
            }

            $fecha = DateTime::createFromFormat("Y-m-d", (string) $fila["fecha"]);
            $fechaTexto = ($fecha !== false) ? $fecha->format("d/m/Y") : (string) $fila["fecha"];

            return $fila["salida"] . " > " . $fila["llegada"] . " - " . $fechaTexto;
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
        }
    }

    /* Clasificación individual de una etapa concreta */
    private function obtenerClasificacionEtapaIndividual(mysqli $conexion, int $etapa): array
    {
        $sentencia = null;
        try {
            $sql = $this->leerScriptSQL("consultarClasificacionEtapa.sql");
            $sentencia = $conexion->prepare($sql);
            $sentencia->bind_param("i", $etapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            $clasificacion = [];
            while ($fila = $resultado->fetch_assoc()) {
                $clasificacion[] = [
                    "posicion"     => (int) $fila["posicion"],
                    "dorsal"       => (int) $fila["dorsal"],
                    "ciclista"     => $fila["ciclista"],
                    "nacionalidad" => $fila["nacionalidad"],
                    "equipo"       => $fila["equipo"],
                    "tiempo"       => (string) $fila["tiempo"]
                ];
            }
            $resultado->free();

            return $clasificacion;
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
        }
    }

    /* Clasificación general individual acumulada hasta $hastaEtapa */
    private function obtenerClasificacionGeneral(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = null;
        try {
            $sql = $this->leerScriptSQL("consultarClasificacionGeneral.sql");
            $sentencia = $conexion->prepare($sql);
            $sentencia->bind_param("ii", $hastaEtapa, $hastaEtapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            $clasificacion = [];
            $posicion = 0;
            while ($fila = $resultado->fetch_assoc()) {
                $posicion++;
                $clasificacion[] = [
                    "posicion"     => $posicion,
                    "dorsal"       => (int) $fila["dorsal"],
                    "ciclista"     => $fila["ciclista"],
                    "nacionalidad" => $fila["nacionalidad"],
                    "equipo"       => $fila["equipo"],
                    "tiempo"       => $fila["tiempo_total"]
                ];
            }
            $resultado->free();

            return $clasificacion;
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
        }
    }

    /* Clasificación general por equipos hasta $hastaEtapa (suma de los 3 mejores tiempos por etapa) */
    private function obtenerClasificacionEquipos(mysqli $conexion, int $hastaEtapa): array
    {
        $sentencia = null;
        try {
            $sql = $this->leerScriptSQL("consultarClasificacionEquipos.sql");
            $sentencia = $conexion->prepare($sql);
            $sentencia->bind_param("i", $hastaEtapa);
            $sentencia->execute();
            $resultado = $sentencia->get_result();

            /* El script devuelve los tiempos ordenados por etapa, equipo y tiempo ascendente:
               para cada pareja etapa-equipo se suman solo los 3 primeros (los mejores) */
            $equipos = [];
            $sumados = [];
            while ($fila = $resultado->fetch_assoc()) {
                $id = (int) $fila["id_equipo"];
                if (!isset($equipos[$id])) {
                    $equipos[$id] = [
                        "codigo_uci" => $fila["codigo_uci"],
                        "equipo"     => $fila["equipo"],
                        "segundos"   => 0
                    ];
                }
                $clave = $fila["etapa"] . "-" . $id;
                $sumados[$clave] = $sumados[$clave] ?? 0;
                if ($sumados[$clave] < 3) {
                    $equipos[$id]["segundos"] += (int) $fila["tiempo_segundos"];
                    $sumados[$clave]++;
                }
            }
            $resultado->free();

            usort($equipos, fn(array $a, array $b): int => $a["segundos"] <=> $b["segundos"]);

            $clasificacion = [];
            $posicion = 0;
            foreach ($equipos as $equipo) {
                $posicion++;
                $clasificacion[] = [
                    "posicion"   => $posicion,
                    "codigo_uci" => $equipo["codigo_uci"],
                    "equipo"     => $equipo["equipo"],
                    "tiempo"     => $this->segundosATexto($equipo["segundos"])
                ];
            }

            return $clasificacion;
        } finally {
            if ($sentencia instanceof mysqli_stmt) {
                $sentencia->close();
            }
        }
    }


    /* Convierte cadenas de tiempo ("04h 58' 01''", "B : 10''") a segundos enteros */
    private function tiempoEnSegundos(string $tiempo): int
    {
        $limpio = trim(str_replace(['B :', 'P :', '+', 'h', "''", "'"], ' ', $tiempo));

        if ($limpio === '' || $limpio === '-') {
            return 0;
        }

        $partes = array_map('intval', preg_split('/\s+/', $limpio));

        if (count($partes) === 3) {
            return ($partes[0] * 3600) + ($partes[1] * 60) + $partes[2];
        }
        if (count($partes) === 2) {
            return ($partes[0] * 60) + $partes[1];
        }

        return $partes[0] ?? 0;
    }
}