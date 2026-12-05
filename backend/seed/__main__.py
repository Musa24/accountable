"""python -m backend.seed [--large]: reset the data to the sample data."""

import argparse
import sys
import time

from backend import config
from backend.db import make_engine
from backend.seed import reset


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(prog="npm run seed", description="Reset Accountable's data to the sample data.")
    parser.add_argument("--large", action="store_true", help="also load thousands of records, to check speed")
    args = parser.parse_args(argv)
    started = time.perf_counter()
    engine = make_engine()
    try:
        reset(engine, large=args.large)
    finally:
        engine.dispose()
    kind = "sample data and the large data set" if args.large else "sample data"
    print(f"Loaded the {kind} into {config.db_path()} in {time.perf_counter() - started:.1f}s")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
