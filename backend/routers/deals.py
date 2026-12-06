from fastapi import APIRouter, Query, Response

from backend.deps import Conn, FilterId, Params, RecordId
from backend.schemas import DealCreate, DealMove, DealPatch
from backend.services import deals as service
from backend.services import deletes, timelines

router = APIRouter()


@router.get("/deals")
def list_deals(
    conn: Conn,
    params: Params,
    stage: str | None = None,
    organization_id: FilterId = None,
    contact_id: FilterId = None,
) -> dict:
    return service.list_deals(conn, params, stage=stage, organization_id=organization_id, contact_id=contact_id)


@router.post("/deals", status_code=201)
def create_deal(conn: Conn, body: DealCreate) -> dict:
    return service.create_deal(conn, body.model_dump())


@router.get("/deals/{deal_id}")
def get_deal(conn: Conn, deal_id: RecordId) -> dict:
    return service.get_deal(conn, deal_id)


@router.patch("/deals/{deal_id}")
def update_deal(conn: Conn, deal_id: RecordId, body: DealPatch) -> dict:
    return service.update_deal(conn, deal_id, body.model_dump(exclude_unset=True))


@router.post("/deals/{deal_id}/move")
def move_deal(conn: Conn, deal_id: RecordId, body: DealMove) -> dict:
    return service.move_deal(conn, deal_id, body.stage, body.before_deal_id)


@router.get("/deals/{deal_id}/delete-preview")
def deal_delete_preview(conn: Conn, deal_id: RecordId) -> dict:
    return deletes.deal_preview(conn, deal_id)


@router.delete("/deals/{deal_id}", status_code=204)
def delete_deal(conn: Conn, deal_id: RecordId) -> Response:
    deletes.delete_deal(conn, deal_id)
    return Response(status_code=204)


@router.get("/deals/{deal_id}/timeline")
def deal_timeline(
    conn: Conn, deal_id: RecordId, offset: int = Query(0, ge=0), limit: int = Query(30, ge=1, le=100)
) -> dict:
    return timelines.deal_timeline(conn, deal_id, offset, limit)
