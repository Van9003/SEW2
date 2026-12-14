<?php
declare(strict_types=1);
require_once 'php/controladorClasificaciones.php';
chdir(__DIR__ . '/php');
$controlador = new ControladorClasificaciones();
$contenidoMain = $controlador->obtenerContenidoMain();
?>
<!DOCTYPE HTML>

<html lang="es">
<head>
    <!-- Datos que describen el documento -->
    <meta charset="UTF-8" />
    <title>LaVuelta2026: Clasificaciones</title>

    <meta name="author" content="Iván Herrero Sánchez" />
    <meta name="description" content="Documento clasificaciones del proyecto LaVuelta2026" />
   
    <meta name ="viewport" content ="width=device-width, initial-scale=1.0" />

    <!--Enlace a las hojas de estilo-->
    <link rel="icon" type="image/png" sizes="32x32" href="multimedia/favicon.png" />
    <link rel="stylesheet" type="text/css" href="estilo/estilo.css?v=5" />
    <link rel="stylesheet" type="text/css" href="estilo/layout.css?v=5" />
    <script src="js/menu.js?v=2" defer></script>
    <script src="js/buscador.js" defer></script>
</head>

<body>
   <header>
    <h1><a href="index.html">LaVuelta2026</a></h1>
    <button type="button" aria-label="Abrir menú de navegación" aria-expanded="false">☰</button>
    <nav>
        <a href="index.html" title="Inicio">Inicio</a>
        <a href="ciclista.html" title="Información del ciclista">Ciclista</a>
        <a href="equipo.html" title="Información del equipo">Equipo</a>
        <a href="etapa.html" title="Información de la etapa">Etapa</a>
        <a href="meteorologia.html" title="Información sobre la meteorologia">Meteorología</a>
        <a href="clasificaciones.php" title="Información sobre las clasificaciones" aria-current="page">Clasificaciones</a>
        <a href="juegos.html" title="Juego de preguntas">Juegos</a>
        <a href="ayuda.html" title="Ayuda sobre la página">Ayuda</a>
    </nav>
   </header>
   <!-- Herramientas -->
  <div>
      <search aria-label="Buscador">
            <label for="busqueda">
                <img src="multimedia/buscador.png" alt="icono lupa" />
            </label>
            <input type="search" id="busqueda" aria-label="Buscar" placeholder="Buscar..." />
        </search>
      <a href="php/admin.php" title="Zona de administración" aria-current="page">
          <img src="multimedia/admin.png" alt="icono admin" width="16" height="16">
          Admin
      </a>
  </div>
<nav aria-label="migas">
  <ol>
    <li><a href="index.html">Inicio</a></li>
    <li>|</li>
    <li>Clasificaciones</li>
  </ol>
</nav>
   <main>
     <?= $contenidoMain ?>
   </main>
   <footer>
    <p>Iván Herrero Sánchez</p>
    <address>
        <a href="mailto:UO297383@uniovi.es">UO297383@uniovi.es</a>
    </address>
   </footer>
</body>
</html>