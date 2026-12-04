"""Package the user-supplied RLZX icon; requires Python 3 and Pillow.

Run from any directory: python script/rlzx-icons.py
Only format/size conversion is performed. The original JPEG is retained verbatim.
"""

from pathlib import Path
import json

from PIL import Image


root = Path(__file__).resolve().parents[1]
source = Image.open(root / "packages/app/src/rlzx/icon.jpg").convert("RGB")


def png(path, size):
    source.resize(size, Image.Resampling.LANCZOS).save(path, optimize=True)


web = root / "packages/app/public/rlzx"
for name, size in [("icon.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)]:
    png(web / name, (size, size))
source.save(web / "icon.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])

for channel in ("dev", "beta", "prod"):
    folder = root / "packages/desktop/icons" / channel
    for path in folder.rglob("*.png"):
        with Image.open(path) as original:
            size = original.size
        png(path, size)
    source.save(folder / "icon.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
    source.resize((1024, 1024), Image.Resampling.LANCZOS).save(folder / "icon.icns")
    # Electron's unpackaged macOS Dock uses the same 256px representation as ICNS.
    with Image.open(folder / "icon.icns") as icns:
        icns.size = (256, 256)
        icns.save(folder / "dock.png")

composer = root / "packages/desktop/icons/prod/icon.icon/icon.json"
data = json.loads(composer.read_text())
data["groups"][0]["name"] = "RLZX HQ"
data["groups"][0]["layers"][0]["name"] = "RLZX HQ"
composer.write_text(json.dumps(data, indent=2) + "\n")
