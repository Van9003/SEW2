class Menu {
    constructor() {
        this.boton = document.querySelector("header > button");
        this.menu = document.querySelector("header nav") || document.querySelector("nav");

        if (this.boton) {
            this.boton.addEventListener("click", this.desplegar.bind(this));
        }
    }

    desplegar() {
        const nav = document.querySelector("nav");
        if (!nav || !this.boton) return;

        const estaAbierto = nav.classList.toggle("abierto");

        this.boton.textContent = estaAbierto ? "x" : "☰";

        this.boton.setAttribute("aria-expanded", estaAbierto ? "true" : "false");
    }
}

const menu = new Menu();