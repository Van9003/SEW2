class Carrusel {
    constructor(busqueda) {
        this.busqueda = busqueda;
        this.actual = 0;
        this.maximo = 4; 
        this.fotografias = []; 
    }

    getFotografias() {
        const flickrAPI = "https://api.flickr.com/services/feeds/photos_public.gne?jsoncallback=?";
        
        $.getJSON(flickrAPI, {
            tags: this.busqueda,
            tagmode: "any",
            format: "json"
        })
        .done((data) => {
            this.procesarJSONFotografias(data);
            this.mostrarFotografias();
        })
        .fail(() => {
            $("main").append("<p>Error al cargar las imágenes desde Flickr.</p>");
        });
    }

    procesarJSONFotografias(datos) {
        this.fotografias = [];
        
        for (let i = 0; i <= this.maximo && i < datos.items.length; i++) {
            const item = datos.items[i];
            
            const url640 = item.media.m.replace("_m.", "_z.");
            
            this.fotografias.push({
                titulo: item.title || "Fotografía de La Vuelta 2026",
                url: url640
            });
        }
    }

    mostrarFotografias() {
        if (this.fotografias.length === 0) return;

        const fotoInicial = this.fotografias[this.actual];

        const $articulo = $("<article></article>");
        const $encabezado = $("<h2></h2>").text("Instantáneas de LaVuelta");
        const $imagen = $("<img>")
            .attr("src", fotoInicial.url)
            .attr("alt", fotoInicial.titulo);

        $articulo.append($encabezado, $imagen);

        $("main > h2").first().after($articulo);        
        setInterval(this.cambiarFotografia.bind(this), 3000);
    }

    cambiarFotografia() {
        this.actual++;
        if (this.actual > this.maximo) {
            this.actual = 0;
        }

        const fotoSiguiente = this.fotografias[this.actual];

        $("article h2 + img")
            .attr("src", fotoSiguiente.url)
            .attr("alt", fotoSiguiente.titulo);
    }
}