# Obras por Impuestos Antioquia

App ciudadana (PWA) de **Vibras Positivas HM** que explica cómo funciona Obras por Impuestos, con foco en Antioquia y el Bajo Cauca.

- **Hoy:** noticias que se actualizan solas (robot cada 30 min + búsqueda en vivo al abrir) y lo dicho en la Mesa OxI Bajo Cauca y Nordeste (4 dic 2026).
- **Cómo funciona:** Opción Fiducia, Opción Convenio y cómo se presenta un proyecto (MGA Web → ART → ENC → DNP), con plazos de la ART y calculadora.
- **Antioquia:** subregiones PDET, buscador de municipios y obras con fotos reales.
- **Cifras:** cupo CONFIS, resultados 2018–2026 por sector (ART), empresas que más aportan.
- **Reconstrucción OXI-R:** sismo del 10 de agosto de 2026 y Decreto Legislativo 1389.
- **Novedades, preguntas frecuentes y derecho de petición** a ART, Gobernación y alcaldía en un solo envío.
- Español e inglés.

## Robot
`.github/workflows/robot.yml` corre `scripts/robot.mjs` cada 30 minutos: trae noticias (Bing News y Google News), descarga la foto de cada nota, fotos de Wikimedia Commons de los municipios y crea `og.jpg` (vista previa al compartir). Sus commits llevan `[skip netlify]` para no gastar créditos; la app lee los datos desde `raw.githubusercontent.com` con respaldo a la copia local.

Publicación: https://obras-por-impuestos-antioquia.netlify.app/
