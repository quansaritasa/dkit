"""Puts tests/lib (kitpage, server, skincss, spec helpers) on the import path for this folder."""
import sys
from pathlib import Path

sys.path.insert(0, str(next(p for p in Path(__file__).resolve().parents if p.name == "tests") / "lib"))
