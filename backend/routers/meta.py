from fastapi import APIRouter

from backend import clock, stages
from backend.services.deals import default_close_date

router = APIRouter()


@router.get("/meta")
def meta() -> dict:
    """Today, a new deal's close date, and the stage table, so the frontend keeps no copy of the rules."""
    return {
        "today": clock.today().isoformat(),
        "default_close_date": default_close_date().isoformat(),
        "stages": [
            {"key": s.key, "label": s.label, "open": s.open, "probability": s.probability} for s in stages.STAGES
        ],
    }
