#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Asignatura: Software y Estándares para la Web
Archivo: xml2altimetria.py
Descripción: Generación de altimetria.svg a partir de etapaEsquema.xml
             mediante expresiones XPath y programación orientada a objetos (OOP).
"""

import xml.etree.ElementTree as ET
import sys


class Svg:
    """Clase encargada de construir y escribir la estructura del archivo SVG."""

    def __init__(self, ancho=1200, alto=600):
        self.ancho = ancho
        self.alto = alto
        self.elementos = []

    def escribir_prologo(self, titulo="Altimetría de la Etapa"):
        """Escribe el encabezado XML/SVG con viewBox y estilos integrados."""
        prologo = f"""<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg"
     version="1.1"
     width="{self.ancho}"
     height="{self.alto}"
     viewBox="0 0 {self.ancho} {self.alto}">
  <style>
    .titulo {{ font-family: sans-serif; font-size: 20px; font-weight: bold; fill: #111; }}
    .subtitulo {{ font-family: sans-serif; font-size: 13px; fill: #555; }}
    .eje {{ stroke: #222; stroke-width: 2; }}
    .rejilla {{ stroke: #e0e0e0; stroke-width: 1; stroke-dasharray: 4,4; }}
    .texto-eje {{ font-family: sans-serif; font-size: 11px; fill: #444; }}
    .perfil-suelo {{ fill: #fde8d0; stroke: #d35400; stroke-width: 2.5; stroke-linejoin: round; }}
    .linea-hito {{ stroke: #888; stroke-width: 1.2; stroke-dasharray: 2,2; }}
    .punto-puerto {{ fill: #27ae60; stroke: #fff; stroke-width: 2; }}
    .punto-sprint {{ fill: #2980b9; stroke: #fff; stroke-width: 2; }}
    .texto-hito {{ font-family: sans-serif; font-size: 11px; font-weight: 600; }}
  </style>
  <rect width="100%" height="100%" fill="#ffffff" />
  <text x="{self.ancho / 2}" y="35" text-anchor="middle" class="titulo">{titulo}</text>
"""
        self.elementos.append(prologo)

    def escribir_linea(self, x1, y1, x2, y2, clase="eje"):
        """Añade una línea simple (ejes, divisiones o cotas)."""
        linea = f'  <line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" class="{clase}" />'
        self.elementos.append(linea)

    def escribir_texto(self, x, y, texto, clase="texto-eje", ancla="middle", rotacion=0):
        """Añade un elemento de texto, soportando rotación vertical (rotate(-90, x, y))."""
        if rotacion != 0:
            transform = f' transform="rotate({rotacion}, {x:.1f}, {y:.1f})"'
        else:
            transform = ""
        elem_texto = f'  <text x="{x:.1f}" y="{y:.1f}" text-anchor="{ancla}" class="{clase}"{transform}>{texto}</text>'
        self.elementos.append(elem_texto)

    def escribir_polilinea_perfil(self, puntos_perfil, x_salida, x_meta, y_base):
        """
        Crea la polilínea con efecto suelo cerrado para simular el relieve montañoso.
        """
        coords_str = " ".join([f"{x:.1f},{y:.1f}" for x, y in puntos_perfil])
        # Cierre del polígono bajando a la cota base en meta y volviendo a la salida
        coords_cerradas = f"{coords_str} {x_meta:.1f},{y_base:.1f} {x_salida:.1f},{y_base:.1f}"
        
        poli = f'  <polyline points="{coords_cerradas}" class="perfil-suelo" />'
        self.elementos.append(poli)

    def escribir_marcador_hito(self, x, y, nombre, subtexto, y_base, tipo="puerto"):
        """Dibuja el punto singular (puerto/sprint) con su línea auxiliar y texto vertical."""
        # Línea discontinua vertical desde el hito hasta el suelo
        self.escribir_linea(x, y, x, y_base, clase="linea-hito")
        
        # Círculo indicador
        clase_punto = "punto-puerto" if tipo == "puerto" else "punto-sprint"
        circulo = f'  <circle cx="{x:.1f}" cy="{y:.1f}" r="4.5" class="{clase_punto}" />'
        self.elementos.append(circulo)

        # Texto vertical rotado a -90 grados
        color_texto = "#1e8449" if tipo == "puerto" else "#1b4f72"
        etiqueta = f"{nombre} ({subtexto})"
        # Se desplaza 8px en Y para separarlo del círculo y 4px en X para centrado de línea
        elem_t = f'  <text x="{x + 4:.1f}" y="{y - 8:.1f}" text-anchor="start" transform="rotate(-90, {x + 4:.1f}, {y - 8:.1f})" class="texto-hito" fill="{color_texto}">{etiqueta}</text>'
        self.elementos.append(elem_t)

    def escribir_epilogo(self):
        """Cierra el elemento principal del archivo SVG."""
        self.elementos.append("</svg>")

    def guardar(self, ruta_archivo):
        """Escribe todos los elementos acumulados en el archivo destino."""
        with open(ruta_archivo, "w", encoding="utf-8") as f:
            f.write("\n".join(self.elementos))


class Xml2Altimetria:
    """Clase principal que procesa etapaEsquema.xml con XPath y escala las coordenadas."""

    def __init__(self, archivo_xml="etapaEsquema.xml", archivo_svg="altimetria.svg"):
        self.archivo_xml = archivo_xml
        self.archivo_svg = archivo_svg
        self.arbol = None
        self.raiz = None
        self.ns = {"uniovi": "http://www.uniovi.es"}

        # Márgenes del lienzo SVG
        self.ancho_canvas = 1200
        self.alto_canvas = 600
        self.margen_izq = 80
        self.margen_der = 50
        self.margen_sup = 80
        self.margen_inf = 70

        # Dimensiones de la zona gráfica de dibujo
        self.ancho_grafica = self.ancho_canvas - self.margen_izq - self.margen_der
        self.alto_grafica = self.alto_canvas - self.margen_sup - self.margen_inf
        self.y_base = self.alto_canvas - self.margen_inf

    def cargar_arbol_dom(self):
        """Carga y parsea el archivo XML en un árbol DOM."""
        try:
            self.arbol = ET.parse(self.archivo_xml)
            self.raiz = self.arbol.getroot()
        except FileNotFoundError:
            print(f"Error: no se encontró el archivo '{self.archivo_xml}'.")
            sys.exit(1)
        except ET.ParseError as e:
            print(f"Error de sintaxis XML en '{self.archivo_xml}': {e}")
            sys.exit(1)

    def _extraer_altitud(self, nodo_padre):
        """Obtiene el float de altitud de cualquier contenedor mediante XPath."""
        nodo_alt = nodo_padre.find("uniovi:altitud_coord", self.ns)
        return float(nodo_alt.text.strip()) if nodo_alt is not None else 0.0

    def procesar(self):
        """Extrae distancias y altitudes mediante XPath, calcula escalas y genera el SVG."""
        self.cargar_arbol_dom()

        # 1. Datos informativos de cabecera con XPath
        nodo_nombre = self.raiz.find("uniovi:nombre", self.ns)
        nodo_inicio = self.raiz.find("uniovi:lugar_inicio", self.ns)
        nodo_llegada = self.raiz.find("uniovi:lugar_llegada", self.ns)
        nodo_longitud = self.raiz.find("uniovi:longitud", self.ns)

        nombre_etapa = nodo_nombre.text.strip() if nodo_nombre is not None else "Perfil Altimétrico"
        inicio = nodo_inicio.text.strip() if nodo_inicio is not None else "Salida"
        llegada = nodo_llegada.text.strip() if nodo_llegada is not None else "Meta"
        distancia_total = float(nodo_longitud.text.strip()) if nodo_longitud is not None else 0.0

        titulo_completo = f"Perfil Altimétrico: {nombre_etapa} ({inicio} → {llegada})"

        # 2. Extracción de puntos de la etapa: lista de tuplas (distancia, altitud)
        puntos_etapa = []
        hitos_especiales = []  # Tuplas: (distancia, altitud, nombre, subtexto, tipo)

        # A) Salida (Km 0)
        nodo_salida = self.raiz.find(".//uniovi:lugar_salida_coordenadas", self.ns)
        if nodo_salida is not None:
            alt_salida = self._extraer_altitud(nodo_salida)
            puntos_etapa.append((0.0, alt_salida))

        # B) Hitos (Puertos y Sprints)
        nodos_hitos = self.raiz.findall(".//uniovi:hitos/uniovi:hito", self.ns)
        for hito in nodos_hitos:
            puerto = hito.find("uniovi:puerto", self.ns)
            sprint = hito.find("uniovi:sprint_intermedio", self.ns)

            if puerto is not None:
                coord = puerto.find("uniovi:coord_hito", self.ns)
                dist_nodo = puerto.find("uniovi:distancia_salida", self.ns)
                alt = self._extraer_altitud(coord)
                dist = float(dist_nodo.text.strip()) if dist_nodo is not None else 0.0
                cat = puerto.attrib.get("categoría", "Montaña")

                puntos_etapa.append((dist, alt))
                hitos_especiales.append((dist, alt, f"Puerto ({cat})", f"{alt:.0f}m", "puerto"))

            elif sprint is not None:
                coord = sprint.find("uniovi:coord_hito", self.ns)
                dist_nodo = sprint.find("uniovi:distancia_salida", self.ns)
                alt = self._extraer_altitud(coord)
                dist = float(dist_nodo.text.strip()) if dist_nodo is not None else 0.0

                puntos_etapa.append((dist, alt))
                hitos_especiales.append((dist, alt, "Sprint Intermedio", f"Km {dist:.1f}", "sprint"))

        # C) Puntos anónimos de paso
        nodos_anonimos = self.raiz.findall(".//uniovi:puntos_anónimos/uniovi:punto_anónimo", self.ns)
        for p in nodos_anonimos:
            alt = self._extraer_altitud(p)
            dist_nodo = p.find("uniovi:distancia_salida", self.ns)
            dist = float(dist_nodo.text.strip()) if dist_nodo is not None else 0.0
            puntos_etapa.append((dist, alt))

        # D) Meta (Km distancia_total)
        nodo_meta = self.raiz.find(".//uniovi:lugar_llegada_coordenadas", self.ns)
        if nodo_meta is not None:
            alt_meta = self._extraer_altitud(nodo_meta)
            puntos_etapa.append((distancia_total, alt_meta))

        # Ordenar cronológicamente por distancia acumulada
        puntos_etapa.sort(key=lambda p: p[0])

        # Asegurar distancia máxima para la escala
        if distancia_total <= 0:
            distancia_total = max([p[0] for p in puntos_etapa]) if puntos_etapa else 100.0

        # Cálculo de altitud máxima redondeada hacia arriba para escala vertical
        max_alt_real = max([p[1] for p in puntos_etapa]) if puntos_etapa else 1000.0
        # Redondeo superior al siguiente múltiplo de 250m para un eje estético
        alt_max_escala = max(500.0, ((int(max_alt_real) // 250) + 1) * 250.0)

        # 3. Funciones de transformación afín a píxeles SVG
        def x_a_pixel(dist_km):
            return self.margen_izq + (dist_km / distancia_total) * self.ancho_grafica

        def y_a_pixel(alt_m):
            return self.y_base - (alt_m / alt_max_escala) * self.alto_grafica

        # 4. Generación gráfica con la clase Svg
        svg = Svg(ancho=self.ancho_canvas, alto=self.alto_canvas)
        svg.escribir_prologo(titulo=titulo_completo)

        # Subtítulo con datos generales
        svg.escribir_texto(
            self.ancho_canvas / 2,
            55,
            f"Distancia Total: {distancia_total:.1f} km | Cota Máxima: {max_alt_real:.0f} m",
            clase="subtitulo",
            ancla="middle"
        )

        # A) Ejes principales y Rejilla
        svg.escribir_linea(self.margen_izq, self.margen_sup, self.margen_izq, self.y_base, clase="eje")
        svg.escribir_linea(self.margen_izq, self.y_base, self.margen_izq + self.ancho_grafica, self.y_base, clase="eje")

        # Escala horizontal (cada 20 o 25 km)
        paso_km = 20 if distancia_total <= 150 else 25
        km_actual = 0
        while km_actual <= distancia_total:
            x_km = x_a_pixel(km_actual)
            svg.escribir_linea(x_km, self.margen_sup, x_km, self.y_base, clase="rejilla")
            svg.escribir_linea(x_km, self.y_base, x_km, self.y_base + 5, clase="eje")
            svg.escribir_texto(x_km, self.y_base + 20, f"{km_actual} km", clase="texto-eje", ancla="middle")
            km_actual += paso_km

        # Escala vertical (divisiones de 250m o 500m)
        paso_m = 250 if alt_max_escala <= 1500 else 500
        m_actual = 0
        while m_actual <= alt_max_escala:
            y_m = y_a_pixel(m_actual)
            svg.escribir_linea(self.margen_izq, y_m, self.margen_izq + self.ancho_grafica, y_m, clase="rejilla")
            svg.escribir_linea(self.margen_izq - 5, y_m, self.margen_izq, y_m, clase="eje")
            svg.escribir_texto(self.margen_izq - 10, y_m + 4, f"{int(m_actual)} m", clase="texto-eje", ancla="end")
            m_actual += paso_m

        # B) Polilínea del perfil (efecto relieve con suelo)
        puntos_pixeles = [(x_a_pixel(d), y_a_pixel(a)) for d, a in puntos_etapa]
        if puntos_pixeles:
            x_inicio_px = x_a_pixel(0.0)
            x_fin_px = x_a_pixel(distancia_total)
            svg.escribir_polilinea_perfil(puntos_pixeles, x_inicio_px, x_fin_px, self.y_base)

        # C) Marcadores de Hitos (Puertos y Sprints) con textos verticales
        for dist, alt, nom, sub, tipo in hitos_especiales:
            x_h = x_a_pixel(dist)
            y_h = y_a_pixel(alt)
            svg.escribir_marcador_hito(x_h, y_h, nom, sub, self.y_base, tipo=tipo)

        # Cierre y guardado
        svg.escribir_epilogo()
        svg.guardar(self.archivo_svg)
        print(f"Archivo SVG generado exitosamente: '{self.archivo_svg}'")


class App:
    """Punto de entrada de ejecución desde consola."""

    @staticmethod
    def run():
        xml_in = "etapaEsquema.xml"
        svg_out = "altimetria.svg"

        if len(sys.argv) > 1:
            xml_in = sys.argv[1]
        if len(sys.argv) > 2:
            svg_out = sys.argv[2]

        conversor = Xml2Altimetria(xml_in, svg_out)
        conversor.procesar()


if __name__ == "__main__":
    App.run()