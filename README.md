# Centinela Traxion

Centinela es un MVP para prevenir incidencias en entregas.
Combina una interfaz Next.js con una API FastAPI que calcula riesgos, propone acciones,
genera mensajes y simula la operación logística.

## Qué resuelve

El sistema centraliza la operación de una entrega y que nos permite:

- Detectar paquetes estancados o con una ETA comprometida.
- Priorizar envíos por nivel de riesgo.
- Reasignar repartidores desde el coordinador.
- Crear mensajes preventivos para el destinatario.
- Registrar respuestas simuladas del destinatario.
- Abrir casos de soporte y resolver disputas.
- Ejecutar acciones automáticas y registrar incidentes evitados.

## Tecnologías usadas en el proyecto

### Frontend

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Zustand
- pnpm

La interfaz se encuentra en la carpeta `Frontend/`.

### Backend

- Python
- FastAPI
- Pydantic
- Uvicorn
- pytest
- HTTPX
- Anthropic API opcional

La API se encuentra en `backend/`.

## Arquitectura

```text
Usuario
  |
  v
Next.js - páginas y componentes
  |
  | HTTP / JSON
  v
FastAPI - rutas y reglas del sistema
  |
  +-- seed.py: crea el mundo inicial
  +-- state.py: conserva el estado en memoria
  +-- scoring.py: calcula el riesgo
  +-- actions.py: ejecuta acciones y mensajes
  +-- llm.py: mejora textos opcionalmente
```

El frontend consulta la API, adapta las respuestas y las muestra en las pantallas.
No usa una base de datos persistente en este MVP.

## Repositorio del Frontend y capturas de pantalla

El Frontend se creó originalmente en otro repositorio, y luego se integro con el Backend en uno nuevo.  


**Repositorio de origen del Frontend:** https://github.com/saraiceleste/centinela-traxion-becalos

### Capturas de pantalla:

![Captura del repositorio inicial de Centinela Traxion](Frontend/public/img/traxion01.png)

![Captura del repositorio inicial de Centinela Traxion](Frontend/public/img/traxion02.png)







| Vista | Captura |
|---|---|
| Torre de control | *![Captura del repositorio inicial de Centinela Traxion](Frontend/public/img/traxion03.png)* |
| Coordinador |  *![Captura del repositorio inicial de Centinela Traxion](Frontend/public/img/traxion04.png)* |
| WhatsApp |  *![Captura del repositorio inicial de Centinela Traxion](Frontend/public/img/traxion05.png)* |
| Soporte |  *![Captura del repositorio inicial de Centinela Traxion](Frontend/public/img/traxion06.png)* |




## Colaboración del Equipo

### Integrantes:

#### *Rosario Itzel Gómez Rodríguez - Frontend*
#### *Sarai Celeste Virgen Montes  - Frontend*
#### *Pamela Michelle Alba López - Backend*

**Centinela Traxion** es el resultado del trabajo colaborativo del equipo. Este repositorio reúne la base del proyecto y su desarrollo posterior como un MVP funcional.

