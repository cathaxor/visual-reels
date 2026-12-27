#!/usr/bin/env python3
"""
abdullah.py — Universal Launcher for Abdullah Creative Code Studio
@abdulla_trzz (https://github.com/abdulla_trzz)

Features:
    - Multi-threaded HTTP server (fast parallel loading of Three.js, fonts & textures)
    - Byte-range (HTTP 206) streaming for smooth MP4 / MP3 / WAV audio & video playback
    - Smart caching for static media assets
    - Direct CLI runners for the Python reels

Usage:
    python abdullah.py                 # Start Universal Showcase on http://localhost:5173
    python abdullah.py --port 8080     # Start on a custom port
    python abdullah.py --no-open       # Start server without opening browser
    python abdullah.py --list          # List all 16 creative-code reels
    python abdullah.py --teddy         # Run Abdullah Forgive Teddy (pygame)
    python abdullah.py --beats [...]   # Run abdullah_beats.py
    python abdullah.py --code [...]    # Run abdullah_code.py
    python abdullah.py --audio [...]   # Run abdullah_audio.py
"""

import argparse
import functools
import http.server
import mimetypes
import os
import re
import subprocess
import sys
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# Ensure modern web/media MIME types are registered on Windows
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("font/woff", ".woff")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("video/mp4", ".mp4")
mimetypes.add_type("audio/mpeg", ".mp3")
mimetypes.add_type("audio/wav", ".wav")

PROJECTS = [
    ("01", "Starlight Flower Garden",  "starlight-flower-garden", "Web · Three.js",             "Heart-shaped glowing flower garden at night with butterflies & photo morph"),
    ("02", "Moonlit Valley Garden",    "moonlit-valley-garden",   "Web · React Three Fiber",    "Day-to-night 3D valley with 950 flowers, 200k grass blades & firefly hearts"),
    ("03", "Sakura Code Bloom",        "sakura-code-bloom",       "Web · Three.js",             "3D cherry blossom tree growing from glowing code skeleton to falling petals"),
    ("04", "Four Seasons Tree",        "four-seasons-tree",       "Web · Three.js + GLSL",      "Interactive 3D tree transitioning across Spring, Summer, Autumn & Winter"),
    ("05", "Language of Love Rose",    "language-of-love-rose",   "Web · R3F + GLSL",           "Peony-rose crafted from 23,000 'I love you' phrases in 117 languages"),
    ("06", "Crimson Rose Bouquet",     "crimson-rose-bouquet",    "Web · R3F + GLSL",           "36 blooming red roses formed by 460,000 glowing particles"),
    ("07", "Golden Bloom Mist",        "golden-bloom-mist",       "Web · Three.js",             "Golden gypsophila (baby's breath) blooming above a glossy mirror floor"),
    ("08", "Melody Rose Strings",      "melody-rose-strings",     "Web · Canvas + Web Audio",   "Interactive dry rose with musical word strings that ring when plucked"),
    ("09", "Particle Love Heart",      "particle-love-heart",     "Web · Three.js + GLSL",      "4,000 wireframe birds dissolving into a 460k-particle multilingual 3D heart"),
    ("10", "Golden Comet Particles",   "golden-comet-particles",  "Web · Three.js",             "Falling golden comet assembling a luminous 190,000-particle sculpture"),
    ("11", "Orbit Word Universe",      "orbit-word-universe",     "Web · Three.js",             "Cosmic solar system where every orbital dot is crafted from floating words"),
    ("12", "Festive Word Tree",        "festive-word-tree",       "Web · Three.js",             "3D winter tree written from multilingual sentences bent along branches"),
    ("13", "Love Script Portrait",     "love-script-portrait",    "Web · Canvas 2D",            "Interactive monochrome portrait painted in 12 languages that blooms on hover"),
    ("14", "Apology Text Portrait",    "apology-text-portrait",   "Web · Canvas 2D",            "Multilingual apology typography portrait that glows and floats under cursor"),
    ("15", "Abdullah Forgive Teddy",   "abdullah-teddy",          "Web Audio + Python Pygame",  "Unraveling 'FOR YOU' letter knitting into a glowing teddy with music box audio"),
    ("16", "Abdullah Beats & Code",    "abdullah-beats",          "Web Audio / MP4 + Python",   "Live beat-synced music, MP4/MP3 visualizer, terminal & 1,800 golden embers"),
]

