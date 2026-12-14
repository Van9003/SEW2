#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Asignatura: Software y Estándares para la Web
Archivo: xml2kml.py
Descripción: Generación de etapa.kml a partir de etapaEsquema.xml mediante XPath y OOP.
"""

import xml.etree.ElementTree as ET
import sys


class Kml:
    """Clase encargada de construir y escribir la estructura del archivo KML."""

    def __init__(self, titulo="Planimetría de la Etapa"):
        self.titulo = titulo
        self.lineas = []

    def escribir_prologo(self):
        """Escribe el encabezado XML/KML y define la paleta de estilos requerida."""
        prologo = f"""<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>{self.titulo}</name>
    <description>Planimetría generada desde etapaEsquema.xml</description>

    <!-- Salida y Meta: Rojo (aabbggrr -> ff0000ff) -->
    <Style id="estiloRojo">
      <IconStyle>
        <color>ff0000ff</color>
        <scale>1.3</scale>
        <Icon>
          <href>http://maps.google.com/mapfiles/kml/paddle/red-circle.png</href>
        </Icon>
      </IconStyle>
    </Style>

    <!-- Puertos de Montaña: Verde (aabbggrr -> ff00aa00) -->
    <Style id="estiloVerde">
      <IconStyle>
        <color>ff00aa00</color>
        <scale>1.1</scale>
        <Icon>
          <href>http://maps.google.com/mapfiles/kml/paddle/grn-circle.png</href>
        </Icon>
      </IconStyle>
    </Style>

    <!-- Sprints Intermedios: Azul (aabbggrr -> ffff0000) -->
    <Style id="estiloAzul">
      <IconStyle>
        <color>ffff0000</color>
        <scale>1.1</scale>
        <Icon>
          <href>http://maps.google.com/mapfiles/kml/paddle/blu-circle.png</href>
        </Icon>
      </IconStyle>
    </Style>

    <!-- Puntos Anónimos: Amarillo (aabbggrr -> ff00ffff) -->
    <Style id="estiloAmarillo">
      <IconStyle>
        <color>ff00ffff</color>
        <scale>0.8</scale>
        <Icon>
          <href>http://maps.google.com/mapfiles/kml/paddle/ylw-circle.png</href>
        </Icon>
      </IconStyle>
    </Style>

    <!-- Línea del recorrido -->
    <Style id="estiloLinea">
      <LineStyle>
        <color>ff0000ff</color>
        <width>4</width>
      </LineStyle>
    </Style>
