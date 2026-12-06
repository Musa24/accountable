from fastapi import APIRouter, Response

from backend.deps import Conn, Params, RecordId
from backend.schemas import OrganizationCreate, OrganizationPatch
from backend.services import deletes
from backend.services import organizations as service

router = APIRouter()


@router.get("/organizations")
def list_organizations(conn: Conn, params: Params) -> dict:
    return service.list_organizations(conn, params)


@router.post("/organizations", status_code=201)
def create_organization(conn: Conn, body: OrganizationCreate) -> dict:
    return service.create_organization(conn, body.model_dump())


@router.get("/organizations/{organization_id}")
def get_organization(conn: Conn, organization_id: RecordId) -> dict:
    return service.get_organization(conn, organization_id)


@router.patch("/organizations/{organization_id}")
def update_organization(conn: Conn, organization_id: RecordId, body: OrganizationPatch) -> dict:
    return service.update_organization(conn, organization_id, body.model_dump(exclude_unset=True))


@router.get("/organizations/{organization_id}/delete-preview")
def organization_delete_preview(conn: Conn, organization_id: RecordId) -> dict:
    return deletes.organization_preview(conn, organization_id)


@router.delete("/organizations/{organization_id}", status_code=204)
def delete_organization(conn: Conn, organization_id: RecordId) -> Response:
    deletes.delete_organization(conn, organization_id)
    return Response(status_code=204)


@router.get("/industries")
def industries(conn: Conn) -> list[str]:
    return service.industries(conn)
