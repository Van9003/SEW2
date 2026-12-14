class Ciudad{
    /**
     * @param {string} nombre - Nombre de la ciudad.
     * @param {string} pais - País donde se encuentra.
     * @param {string} gentilicio - Gentilicio de sus habitantes.
     */
    constructor(nombre, pais, gentilicio) {
        this.nombre = nombre;
        this.pais = pais;
        this.gentilicio = gentilicio;
        this.poblacion = 0;
        this.coordenadas = { latitud: 0, longitud: 0 };
    }

    /**
     * Asigna los valores para los atributos restantes (población y coordenadas).
     * Permite pasar las coordenadas como objeto {latitud, longitud} o como dos valores numéricos.
     * @param {number} poblacion - Número de habitantes.
     * @param {{latitud: number, longitud: number}|number} coordenadas - Objeto coordenadas o latitud.
     * @param {number} [longitud] - Longitud (si se pasan latitud y longitud por separado).
     */
    rellenarAtributos(poblacion, coordenadas, longitud) {
        this.poblacion = poblacion;
        if (typeof coordenadas === "object" && coordenadas !== null) {
            this.coordenadas = coordenadas;
        } else if (longitud !== undefined) {
            this.coordenadas = { latitud: coordenadas, longitud: longitud };
        }
    }

    /**
     * Devuelve el nombre de la ciudad en forma de texto.
     * @returns {string}
     */
    getCiudad() {
        return this.nombre;
    }

    /**
     * Devuelve el nombre del país en forma de texto.
     * @returns {string}
     */
    getPais() {
        return this.pais;
    }

    /**
     * Devuelve la información secundaria de la ciudad (gentilicio y población)
     * estructurada en una lista no ordenada (<ul>) de HTML5 en una cadena.
     * @returns {string}
     */
    getInformacionSecundaria() {
        return `<ul>\n` +
               `    <li>Gentilicio: ${this.gentilicio}</li>\n` +
               `    <li>Población: ${this.poblacion} habitantes</li>\n` +
               `</ul>`;
    }

    /**
     * Inserta un nuevo párrafo (<p>) con la información de las coordenadas
     * dentro del primer elemento <section> del documento HTML.
     */
    escribeCoordenadas() {
        const primeraSeccion = document.querySelector("section:first-of-type");
        if (primeraSeccion) {
            const parrafo = document.createElement("p");
            parrafo.textContent = `Coordenadas: Latitud ${this.coordenadas.latitud}, Longitud ${this.coordenadas.longitud}`;
            primeraSeccion.appendChild(parrafo);
        } else {
            console.warn("No se encontró ninguna etiqueta <section> en el documento.");
        }
    }

    getMeteorologia() {
        const apiKey = "a6458866697af754870238c1d13f02e1";
        const url = "https://api.openweathermap.org/data/2.5/weather";

        $.ajax({
            dataType: "xml",
            url: url,
            method: "GET",
            data: {
                lat: this.coordenadas.latitud,
                lon: this.coordenadas.longitud,
                units: "metric",
                lang: "es",
                mode: "xml",
                appid: apiKey
            },
            success: (datos) => {
                this.procesarXML(datos);
                this.mostrarMeteorologia();
            },
            error: (xhr) => { console.error(xhr.status, xhr.responseText);}
        });
    }

    procesarXML(datos) {
        const $xml = $(datos);

        const amanecerUTC = $xml.find("city > sun").attr("rise");
        const atardecerUTC = $xml.find("city > sun").attr("set");

        const horaAmanecer = new Date(amanecerUTC + "Z").toLocaleTimeString("es-ES", {
            hour: "2-digit",
            minute: "2-digit"
        });
        const horaAtardecer = new Date(atardecerUTC + "Z").toLocaleTimeString("es-ES", {
            hour: "2-digit",
            minute: "2-digit"
        });

        this.meteoActual = {
            temperatura: $xml.find("temperature").attr("value"),
            sensacion: $xml.find("feels_like").attr("value"),
            humedad: $xml.find("humidity").attr("value"),
            presion: $xml.find("pressure").attr("value"),
            vientoVelocidad: $xml.find("wind > speed").attr("value"),
            vientoDireccion: $xml.find("wind > direction").attr("name") || ($xml.find("wind > direction").attr("value") + "°"),
            amanecer: horaAmanecer,
            atardecer: horaAtardecer,
            icono: $xml.find("weather").attr("icon"),
            descripcion: $xml.find("weather").attr("value")
        };
    }

    mostrarMeteorologia() {
        if (!this.meteoActual) return;

        const hoy = new Date();
        const dia = String(hoy.getDate()).padStart(2, "0");
        const mes = String(hoy.getMonth() + 1).padStart(2, "0");
        const anio = hoy.getFullYear();
        const fechaFormateada = `${dia}/${mes}/${anio}`;

        const $seccion = $("<section></section>");
        const $encabezado = $("<h3></h3>").text(`El tiempo meteorológico hoy (${fechaFormateada})`);

        const urlIcono = `https://openweathermap.org/img/wn/${this.meteoActual.icono}@2x.png`;
        const $icono = $("<img>")
            .attr("src", urlIcono)
            .attr("alt", this.meteoActual.descripcion || "Icono del tiempo actual");

        const $lista = $("<ul></ul>");
        $lista.append($("<li></li>").text(`Temperatura actual: ${this.meteoActual.temperatura} °C`));
        $lista.append($("<li></li>").text(`Sensación térmica: ${this.meteoActual.sensacion} °C`));
        $lista.append($("<li></li>").text(`Humedad: ${this.meteoActual.humedad} %`));
        $lista.append($("<li></li>").text(`Presión atmosférica: ${this.meteoActual.presion} hPa`));
        $lista.append($("<li></li>").text(`Velocidad del viento: ${this.meteoActual.vientoVelocidad} m/s`));
        $lista.append($("<li></li>").text(`Dirección del viento: ${this.meteoActual.vientoDireccion}`));
        $lista.append($("<li></li>").text(`Hora de salida del sol: ${this.meteoActual.amanecer}`));
        $lista.append($("<li></li>").text(`Hora de puesta del sol: ${this.meteoActual.atardecer}`));

        $seccion.append($encabezado, $icono, $lista);
        $("main").append($seccion);
    }
}

const ciudadEtapa = new Ciudad("Gruissan-Aude","Francia","Gruissanes");
ciudadEtapa.rellenarAtributos(5032,{ latitud: 43.1075, longitud: 3.0847 })

const seccionCiudad = document.createElement("section");

const encabezadoH3 = document.createElement("h3");
encabezadoH3.textContent = `${ciudadEtapa.getCiudad()} (${ciudadEtapa.getPais()})`;
seccionCiudad.appendChild(encabezadoH3);

seccionCiudad.insertAdjacentHTML("beforeend", ciudadEtapa.getInformacionSecundaria());

const encabezadosH2 = document.querySelectorAll("h2");
const h2Meteorologia = Array.from(encabezadosH2).find(h2 => 
    h2.textContent.toLowerCase().includes("meteorolog")
) || document.querySelector("h2");

if (h2Meteorologia) {
    h2Meteorologia.insertAdjacentElement("afterend", seccionCiudad);
} else {
    document.body.appendChild(seccionCiudad);
}

ciudadEtapa.escribeCoordenadas();

ciudadEtapa.getMeteorologia();