CACHE_EXTS = {".woff", ".woff2", ".ttf", ".png", ".webp", ".jpg", ".jpeg", ".mp4", ".mp3", ".wav"}
RANGE_RE = re.compile(r"bytes=(\d+)-(\d*)")


class FastMediaHandler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format, *args):
        # Keep console clean and non-blocking
        pass

    def end_headers(self):
        ext = Path(self.path.split("?")[0]).suffix.lower()
        if ext in CACHE_EXTS:
            self.send_header("Cache-Control", "public, max-age=86400")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def send_head(self):
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            return super().send_head()
        if not os.path.exists(path):
            return super().send_head()

        range_hdr = self.headers.get("Range")
        if range_hdr:
            m = RANGE_RE.match(range_hdr.strip())
            if m:
                size = os.path.getsize(path)
                start = int(m.group(1))
                end = int(m.group(2)) if m.group(2) else size - 1
                end = min(end, size - 1)
                if start <= end < size:
                    ctype = self.guess_type(path)
                    f = open(path, "rb")
                    f.seek(start)
                    length = end - start + 1
                    self.send_response(206)
                    self.send_header("Content-Type", ctype)
                    self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                    self.send_header("Content-Length", str(length))
                    self.end_headers()
                    self._range_remaining = length
                    return f
        self._range_remaining = None
        return super().send_head()

    def copyfile(self, source, outputfile):
        remaining = getattr(self, "_range_remaining", None)
        if remaining is None:
            try:
                super().copyfile(source, outputfile)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass
            return
        bufsize = 64 * 1024
        try:
            while remaining > 0:
                chunk = source.read(min(bufsize, remaining))
                if not chunk:
                    break
                outputfile.write(chunk)
                remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass


def run_python_script(rel_path: str, extra_args: list[str]) -> int:
    script = ROOT / rel_path
    if not script.exists():
        print(f"Error: script not found at {script}", file=sys.stderr)
        return 1
    cmd = [sys.executable, str(script), *extra_args]
    print(f"Running: {' '.join(cmd)}")
    return subprocess.call(cmd, cwd=str(script.parent))


def serve(port: int, open_browser: bool) -> None:
    handler = functools.partial(FastMediaHandler, directory=str(ROOT))
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    url = f"http://localhost:{port}/"
    print("=" * 64)
    print("  Abdullah Creative Code Studio  ·  @abdulla_trzz")
    print("=" * 64)
    print(f"  Universal Showcase : {url}")
    print(f"  Server Mode        : Multi-threaded + HTTP 206 MP4/Audio Streaming")
    print(f"  Directory          : {ROOT}")
    print("  Press Ctrl+C to stop the server.")
    print("=" * 64)
    with http.server.ThreadingHTTPServer(("", port), handler) as httpd:
        if open_browser:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Abdullah Creative Code Studio — Universal Launcher (@abdulla_trzz)"
    )
    parser.add_argument("--port", type=int, default=5173, help="HTTP server port (default: 5173)")
    parser.add_argument("--no-open", action="store_true", help="Do not auto-open browser")
    parser.add_argument("--list", action="store_true", help="List all 16 projects")
    parser.add_argument("--teddy", action="store_true", help="Run abdullah-teddy/abdullah_teddy.py")
    parser.add_argument("--beats", action="store_true", help="Run abdullah-beats/abdullah_beats.py")
    parser.add_argument("--code", action="store_true", help="Run abdullah-beats/abdullah_code.py")
    parser.add_argument("--audio", action="store_true", help="Run abdullah-beats/abdullah_audio.py")

    args, extra = parser.parse_known_args()

    if args.list:
        print("\nAbdullah Creative Code Studio — 16 Projects (@abdulla_trzz)\n")
        for idx, title, folder, stack, desc in PROJECTS:
            print(f"  {idx}. {title:<26} [{stack}]")
            print(f"     Folder: {folder}/  —  {desc}\n")
        return 0
    if args.teddy:
        return run_python_script("abdullah-teddy/abdullah_teddy.py", extra)
    if args.beats:
        return run_python_script("abdullah-beats/abdullah_beats.py", extra)
    if args.code:
        return run_python_script("abdullah-beats/abdullah_code.py", extra)
    if args.audio:
        return run_python_script("abdullah-beats/abdullah_audio.py", extra)

    serve(args.port, open_browser=not args.no_open)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