- **Diseño inicial y arquitectura del frontend:** **Itzel Gómez** y **Sarai Celeste** desarrollaron y diseñaron la propuesta inicial, la estructura, la lógica y los flujos principales para la plataforma. El trabajo de esa etapa se puede consultar en el [repositorio inicial centinela-traxion-becalos](https://github.com/saraiceleste/centinela-traxion-becalos).
- **Backend y consolidación técnica:** A partir de los archivos base del repositorio inicial, **Pamela Alba** creó este nuevo repositorio para continuar el desarrollo e integrar los servicios del backend con la aplicación. El backend, está construido con FastAPI, ofrece endpoints para consultar envíos, calcular niveles de riesgo, coordinar repartidores, ejecutar acciones operativas y gestionar mensajes y casos de soporte.
- **Interfaz y operación:** El frontend, desarrollado con Next.js, presenta la información del backend en la torre de control y en los apartados de Coordinador, WhatsApp y Soporte. Permite consultar envíos y su contexto, así como interactuar con los flujos disponibles en el MVP.

Actualmente, el backend utiliza datos simulados y mantiene el estado en memoria; todavía no cuenta con una base de datos persistente. Cada integrante contribuyó desde su área para resolver los retos del desarrollo y llevar la plataforma a una versión integrada y funcional.






## Requisitos para su uso

- Windows 10 u 11
- Python 3.11 o posterior
- Node.js 20 o posterior
- pnpm

Para instalar pnpm con Corepack:

```powershell
corepack enable
corepack prepare pnpm@12.3.4 --activate
```

## Instalación

Desde la carpeta `centinela`:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
cd ..

cd Frontend
pnpm install
```

## Variables de entorno

### Frontend

Copia el ejemplo:

```powershell
Copy-Item .env.example .env.local
```

Configura:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000
```

Esta variable indica la dirección de FastAPI.

### Backend

El LLM es opcional. Si no se configura una clave, el sistema usa plantillas locales.

Se puede crear `backend/.env` con:

```env
ANTHROPIC_API_KEY=
LLM_MODEL=claude-haiku-5-5
LLM_TIMEOUT_SECONDS=4
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

No se debe compartir ni subir al repositorio la clave real.

## Ejecutar el proyecto

### Terminal 1: backend

Desde la raíz del proyecto:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

API:

- <http://127.0.0.1:8000>
- Documentación Swagger: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/health>

### Terminal 2: frontend

Desde la raíz del proyecto:

```powershell
cd Frontend
pnpm dev
```

Abre:

- <http://localhost:3000>

Si el puerto `8000` está ocupado, inicia FastAPI en otro puerto y actualiza
`NEXT_PUBLIC_API_URL` en `Frontend/.env.local`.

## Cómo se crean los datos

El backend no usa `Frontend/data` como fuente de operación.

Al iniciar FastAPI:

1. `app/seed.py` crea zonas, repartidores y 40 envíos simulados.
2. `app/state.py` guarda el estado actual en memoria.
3. `app/scoring.py` calcula el riesgo de cada envío.
4. Las rutas exponen ese estado como respuestas JSON.

El estado inicial contiene:

- 6 envíos de riesgo alto.
- 10 envíos de riesgo medio.
- 24 envíos normales.

Ejemplo:

```text
seed.py
  -> crea Shipment
  -> world.risk(Shipment)
  -> devuelve score, level y señales
  -> GET /shipments las entrega al frontend
```

## Motor de riesgo

`backend/app/scoring.py` revisa los eventos del envío y suma puntos.

### Reglas principales

| Señal | Puntos |
|---|---:|
| Paquete estancado en hub o ruta | 35 |
| Ventana comprometida | 30 |
| Intentos o reprogramaciones | 25 |
| Entrega dudosa sin evidencia | 40 |
| Destinatario frustrado | 20 |
| Histórico problemático de la zona | 10 |

El puntaje máximo es 100.

Clasificación:

```text
0 a 39  = normal
40 a 69 = medio
70 a 100 = alto
```

Las señales no solo producen un número: también generan mensajes y acciones
aplicables.

## Acciones disponibles

El catálogo se encuentra en `backend/app/actions.py`.

| Acción | Resultado |
|---|---|
| `VERIFY_HUB` | Verifica el paquete y mejora el riesgo del estancamiento |
| `NOTIFY_NEW_WINDOW` | Cambia la ventana y espera confirmación del cliente |
| `OFFER_PICKUP` | Permite reprogramar o recoger el paquete |
| `VALIDATE_DELIVERY` | Pregunta si realmente se recibió la entrega |
| `ESCALATE_SUPPORT` | Abre o actualiza un caso prioritario |
| `REQUIRE_PROOF` | Exige prueba de entrega futura en una zona |

Una acción solo puede ejecutarse si la señal que la activa está presente.
También se impide ejecutar una acción única dos veces sobre el mismo envío.

## Uso de la plataforma

### 1. Torre de control

Ruta: `/`

Permite:

- Ver los contadores por nivel de riesgo.
- Revisar los envíos prioritarios.
- Ordenar visualmente por puntaje.
- Abrir el detalle con `/envio/{shipment_id}`.

Datos utilizados:

```text
GET /shipments
GET /shipments/{shipment_id}
```

### 2. Coordinador

Ruta: `/coordinador`

Permite:

- Consultar repartidores y sus cargas.
- Revisar envíos sin asignar.
- Ver zonas y su índice de incidencias.
- Reasignar un envío a un repartidor de la misma zona.
- Ejecutar una acción preventiva.

Datos utilizados:

```text
GET /coordinator/routes
POST /coordinator/reassign
POST /shipments/{shipment_id}/actions/{action}/execute
```

Ejemplo de reasignación:

```json
{
  "shipment_id": "RP-1007",
  "courier_id": "R2"
}
```

El backend verifica que el repartidor exista, pertenezca a la zona,
tenga capacidad y no esté ya asignado al envío.

### 3. WhatsApp

Ruta: `/whatsapp`

Permite:

- Seleccionar envíos prioritarios.
- Consultar mensajes de entrada y salida.
- Ejecutar acciones que generan mensajes.
- Responder desde el rol simulado del destinatario.

Datos utilizados:

```text
GET /shipments/{shipment_id}/messages
POST /shipments/{shipment_id}/actions/{action}/execute
POST /shipments/{shipment_id}/messages/reply
```

Ejemplo de respuesta:

```json
{
  "option": "Sí, lo recibí"
}
```

La respuesta solo es válida si coincide con uno de los botones del último
mensaje pendiente.

### 4. Soporte

Ruta: `/soporte`

Permite:

- Consultar casos abiertos, disputas y casos resueltos.
- Revisar el destinatario, vendedor, resumen y señales.
- Abrir el contexto completo del envío.

Datos utilizados:

```text
GET /support/queue
GET /shipments/{shipment_id}
```

Los casos suelen aparecer después de validar una entrega, escalar frustración
o rechazar una nueva ventana.

## Flujo de ejemplo

Ejemplo con el envío `RP-1001`:

1. `seed.py` crea el envío estancado en un hub.
2. `scoring.py` calcula que lleva más de 12 horas sin movimiento.
3. La API asigna 35 puntos por estancamiento y también puede sumar riesgos.
4. El frontend muestra el envío como de riesgo alto.
5. El coordinador ejecuta `VERIFY_HUB`.
6. FastAPI registra la acción y recalcula el riesgo.
7. El sistema genera un mensaje con la nueva ETA.
8. El usuario puede enviar una nueva ventana al destinatario.
9. La respuesta del destinatario vuelve a actualizar el estado.
10. Las métricas indican si el incidente fue evitado.

## Endpoints principales

| Método | Ruta | Uso |
|---|---|---|
| GET | `/health` | Verificar que la API está activa |
| GET | `/shipments` | Listar envíos |
| GET | `/shipments/{id}` | Consultar detalle de un envío |
| GET | `/coordinator/routes` | Obtener repartidores, cargas y zonas |
| POST | `/coordinator/reassign` | Reasignar un repartidor |
| POST | `/shipments/{id}/actions/{action}/execute` | Ejecutar acción |
| GET | `/shipments/{id}/messages` | Consultar conversación |
| POST | `/shipments/{id}/messages/reply` | Simular respuesta del destinatario |
| GET | `/support/queue` | Consultar casos de soporte |
| POST | `/automation/run` | Ejecutar acciones automáticas |
| GET | `/metrics/summary` | Obtener métricas |
| GET | `/metrics/actions` | Obtener bitácora de acciones |
| POST | `/simulation/advance` | Avanzar el reloj |
| POST | `/simulation/reset` | Reiniciar la simulación |

## Modelo LLM opcional

`backend/app/llm.py` permite usar Anthropic para mejorar redacción de:

- Mensajes enviados al destinatario.
- Resúmenes para soporte.

El LLM no calcula el riesgo. No reemplaza `scoring.py`.

Si falta clave, la API falla o la respuesta es inválida:

- El sistema usa la plantilla fija.
- La plataforma sigue funcionando sin Internet.
- Se marca el origen como `template`.

## Pruebas

### Backend

Desde `backend`:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pytest -q
```

Las pruebas cubren:

- Cálculo y transición de riesgos.
- Respuestas del cliente.
- Reasignación.
- Automatización.
- Casos de soporte.
- LLM con fallback a plantilla.

### Frontend

Desde `Frontend`:

```powershell
pnpm build
```

El proyecto Next.js debe compilar todas las rutas:

- `/`
- `/coordinador`
- `/whatsapp`
- `/soporte`
- `/envio/[id]`

## Persistencia y limitaciones

Esta versión es un MVP en memoria.

Al reiniciar FastAPI se pierden:

- Reasignaciones.
- Mensajes.
- Casos de soporte.
- Acciones ejecutadas.
- Incidentes prevenidos.
- Avances del reloj de simulación.

Para llevar el proyecto a producción se requiere integrar:

- Base de datos persistente.
- Autenticación y roles.
- API real de WhatsApp Business.
- Eventos de rastreo reales.
- Auditoría persistente.
- Monitoreo.
- WebSockets o Server-Sent Events para actualizaciones en tiempo real.

## Solución de problemas

### El frontend dice que no puede conectar

Comprueba:

1. Que Uvicorn esté ejecutándose.
2. Que `NEXT_PUBLIC_API_URL` apunte al puerto correcto.
3. Que FastAPI permita el origen `http://localhost:3000`.
4. Que no haya otro proceso usando el puerto `8000`.

### El puerto 8000 está ocupado

Inicia FastAPI en `8001`:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

Después configura:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8001
```

Reinicia `pnpm dev` para cargar la nueva variable.

### El frontend no muestra datos nuevos

Detén el servidor Next.js y reinícialo:

```powershell
pnpm dev
```

Las variables `NEXT_PUBLIC_*` se cargan al iniciar Next.js.
