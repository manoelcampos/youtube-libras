"""Local server: static page plus GET /api/transcript?v=<video id>."""
import json
import logging
import os
from functools import lru_cache, partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from transcript import UnsupportedVideo, get_transcript, is_video_id

STATIC_DIR = Path(__file__).parent / "static"
PORT = int(os.environ.get("PORT", "8000"))
cached_transcript = lru_cache(maxsize=32)(get_transcript)


def transcript_response(video_id):
    """Returns (HTTP status, JSON body)."""
    if not is_video_id(video_id):
        return 400, {"error": "ID de vídeo inválido."}
    try:
        return 200, cached_transcript(video_id)
    except UnsupportedVideo as error:
        return 422, {"error": str(error)}
    except Exception:
        logging.exception("Failed to get the transcript of %s", video_id)
        return 502, {"error": "Não foi possível obter o texto do vídeo. Veja o log do servidor."}


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        url = urlsplit(self.path)
        if url.path != "/api/transcript":
            return super().do_GET()
        status, body = transcript_response(parse_qs(url.query).get("v", [""])[0])
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    print(f"Abra http://localhost:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), partial(Handler, directory=STATIC_DIR)).serve_forever()
