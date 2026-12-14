class CargadorKML {
    constructor() {
        this.ruta_kml = "xml/etapa.kml";
        this.xml = null;
        this.puntos_kml = [];
        this.salida = null;
    }

    // Tarea 4: lectura del archivo KML con fetch()
    leerArchivoKML() {
        fetch(this.ruta_kml)
            .then((respuesta) => {
                if (!respuesta.ok) {
                    throw new Error(`Error ${respuesta.status} al leer ${this.ruta_kml}`);
                }
                return respuesta.text();
            })
            .then((texto) => {
                this.xml = texto;
                this.procesarArchivoKML();
                this.insertarCapaKML();
            })
            .catch((error) => {
                console.error(error);
                $("main").append($("<p></p>").text(`No se ha podido cargar el mapa de la etapa: ${error.message}`));
            });
    }

    // Tarea 5: procesamiento del KML (puntos y punto de salida)
    procesarArchivoKML() {
        this.puntos_kml = [];
        this.salida = null;

        let $kml;
        try {
            $kml = $($.parseXML(this.xml));
        } catch (error) {
            $("main").append($("<p></p>").text("El archivo KML no es un XML válido."));
            return;
        }

        // Convierte un texto "lon,lat,alt lon,lat,alt ..." en una lista de puntos
        const extraerPuntos = (texto) => {
            const puntos = [];
            texto.trim().split(/\s+/).forEach((tupla) => {
                const [lon, lat, alt] = tupla.split(",").map(Number);
                if (!isNaN(lon) && !isNaN(lat)) {
                    puntos.push({ lat: lat, lon: lon, alt: isNaN(alt) ? 0 : alt });
                }
            });
            return puntos;
        };

        // Puntos del recorrido, en orden: coordenadas del LineString
        $kml.find("LineString > coordinates").each((_, elemento) => {
            this.puntos_kml.push(...extraerPuntos($(elemento).text()));
        });

        // Respaldo: si no hubiera LineString, se usan las coordenadas de los Point
        if (this.puntos_kml.length === 0) {
            $kml.find("Point > coordinates").each((_, elemento) => {
                this.puntos_kml.push(...extraerPuntos($(elemento).text()));
            });
        }

        // Punto de salida: Placemark cuyo nombre empieza por "Salida"
        $kml.find("Placemark").each((_, placemark) => {
            const nombre = $(placemark).children("name").text().trim();
            if (this.salida === null && /^salida/i.test(nombre)) {
                const puntos = extraerPuntos($(placemark).find("Point > coordinates").text());
                if (puntos.length > 0) this.salida = puntos[0];
            }
        });

        // Respaldo: primer punto del recorrido
        if (this.salida === null && this.puntos_kml.length > 0) {
            this.salida = this.puntos_kml[0];
        }
    }

    // Tarea 6: representación en un mapa dinámico (Leaflet)
    insertarCapaKML() {
        if (this.puntos_kml.length === 0 || !this.salida) return;

        const $seccion = $("<section></section>");
        const $mapa = $("<div></div>");
        $seccion.append($("<h3></h3>").text("Mapa dinámico"), $mapa);
        $("main").append($seccion);

        const mapa = L.map($mapa.get(0));

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a>"
        }).addTo(mapa);

        const coordenadas = this.puntos_kml.map((p) => [p.lat, p.lon]);
        const salida = [this.salida.lat, this.salida.lon];

        // Línea del recorrido
        const linea = L.polyline(coordenadas, { color: "red", weight: 4 }).addTo(mapa);

        // Marcador del punto de salida
        L.marker(salida).addTo(mapa).bindPopup("Salida de la etapa");

        // Centrado en la salida con un zoom que abarque todo el recorrido:
        // se amplían los límites con los puntos simétricos respecto a la salida
        const limites = linea.getBounds();
        const simetricos = coordenadas.map((c) => [2 * salida[0] - c[0], 2 * salida[1] - c[1]]);
        const limitesSimetricos = L.latLngBounds(coordenadas.concat(simetricos));
        limitesSimetricos.extend(limites);
        const zoom = mapa.getBoundsZoom(limitesSimetricos);
        mapa.setView(salida, zoom);
    }
}

class Etapa {
    constructor() {
        this.xml = null;
        this.$xmlDoc = null;

        const inputArchivo = document.getElementById("archivoXML");
        if (inputArchivo) {
            inputArchivo.addEventListener("change", (evento) => {
                this.cargarArchivo(evento.target.files);
            });
        }
    }

    // Tarea 5: lectura del archivo XML mediante API File
    cargarArchivo(files) {
        if (!files || files.length === 0) return;

        const lector = new FileReader();
        lector.onload = (evento) => {
            this.xml = evento.target.result;
            this.procesarXML();
        };
        lector.readAsText(files[0]);
    }

    procesarXML() {
        if (!this.xml) return;

        try {
            this.$xmlDoc = $($.parseXML(this.xml));
        } catch (error) {
            $("main").append($("<p></p>").text("El archivo seleccionado no es un XML válido."));
            return;
        }

        this.actualizarTitulo();
        this.generarInformacionGeneral();
        this.generarClasificaciones();
        this.generarMultimedia();
        this.generarAltimetria();

        // Mapa dinámico: debajo de la altimetría
        const cargador = new CargadorKML();
        cargador.leerArchivoKML();

        this.limpiarSelector();
    }

    // ---------- Utilidades ----------

