from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import actions, coordinator, metrics, shipments, simulation, support

app = FastAPI(title="Centinela API")

# Necesario para que el frontend (otro puerto) pueda llamar a la API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (shipments, actions, coordinator, support, metrics, simulation):
    app.include_router(r.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "centinela-api"}
