from fastapi import APIRouter

from backend import clock, stages

router = APIRouter()


@router.get("/meta")
def meta() -> dict:
    """Today, and the stage table, so the frontend keeps no copy of the rules."""
    return {
        "today": clock.today().isoformat(),
        "stages": [
            {"key": s.key, "label": s.label, "open": s.open, "probability": s.probability} for s in stages.STAGES
        ],
    }