    // "PT9S" -> "9s", "PT1H2M3S" -> "1h 2min 3s"
    formatearDuracion(iso) {
        const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso);
        if (!m) return iso;
        const partes = [];
        if (m[1] && m[1] !== "0") partes.push(`${m[1]}h`);
        if (m[2] && m[2] !== "0") partes.push(`${m[2]}min`);
        if (m[3] && m[3] !== "0") partes.push(`${m[3]}s`);
        return partes.length > 0 ? partes.join(" ") : "0s";
    }

    textoCoordenadas($contenedor) {
        const lat = $contenedor.children("latitud_coord").text().trim();
        const lon = $contenedor.children("longitud_coord").text().trim();
        const alt = $contenedor.children("altitud_coord").text().trim();
        return `Latitud ${lat}°, Longitud ${lon}°, Altitud ${alt} m`;
    }

    // ---------- Tarea 6 ----------
    actualizarTitulo() {
        const $etapa = this.$xmlDoc.children("etapa");

        const num = $etapa.children("número").text().trim();
        const salida = $etapa.children("lugar_inicio").text().trim();
        const meta = $etapa.children("lugar_llegada").text().trim();
        const fecha = $etapa.children("fecha").text().trim();

        $("main > h2").first().text(`Etapa ${num}: ${salida} a ${meta} (${fecha})`);
    }

    // ---------- Tarea 7 ----------
    generarInformacionGeneral() {
        const $etapa = this.$xmlDoc.children("etapa");

        const $longitud = $etapa.children("longitud");
        const $desnivel = $etapa.children("desnivel");
        const tiempo = $etapa.children("tiempo_ganador").text().trim();

        const $seccion = $("<section></section>");
        const $ul = $("<ul></ul>");

        $ul.append($("<li></li>").text(`Longitud: ${$longitud.text().trim()} ${$longitud.attr("unidades") || ""}`.trim()));
        $ul.append($("<li></li>").text(`Desnivel: ${$desnivel.text().trim()} ${$desnivel.attr("unidades") || ""}`.trim()));
        $ul.append($("<li></li>").text(`Coordenadas de salida: ${this.textoCoordenadas($etapa.children("lugar_salida_coordenadas"))}`));
        $ul.append($("<li></li>").text(`Coordenadas de meta: ${this.textoCoordenadas($etapa.children("lugar_llegada_coordenadas"))}`));
        $ul.append($("<li></li>").text(`Tiempo del ganador: ${this.formatearDuracion(tiempo)}`));

        const $ulRef = $("<ul></ul>");
        $etapa.children("referencias").children("referencia").each(function () {
            const url = $(this).text().trim();
            if (url) {
                const $a = $("<a></a>").attr("href", url).attr("target", "_blank").text(url);
                $ulRef.append($("<li></li>").append($a));
            }
        });

        $seccion.append(
            $("<h3></h3>").text("Datos"),
            $ul,
            $("<h4></h4>").text("Referencias"),
            $ulRef
        );
        $("main > h2").first().after($seccion);
    }

    // ---------- Tarea 8 ----------
    generarClasificaciones() {
        const $seccion = $("<section></section>");
        $seccion.append($("<h3></h3>").text("Clasificaciones"));

        const clasificaciones = [
            ["Clasificación de la etapa", "tres_primeros_clasificados_etapa"],
            ["Clasificación general", "tres_primeros_clasificados_general"],
            ["Clasificación general por equipos", "tres_primeros_equipos"]
        ];

        clasificaciones.forEach(([titulo, etiqueta]) => {
            const $ol = $("<ol></ol>");
            const formatear = (d) => this.formatearDuracion(d);

            this.$xmlDoc.find(etiqueta).children().each(function () {
                const nombre = $(this).children("nombre").text().trim();
                if (!nombre) return;
                const dif = $(this).children("diferencia_tiempo").text().trim();
                const texto = dif ? `${nombre} (+${formatear(dif)})` : nombre;
                $ol.append($("<li></li>").text(texto));
            });

            $seccion.append($("<h4></h4>").text(titulo), $ol);
        });

        $("main").append($seccion);
    }

    // ---------- Tarea 9 ----------
    generarMultimedia() {
        const $seccion = $("<section></section>");
        $seccion.append($("<h3></h3>").text("Multimedia"));

        this.$xmlDoc.find("fotografías > fotografía").each(function (i) {
            const ruta = $(this).text().trim();
            if (ruta) {
                $seccion.append($("<img>").attr("src", ruta).attr("alt", `Fotografía ${i + 1} de la etapa`));
            }
        });

        this.$xmlDoc.find("vídeos > vídeo").each(function () {
            const ruta = $(this).text().trim();
            if (ruta) {
                $seccion.append($("<video></video>").attr("src", ruta).attr("controls", ""));
            }
        });

        this.$xmlDoc.find("podcasts > podcast").each(function () {
            const ruta = $(this).text().trim();
            if (ruta) {
                $seccion.append($("<audio></audio>").attr("src", ruta).attr("controls", ""));
            }
        });

        $("main").append($seccion);
    }

    // ---------- Tarea 10 ----------
    generarAltimetria() {
        const $seccion = $("<section></section>");
        $seccion.append(
            $("<h3></h3>").text("Altimetría"),
            $("<img>").attr("src", "xml/altimetria.svg").attr("alt", "Perfil altimétrico de la etapa")
        );
        $("main").append($seccion);
    }

    // ---------- Tarea 11 ----------
    limpiarSelector() {
        $("label[for='archivoXML']").remove();
        $("#archivoXML").remove();
    }
}

const etapa = new Etapa();