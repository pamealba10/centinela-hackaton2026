import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import actions, coordinator, metrics, shipments, simulation, support

app = FastAPI(title="Centinela API")

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (shipments, actions, coordinator, support, metrics, simulation):
    app.include_router(r.router)


@app.get("/health")
def health():
    return {"status": "ok", "service": "centinela-api"}
