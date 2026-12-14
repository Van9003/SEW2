class Formulario {
    constructor() {
        this.puntuacion = 0;
        this.usuario = "";
        this.dureza = "";
        this.descripcion = "";

        this.form = document.querySelector("main form");
        if (!this.form) return;

        // El evento submit cubre tanto el clic en el botón como pulsar Enter
        this.form.addEventListener("submit", this.analizar.bind(this));

        // Checkbox excluyentes: al marcar uno se desmarcan los del mismo grupo (name)
        const checkboxes = this.form.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach((chk) => {
            chk.addEventListener("change", (e) => {
                if (e.target.checked) {
                    checkboxes.forEach((otro) => {
                        if (otro !== e.target && otro.name === e.target.name) {
                            otro.checked = false;
                        }
                    });
                }
            });
        });
    }

    /**
     * Comprueba las respuestas del formulario y calcula la puntuación
     * @param {Event} event
     */
    analizar(event) {
        event.preventDefault();

        const form = this.form;
        this.puntuacion = 0;

        const inputUsuario = form.querySelector('input[name="nombre-estudiante"]');
        const inputDureza = form.querySelector('input[name="dureza-etapa"]');
        const inputDescripcion = form.querySelector('textarea[name="descripcion-etapa"]');

        this.usuario = inputUsuario?.value.trim() || "Usuario";
        this.dureza = inputDureza ? inputDureza.value : "0";
        this.descripcion = inputDescripcion?.value.trim() || "Sin descripción";

        // Respuestas correctas de la etapa 3 (Gruissan-Aude - Font Romeu)
        const valor = (selector) => form.querySelector(selector)?.value.trim() ?? "";

        if (valor('input[name="numero-etapa"]') === "3") this.puntuacion++;
        if (valor('input[name="fecha-etapa"]') === "2026-08-24") this.puntuacion++;
        if (valor('select[name="ciudad-salida"]') === "gruissan-aude") this.puntuacion++;
        if (valor('select[name="ciudad-llegada"]') === "font-romeu") this.puntuacion++;
        if (valor('input[name="tipo-etapa"]:checked') === "media-montana") this.puntuacion++;
        if (valor('input[name="hito"]:checked') === "puerto") this.puntuacion++;
        if (Number(valor('input[name="longitud-etapa"]')) === 174) this.puntuacion++;
        if (Number(valor('input[name="desnivel-etapa"]')) === 2676) this.puntuacion++;

        this.calificar();
    }

    /**
     * Muestra la calificación en un párrafo justo debajo del formulario
     */
    calificar() {
        // Si ya había una calificación anterior, se reutiliza en vez de añadir otra
        let parrafoCalificacion = this.form.nextElementSibling;
        if (parrafoCalificacion?.dataset.calificacion === undefined) {
            parrafoCalificacion = document.createElement("p");
            parrafoCalificacion.dataset.calificacion = "";
            this.form.insertAdjacentElement("afterend", parrafoCalificacion);
        }

        parrafoCalificacion.textContent = `${this.usuario} has obtenido ${this.puntuacion} puntos, la dureza que has asignado a la etapa es ${this.dureza} y tu descripción ${this.descripcion}`;
    }
}

const formulario = new Formulario();
