from fastapi import APIRouter

from backend.deps import Conn
from backend.services import pipeline as service

router = APIRouter()


@router.get("/pipeline")
def pipeline(conn: Conn) -> dict:
    return service.board(conn)
