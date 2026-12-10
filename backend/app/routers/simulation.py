from fastapi import APIRouter
from pydantic import BaseModel

from ..state import world

router = APIRouter(prefix="/simulation", tags=["simulation"])


class AdvanceBody(BaseModel):
    hours: float = 6


@router.get("/clock")
def clock():
    return {"now": world.now}


@router.post("/advance")
def advance(body: AdvanceBody):
    world.advance(body.hours)
    return {"now": world.now}


@router.post("/reset")
def reset():
    world.reset()
    return {"now": world.now}
