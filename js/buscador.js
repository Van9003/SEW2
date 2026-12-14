class Buscador {
    constructor() {
        this.lupa = document.querySelector("search label img");
        this.campo = document.querySelector("search input");

        // Clic sobre la lupa: realiza la búsqueda
        if (this.lupa) {
            this.lupa.addEventListener("click", this.buscar.bind(this));
        }

        // Tecla Intro en el campo de búsqueda: realiza la búsqueda
        if (this.campo) {
            this.campo.addEventListener("keypress", (evento) => {
                if (evento.key === "Enter") {
                    this.buscar();
                }
            });
        }
    }

    /**
     * Busca el texto introducido en todos los nodos de texto del body
     * y resalta cada aparición con el elemento <mark>
     */
    buscar() {
        this.limpiar_busqueda();

        const resultados = [];
        const texto = this.campo ? this.campo.value.trim() : "";

        if (texto === "") return;

        // Se escapan los caracteres especiales para buscar el texto literal
        const textoEscapado = texto.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
        const regexp = new RegExp(textoEscapado, "gi");

        const recorrido = document.createTreeWalker(document.querySelector("body"), NodeFilter.SHOW_TEXT);

        let nodo = recorrido.nextNode();
        while (nodo) {
            // Con el flag 'g', test() guarda la posición: se reinicia en cada nodo
            regexp.lastIndex = 0;
            if (regexp.test(nodo.textContent)) {
                resultados.push(nodo);
            }
            nodo = recorrido.nextNode();
        }

        resultados.forEach((node) => {
            const new_text = node.textContent.replaceAll(regexp, "<mark>$&</mark>");

            // Se sustituye solo el nodo de texto (no todo el padre) para no
            // borrar enlaces u otros elementos que compartan el mismo padre
            const plantilla = document.createElement("template");
            plantilla.innerHTML = new_text;
            node.replaceWith(plantilla.content);
        });
    }

    /**
     * Elimina los <mark> de una búsqueda anterior conservando su texto
     */
    limpiar_busqueda() {
        const marcas = document.querySelectorAll("mark");
        marcas.forEach((marca) => {
            marca.replaceWith(document.createTextNode(marca.textContent));
        });

        document.querySelector("body").normalize();
    }
}

const buscador = new Buscador();
