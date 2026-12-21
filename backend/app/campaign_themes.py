"""One set of art directions for Marketing, the mobile editor and customers."""
import json
from pathlib import Path

THEMES = {item["id"]: item for item in json.loads(
    Path(__file__).with_name("marketing_templates.json").read_text(encoding="utf-8")
)}
PREVIEW_PHOTOS = frozenset(f"{item['photo']}.avif" for item in THEMES.values())


def creative(payload):
    theme = THEMES.get(payload.get("occasion"))
    if not theme:
        return None
    return {
        "name": theme["name"], "ink": theme["ink"], "accent": theme["accent"],
        "label": theme["variations"][payload.get("variation", 0)],
    }
