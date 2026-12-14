class Noticias {
    constructor(busqueda) {
        this.busqueda = busqueda;
        this.url = "https://api.thenewsapi.com/v1/news/all";
        this.noticias = [];
    }

    buscar() {
        const apiToken = "WqNCneNttsRB4Frss4iB46ZSz4oaXbDqo5SkyfHN";
        const urlCompleta = `${this.url}?api_token=${apiToken}&search=${encodeURIComponent(this.busqueda)}&language=es`;

        fetch(urlCompleta)
            .then((respuesta) => {
                if (!respuesta.ok) {
                    throw new Error(`Error HTTP: ${respuesta.status}`);
                }
                return respuesta.json();
            })
            .then((datosJSON) => {
                this.procesarInformacion(datosJSON);
                this.mostrarNoticias();
            })
            .catch((error) => {
                console.error("Error al obtener las noticias:", error);
                $("main").append("<p>No se pudieron cargar las noticias en este momento.</p>");
            });
    }

    procesarInformacion(datos) {
        this.noticias = [];

        if (!datos.data || datos.data.length === 0) {
            console.warn("TheNewsApi no ha devuelto noticias para esa búsqueda.");
            return;
        }

        datos.data.forEach((item) => {
            this.noticias.push({
                titular: item.title,
                entradilla: item.description || item.snippet || "Sin descripción disponible.",
                enlace: item.url,
                fuente: item.source
            });
        });
    }

    mostrarNoticias() {
        if (this.noticias.length === 0) return;

        const $seccion = $("<section></section>");
        const $tituloSeccion = $("<h2></h2>").text("Noticias");
        $seccion.append($tituloSeccion);

        this.noticias.forEach((noticia) => {
            const $articulo = $("<article></article>");
            const $titular = $("<h3></h3>").text(noticia.titular);
            const $entradilla = $("<p></p>").text(noticia.entradilla);
            const $enlace = $("<a></a>")
                .attr("href", noticia.enlace)
                .attr("target", "_blank")
                .attr("rel", "noopener noreferrer")
                .text(`Leer noticia completa (${noticia.fuente})`);

            $articulo.append($titular, $entradilla, $enlace);
            $seccion.append($articulo);
        });

        $("main").append($seccion);
    }
}

const noticias = new Noticias("Vuelta a España |DECATHLON CMA CGM TEAM");
noticias.buscar();