"""
        self.lineas.append(prologo)

    def escribir_marcador(self, nombre, estilo_id, lon, lat, alt, descripcion=""):
        """Añade un punto geográfico (Placemark) con orden KML: longitud,latitud,altitud."""
        marcador = f"""    <Placemark>
      <name>{nombre}</name>
      <description>{descripcion}</description>
      <styleUrl>#{estilo_id}</styleUrl>
      <Point>
        <coordinates>{lon},{lat},{alt}</coordinates>
      </Point>
    </Placemark>"""
        self.lineas.append(marcador)

    def escribir_linea(self, coordenadas_ordenadas):
        """Añade la polilínea completa de la etapa siguiendo el orden del recorrido."""
        coordenadas_str = "\n          ".join(
            [f"{lon},{lat},{alt}" for lon, lat, alt in coordenadas_ordenadas]
        )
        linea = f"""    <Placemark>
      <name>Recorrido de la Etapa</name>
      <styleUrl>#estiloLinea</styleUrl>
      <LineString>
        <extrude>1</extrude>
        <tessellate>1</tessellate>
        <coordinates>
          {coordenadas_str}
        </coordinates>
      </LineString>
    </Placemark>"""
        self.lineas.append(linea)

    def escribir_epilogo(self):
        """Cierra el documento KML."""
        self.lineas.append("  </Document>\n</kml>")

    def guardar(self, ruta_archivo):
        """Vuelca el contenido acumulado al archivo físico."""
        with open(ruta_archivo, "w", encoding="utf-8") as f:
            f.write("\n".join(self.lineas))


class Xml2Kml:
    """Clase principal encargada de procesar el archivo XML mediante expresiones XPath."""

    def __init__(self, archivo_xml="etapaEsquema.xml", archivo_kml="etapa.kml"):
        self.archivo_xml = archivo_xml
        self.archivo_kml = archivo_kml
        self.arbol = None
        self.raiz = None
        # Namespace oficial según el targetNamespace de tu XSD
        self.ns = {"uniovi": "http://www.uniovi.es"}

    def cargar_arbol_dom(self):
        """Parsea el archivo XML y genera el árbol DOM en memoria."""
        try:
            self.arbol = ET.parse(self.archivo_xml)
            self.raiz = self.arbol.getroot()
        except FileNotFoundError:
            print(f"Error: no se encontró el archivo '{self.archivo_xml}'.")
            sys.exit(1)
        except ET.ParseError as e:
            print(f"Error de sintaxis XML en '{self.archivo_xml}': {e}")
            sys.exit(1)

    def _extraer_coordenadas(self, nodo_padre):
        """Extrae (longitud, latitud, altitud) de un nodo contenedor mediante XPath."""
        lat = nodo_padre.find("uniovi:latitud_coord", self.ns).text.strip()
        lon = nodo_padre.find("uniovi:longitud_coord", self.ns).text.strip()
        alt = nodo_padre.find("uniovi:altitud_coord", self.ns).text.strip()
        return float(lon), float(lat), float(alt)

    def procesar(self):
        """Extrae los elementos con expresiones XPath y genera el archivo KML."""
        self.cargar_arbol_dom()

        # 1. Metadatos generales
        nodo_nombre = self.raiz.find("uniovi:nombre", self.ns)
        nodo_inicio = self.raiz.find("uniovi:lugar_inicio", self.ns)
        nodo_llegada = self.raiz.find("uniovi:lugar_llegada", self.ns)

        nombre_etapa = nodo_nombre.text.strip() if nodo_nombre is not None else "Etapa"
        lugar_salida = nodo_inicio.text.strip() if nodo_inicio is not None else "Salida"
        lugar_meta = nodo_llegada.text.strip() if nodo_llegada is not None else "Meta"

        kml = Kml(titulo=nombre_etapa)
        kml.escribir_prologo()

        # Lista de puntos para el LineString ordenados por distancia (km): (km, lon, lat, alt)
        puntos_recorrido = []

        # 2. SALIDA (Color Rojo)
        nodo_salida = self.raiz.find(".//uniovi:lugar_salida_coordenadas", self.ns)
        if nodo_salida is not None:
            lon_s, lat_s, alt_s = self._extraer_coordenadas(nodo_salida)
            kml.escribir_marcador(f"Salida: {lugar_salida}", "estiloRojo", lon_s, lat_s, alt_s, "Inicio de la etapa")
            puntos_recorrido.append((0.0, lon_s, lat_s, alt_s))

        # 3. HITOS: PUERTOS (Verde) y SPRINTS (Azul)
        nodos_hitos = self.raiz.findall(".//uniovi:hitos/uniovi:hito", self.ns)
        for idx, hito in enumerate(nodos_hitos, start=1):
            puerto = hito.find("uniovi:puerto", self.ns)
            sprint = hito.find("uniovi:sprint_intermedio", self.ns)

            if puerto is not None:
                coord_nodo = puerto.find("uniovi:coord_hito", self.ns)
                dist_nodo = puerto.find("uniovi:distancia_salida", self.ns)
                lon, lat, alt = self._extraer_coordenadas(coord_nodo)
                dist = float(dist_nodo.text.strip()) if dist_nodo is not None else 0.0
                categoria = puerto.attrib.get("categoría", "Montaña")

                desc = f"Puerto de categoría {categoria} - Km {dist}"
                kml.escribir_marcador(f"Puerto (Cat. {categoria})", "estiloVerde", lon, lat, alt, desc)
                puntos_recorrido.append((dist, lon, lat, alt))

            elif sprint is not None:
                coord_nodo = sprint.find("uniovi:coord_hito", self.ns)
                dist_nodo = sprint.find("uniovi:distancia_salida", self.ns)
                lon, lat, alt = self._extraer_coordenadas(coord_nodo)
                dist = float(dist_nodo.text.strip()) if dist_nodo is not None else 0.0

                desc = f"Sprint Intermedio - Km {dist}"
                kml.escribir_marcador("Sprint Intermedio", "estiloAzul", lon, lat, alt, desc)
                puntos_recorrido.append((dist, lon, lat, alt))

        # 4. PUNTOS ANÓNIMOS (Amarillo, acotados a un rango de 20 a 30 puntos)
        nodos_anonimos = self.raiz.findall(".//uniovi:puntos_anónimos/uniovi:punto_anónimo", self.ns)
        total_anonimos = len(nodos_anonimos)

        if total_anonimos > 30:
            paso = total_anonimos / 25
            seleccionados = [nodos_anonimos[int(i * paso)] for i in range(25)]
        else:
            seleccionados = nodos_anonimos

        for i, punto in enumerate(seleccionados, start=1):
            lon, lat, alt = self._extraer_coordenadas(punto)
            dist_nodo = punto.find("uniovi:distancia_salida", self.ns)
            dist = float(dist_nodo.text.strip()) if dist_nodo is not None else 0.0

            kml.escribir_marcador(f"Punto anónimo {i}", "estiloAmarillo", lon, lat, alt, f"Km {dist}")
            puntos_recorrido.append((dist, lon, lat, alt))

        # 5. META (Color Rojo)
        nodo_meta = self.raiz.find(".//uniovi:lugar_llegada_coordenadas", self.ns)
        nodo_longitud_etapa = self.raiz.find("uniovi:longitud", self.ns)
        distancia_total = float(nodo_longitud_etapa.text.strip()) if nodo_longitud_etapa is not None else 9999.0

        if nodo_meta is not None:
            lon_m, lat_m, alt_m = self._extraer_coordenadas(nodo_meta)
            kml.escribir_marcador(f"Meta: {lugar_meta}", "estiloRojo", lon_m, lat_m, alt_m, "Fin de la etapa")
            puntos_recorrido.append((distancia_total, lon_m, lat_m, alt_m))

        # 6. LÍNEA DEL RECORRIDO ORDENADA
        # Se ordenan todos los puntos por distancia_salida para evitar zigzags
        puntos_recorrido.sort(key=lambda p: p[0])
        coords_ordenadas = [(p[1], p[2], p[3]) for p in puntos_recorrido]

        if coords_ordenadas:
            kml.escribir_linea(coords_ordenadas)

        kml.escribir_epilogo()
        kml.guardar(self.archivo_kml)
        print(f"Archivo '{self.archivo_kml}' generado correctamente.")
        print(f"Total puntos marcados: {len(puntos_recorrido)} (incluyendo salida, meta, hitos y anónimos).")


if __name__ == "__main__":
    app = Xml2Kml()
    app.procesar()