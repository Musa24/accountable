"""Errors the services raise, and the handlers that turn them into plain answers.

422 {"errors": {"name": "Enter a name"}}   a field is wrong
404 {"error": "Deal not found"}            a record is missing, or the address's id can't name one
409 {"error": "..."}                       an action is refused
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class NotFound(Exception):
    def __init__(self, what: str):
        super().__init__(f"{what} not found")
        self.message = f"{what} not found"


class Refused(Exception):
    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class FieldErrors(Exception):
    def __init__(self, errors: dict[str, str]):
        super().__init__(str(errors))
        self.errors = errors


# The message for a field whose value is missing or of the wrong kind.
FIELD_MESSAGES: dict[str, str] = {
    "name": "Enter a name",
    "email": "Enter an email address, like name@company.com",
    "value": "Enter a whole number of dollars, 0 or more",
    "probability": "Enter a whole percent from 0 to 100",
    "close_date": "Enter a close date",
    "organization_id": "Choose an organization",
    "contact_id": "Choose a contact",
    "deal_id": "Choose a deal",
    "stage": "Choose a stage",
    "status": "Choose lead, qualified or customer",
    "type": "Choose note, call or email",
    "description": "Enter a description",
    "occurred_at": "Enter when it happened",
    "follow_up_date": "Enter a follow-up date",
    "done": "Done is either ticked or not",
    "page": "Enter a page number of 1 or more",
    "page_size": "Show 25, 50 or 100 rows a page",
    "order": "Order is asc or desc",
    "offset": "Enter an offset of 0 or more",
    "limit": "Enter a limit from 1 to 100",
    "before_deal_id": "Choose a deal to put it above",
}


def _field_of(loc: tuple) -> str:
    names = [part for part in loc if isinstance(part, str) and part not in ("body", "query", "path")]
    return names[-1] if names else "body"


def _message(error: dict, field: str) -> str:
    if error.get("type") == "value_error":
        message = str(error.get("msg", ""))
        return message.removeprefix("Value error, ")
    if field == "body":
        return "Send the record as JSON"
    return FIELD_MESSAGES.get(field, "Check this value")


def validation_errors(errors: list[dict]) -> dict[str, str]:
    result: dict[str, str] = {}
    for error in errors:
        field = _field_of(tuple(error.get("loc", ())))
        result.setdefault(field, _message(error, field))
    return result


RECORD_NAMES = {
    "organization_id": "Organization",
    "contact_id": "Contact",
    "deal_id": "Deal",
    "activity_id": "Activity",
}


def _bad_address(errors: list[dict]) -> str | None:
    """The record an address names, such as /api/deals/abc, when its id can't belong to one."""
    for error in errors:
        loc = tuple(error.get("loc", ()))
        if loc and loc[0] == "path":
            return RECORD_NAMES.get(_field_of(loc), "Record")
    return None


def install(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _invalid(_request: Request, exc: RequestValidationError) -> JSONResponse:
        errors = list(exc.errors())
        what = _bad_address(errors)
        if what is not None:
            return JSONResponse(status_code=404, content={"error": NotFound(what).message})
        return JSONResponse(status_code=422, content={"errors": validation_errors(errors)})

    @app.exception_handler(FieldErrors)
    async def _fields(_request: Request, exc: FieldErrors) -> JSONResponse:
        return JSONResponse(status_code=422, content={"errors": exc.errors})

    @app.exception_handler(NotFound)
    async def _missing(_request: Request, exc: NotFound) -> JSONResponse:
        return JSONResponse(status_code=404, content={"error": exc.message})

    @app.exception_handler(Refused)
    async def _refused(_request: Request, exc: Refused) -> JSONResponse:
        return JSONResponse(status_code=409, content={"error": exc.message})
