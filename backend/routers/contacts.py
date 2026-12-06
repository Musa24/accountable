from fastapi import APIRouter, Query, Response

from backend.deps import Conn, FilterId, Params, RecordId
from backend.schemas import ContactCreate, ContactPatch
from backend.services import contacts as service
from backend.services import deletes, timelines

router = APIRouter()


@router.get("/contacts")
def list_contacts(
    conn: Conn, params: Params, status: str | None = None, organization_id: FilterId = None
) -> dict:
    return service.list_contacts(conn, params, status=status, organization_id=organization_id)


@router.post("/contacts", status_code=201)
def create_contact(conn: Conn, body: ContactCreate) -> dict:
    return service.create_contact(conn, body.model_dump())


@router.get("/contacts/{contact_id}")
def get_contact(conn: Conn, contact_id: RecordId) -> dict:
    return service.get_contact(conn, contact_id)


@router.patch("/contacts/{contact_id}")
def update_contact(conn: Conn, contact_id: RecordId, body: ContactPatch) -> dict:
    return service.update_contact(conn, contact_id, body.model_dump(exclude_unset=True))


@router.get("/contacts/{contact_id}/delete-preview")
def contact_delete_preview(conn: Conn, contact_id: RecordId) -> dict:
    return deletes.contact_preview(conn, contact_id)


@router.delete("/contacts/{contact_id}", status_code=204)
def delete_contact(conn: Conn, contact_id: RecordId) -> Response:
    deletes.delete_contact(conn, contact_id)
    return Response(status_code=204)


@router.get("/contacts/{contact_id}/timeline")
def contact_timeline(
    conn: Conn, contact_id: RecordId, offset: int = Query(0, ge=0), limit: int = Query(30, ge=1, le=100)
) -> dict:
    return timelines.contact_timeline(conn, contact_id, offset, limit)
