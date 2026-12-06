from fastapi import APIRouter, Response

from backend.deps import Conn, RecordId
from backend.schemas import ActivityCreate, ActivityPatch
from backend.services import activities as service

router = APIRouter()


@router.post("/activities", status_code=201)
def create_activity(conn: Conn, body: ActivityCreate) -> dict:
    return service.create_activity(conn, body.model_dump())


@router.patch("/activities/{activity_id}")
def update_activity(conn: Conn, activity_id: RecordId, body: ActivityPatch) -> dict:
    return service.update_activity(conn, activity_id, body.model_dump(exclude_unset=True))


@router.delete("/activities/{activity_id}", status_code=204)
def delete_activity(conn: Conn, activity_id: RecordId) -> Response:
    service.delete_activity(conn, activity_id)
    return Response(status_code=204)
