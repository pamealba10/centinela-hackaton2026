# Bitácora de IA — Centinela Traxion

## Prompt 1 — Motor de señales y priorización de riesgo

**Prompt:** "Soy gerente de experiencia al cliente en una empresa de última milla (Traxion/Redpack). Define la propuesta de valor, los roles de usuario y un motor de señales tempranas con puntaje de 0 a 100 (Alto, Medio, Normal) para detectar envíos que van a fallar horas antes de que el cliente se queje."

**Qué devolvió:** 6 indicadores con pesos numéricos (estancamiento en hub >12 h, ventana comprometida, reintentos previos, anomalía en cierre GPS, frustración por rastreos repetidos e historial de zona), además de un cálculo de ROI mensual y una matriz de acciones por rol.

**Qué corregimos:** acotamos los 30–40 envíos sugeridos a 4 casos estrella representativos (`TRX-2048`, `TRX-2052`, `TRX-2057`, `TRX-2061`) y adaptamos las señales a los datos disponibles en nuestro JSON (inactividad en ruta, congestión de zona y proximidad de ventana de entrega).

**Qué rechazamos:** el botón sugerido de "Avanzar tiempo +6 h" y el mapa interactivo con Leaflet en la vista del coordinador, porque añadían complejidad visual innecesaria para un MVP de 24 horas; los sustituimos por tarjetas de estado por zona y filtros rápidos.

---

## Prompt 2 — Vistas operativas de WhatsApp, Coordinador y Soporte

**Prompt:** "Crea las vistas funcionales `app/whatsapp/page.tsx`, `app/coordinador/page.tsx` y `app/soporte/page.tsx` en Next.js y TypeScript conectadas a `types/index.ts` y los JSON locales (`envios.json`, `repartidores.json`, `zonas.json`), manteniendo la estética de la Torre de control para notificar por WhatsApp, reasignar repartidores y dar contexto previo en soporte."

**Qué devolvió:** tres pantallas interactivas integradas con los datos del proyecto: WhatsApp con cola de riesgo y 3 plantillas editables en burbuja de chat; Coordinador con filtros por zona, desglose de señales y reasignación de unidad; y Soporte con buscador por guía, bitácora de rastreo, guion sugerido y notas internas.

**Qué corregimos:** alineamos los nombres de propiedades con los contratos reales de `types/index.ts` (`resultadoScore.nivel`, `resultadoScore.puntaje`, `ventanaEntrega`), unificamos los tokens de color (`risk-high`, `risk-medium`, `risk-normal`) y eliminamos `package-lock.json` para respetar el `pnpm-lock.yaml` original en Git.

**Qué rechazamos:** que la IA redacte mensajes libres sin supervisión hacia el cliente o conectar APIs externas en tiempo real; restringimos WhatsApp a plantillas aprobadas con edición manual y mantuvimos toda la operación sobre datos mock locales y estado en memoria.


## Prompt 3 — Creación y conexión del Backend
**Prompt:** "Hola quiero crear un proyecto, para la parte del backend quiero usar python y un modelo de ia, el proyecto debe de resolver la problematica que existe dentro de una empresa respecto a clientes en riesgo en donde se diseñe la solucion que pueda detectar señales tempranas y sugiera acciones preventivas. Para la parte del backend, me puedes decir por donde debo de empezar.

**Qué devolvió:** La estructura en forma de un diagrama con los diferentes archivos que se usarian en la carpeta de backend, cada archivo con código en python especificando la funcionalidad. Asi como diferentes opciones para el funcionamiento de los endpoints y poder conectaar el front con el back.

**Qué rechazamos:** que la IA tomaara la decicion de que herramientas usar, asi como hacer las conexiones de forma automatica, se utilizó vercel para desplegar el frontend y para el servidor de backend se utilizó la herramienta de render, las dos fueron configuradas manualmente, ajustando cada una para que hubiera una conexión exitosa.

