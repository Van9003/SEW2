class Equipo {
    /**
     * Constructor que recibe los datos principales del equipo
     * @param {string} nombre - Nombre oficial del equipo
     * @param {string} codigoUCI - Código UCI de tres letras
     * @param {string} pais - País al que representa
     */
    constructor(nombre, codigoUCI, pais) {
        this.nombre = nombre;
        this.codigoUCI = codigoUCI;
        this.pais = pais;
        
        // Llamada automática o manual para inicializar el resto de atributos
        this.rellenarAtributos();
    }

    /**
     * Rellena el valor del resto de atributos existentes del equipo
     */
    rellenarAtributos() {
        this.director = "DESSEL Cyril / JANNEL Didier";
        this.categoria = "UCI WorldTeam";
        this.paginaWeb = "https://www.lavuelta.es/es/equipo/DCT/decathlon-cma-cgm-team"
    }

    /**
     * Devuelve en forma de texto el nombre del equipo y su código UCI
     * @returns {string}
     */
    datosBasicos() {
        return `Equipo: ${this.nombre} (Código UCI: ${this.codigoUCI})`;
    }

    /**
     * Devuelve en forma de texto el nombre del país al que representa
     * @returns {string}
     */
    getPais() {
        return `País: ${this.pais}`;
    }

    /**
     * Devuelve la información secundaria (director y categoría) con la estructura
     * de una lista no ordenada de HTML5 dentro de una cadena.
     * @returns {string}
     */
    getInformacionSecundaria() {
        return `<ul>
                    <li>Director del equipo: ${this.director}</li>
                    <li>Categoría: ${this.categoria}</li>
                </ul>`;
    }

    /**
     * Escribe en el documento, en la primera sección, la dirección de la ficha
     * del equipo en la página web oficial de La Vuelta.
     */
    getPaginaWeb() {
        const primeraSeccion = document.querySelector("section");

        if (primeraSeccion) {
            const parrafo = document.createElement("p");
            parrafo.textContent = "Ficha oficial en La Vuelta: ";

            const enlace = document.createElement("a");
            enlace.href = this.paginaWeb;
            enlace.textContent = this.paginaWeb;

            parrafo.appendChild(enlace);
            primeraSeccion.appendChild(parrafo);
        }
    }

    async leerEquipo() {
        try {
            const respuesta = await fetch("js/lavuelta.json");
            if (!respuesta.ok) {
                throw new Error("No se pudo cargar el fichero lavuelta.json");
            }
            const datos = await respuesta.json();

            // Filtramos buscando el equipo cuyo codigo_uci coincida con this.codigoUCI
            const infoEquipo = datos.equipos.find(
                (eq) => eq.codigo_uci === this.codigoUCI
            );

            if (infoEquipo?.corredores) {
                this.alinearCiclistas(infoEquipo.corredores);
                this.mostrarAlineacion();
            }
        } catch (error) {
            console.error("Error al leer el fichero JSON:", error);
        }
    }

    alinearCiclistas(corredores) {
        this.alineacion = [];
        corredores.forEach((corredor) => {
            const nuevoCiclista = new Ciclista(
                corredor.dorsal,
                corredor.nombre,
                corredor.apellidos,
                corredor.fecha_nacimiento,
                corredor.nacionalidad,
                corredor.nacionalidad_codigo
            );
            this.alineacion.push(nuevoCiclista);
        });
    }

    mostrarAlineacion() {
        const secciones = document.querySelectorAll("main section");
        const seccionAlineacion = secciones.length > 1 ? secciones[1] : secciones[0];

        if (!seccionAlineacion) return;

        const alineacionOrdenada = [...this.alineacion].sort(
            (a, b) => a.getDorsal() - b.getDorsal()
        );

        alineacionOrdenada.forEach((ciclista) => {
            const cardCiclista = `
                <article>
                    <picture>
                        <img src="multimedia/ciclismo.png" width:"300" height"455" alt="Imagen del ciclista"/>
                    </picture>
                    <h4>${ciclista.getNombreCompleto()}</h4>
                    <p>Dorsal: ${ciclista.getDorsal()}</p>
                    <p>${ciclista.getInformacionAdicional()}</p>
                </article>`;
            seccionAlineacion.insertAdjacentHTML("beforeend", cardCiclista);
        });
    }
}


    const equipo = new Equipo("DECATHLON CMA CGM TEAM", "DCT", "Francia");

    const seccionEquipo = document.createElement("section");

    const h3Equipo = document.createElement("h3");
    h3Equipo.textContent = `${equipo.datosBasicos()} - ${equipo.getPais()}`;
    seccionEquipo.appendChild(h3Equipo);

    seccionEquipo.insertAdjacentHTML("beforeend", equipo.getInformacionSecundaria());

    const encabezadosH2 = document.querySelectorAll("h2");
    let h2Equipo = null;

    for (const h2 of encabezadosH2) {
        if (h2.textContent.trim() === "DECATHLON CMA CGM TEAM") {
            h2Equipo = h2;
            break;
        }
    }

    if (h2Equipo) {
        h2Equipo.after(seccionEquipo);
    }

    equipo.getPaginaWeb();

    equipo.leerEquipo();
