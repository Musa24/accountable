from fastapi import APIRouter

from backend.deps import Conn
from backend.services import dashboard as service

router = APIRouter()


@router.get("/dashboard")
def dashboard(conn: Conn) -> dict:
    return service.dashboard(conn)
