#!/usr/bin/env python3
"""Generate deterministic Android launcher and splash resources from approved art."""
from pathlib import Path
from PIL import Image
import sys

root = Path(sys.argv[1])
icon = Image.open(sys.argv[2]).convert("RGBA")
foreground = Image.open(sys.argv[3]).convert("RGBA")
sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for density, size in sizes.items():
    folder = root / f"mipmap-{density}"
    folder.mkdir(parents=True, exist_ok=True)
    launch = icon.resize((size, size), Image.Resampling.LANCZOS)
    launch.save(folder / "ic_launcher.png")
    launch.save(folder / "ic_launcher_round.png")
    foreground.resize((size * 9 // 4, size * 9 // 4), Image.Resampling.LANCZOS).save(folder / "ic_launcher_foreground.png")

splash_sizes = {
    "drawable": (480, 320), "drawable-port-mdpi": (320, 480), "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280), "drawable-port-xxhdpi": (960, 1600), "drawable-port-xxxhdpi": (1280, 1920),
    "drawable-land-mdpi": (480, 320), "drawable-land-hdpi": (800, 480), "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960), "drawable-land-xxxhdpi": (1920, 1280),
}
for folder_name, canvas_size in splash_sizes.items():
    canvas = Image.new("RGB", canvas_size, "#f4f7fb")
    max_side = min(canvas_size) * 42 // 100
    logo = icon.copy(); logo.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    canvas.paste(logo, ((canvas.width - logo.width)//2, (canvas.height - logo.height)//2), logo)
    folder = root / folder_name; folder.mkdir(parents=True, exist_ok=True); canvas.save(folder / "splash.png", optimize=True)
