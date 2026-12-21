#!/usr/bin/env python3
"""本机零依赖轻量服务：托管 PyPTO3 静态资源，并提供免选文件自动写回接口。

仅监听 127.0.0.1，仅使用 Python 3 标准库。
"""
import argparse
import json
import os
import re
import stat
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[3]  # .../PyPTO3
API_PREFIX = "/__deck_edit_api__"
PING_PATH = API_PREFIX + "/ping"
SAVE_PATH = API_PREFIX + "/save"
BLOCK = re.compile(r'(<script type="application/json" id="deck-copy-edits">)([\s\S]*?)(</script>)')
MAX_BODY = 32 * 1024 * 1024
WRITE_LOCK = threading.Lock()


def json_bytes(payload):
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def resolve_target(raw_path):
    if not isinstance(raw_path, str) or not raw_path.strip():
        raise ValueError("缺少 path")
    path_text = unquote(urlsplit(raw_path).path)
    if "\x00" in path_text or not path_text.startswith("/"):
        raise ValueError("path 非法")
    candidate = (ROOT / path_text.lstrip("/")).resolve()
    try:
        candidate.relative_to(ROOT)
    except ValueError:
        raise PermissionError("path 超出 PyPTO3 根目录")
    if candidate.suffix.lower() not in (".html", ".htm"):
        raise ValueError("仅支持写回 .html 文件")
    if not candidate.is_file():
        raise FileNotFoundError("目标 HTML 文件不存在")
    return candidate


def write_block(target, edits):
    with open(target, "r", encoding="utf-8", newline="") as handle:
        text = handle.read()
    match = BLOCK.search(text)
    if not match:
        raise LookupError("未找到 #deck-copy-edits 数据区")
    payload = json.dumps(edits, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    next_text = text[: match.start(2)] + payload + text[match.end(2) :]
    data = next_text.encode("utf-8")
    fd, temp_path = tempfile.mkstemp(dir=str(target.parent), prefix=".deck-save-", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temp_path, stat.S_IMODE(target.stat().st_mode))
        os.replace(temp_path, target)
    except BaseException:
        try:
            os.unlink(temp_path)
        except OSError:
            pass
        raise
    return len(data)


class DeckEditHandler(SimpleHTTPRequestHandler):
    server_version = "PyPTOLocalDeckEdit/1.0"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_json(self, status, payload):
        body = json_bytes(payload)
        self._cache_control_set = True
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def end_headers(self):
        if not getattr(self, "_cache_control_set", False):
            path = unquote(urlsplit(self.path).path).lower()
            if path.endswith((".html", ".htm", ".js")):
                self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == PING_PATH:
            self.send_json(200, {"ok": True, "mode": "local-autosave"})
            return
        if path.startswith(API_PREFIX):
            self.send_json(404, {"ok": False, "error": "未知接口"})
            return
        super().do_GET()

    def do_HEAD(self):
        path = urlsplit(self.path).path
        if path.startswith(API_PREFIX):
            self.send_json(404, {"ok": False, "error": "未知接口"})
            return
        super().do_HEAD()

    def do_POST(self):
        path = urlsplit(self.path).path
        if path != SAVE_PATH:
            self.send_json(404, {"ok": False, "error": "未知接口"})
            return
        try:
            length = int(self.headers.get("Content-Length") or "0")
        except ValueError:
            self.send_json(400, {"ok": False, "error": "Content-Length 非法"})
            return
        if length <= 0 or length > MAX_BODY:
            self.send_json(400, {"ok": False, "error": "请求体为空或过大"})
            return
        try:
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_json(400, {"ok": False, "error": "请求体不是合法 JSON"})
            return
        if not isinstance(payload, dict):
            self.send_json(400, {"ok": False, "error": "请求体必须为 JSON 对象"})
            return
        edits = payload.get("edits")
        if not isinstance(edits, dict):
            self.send_json(400, {"ok": False, "error": "edits 必须为 JSON 对象"})
            return
        try:
            target = resolve_target(payload.get("path"))
        except PermissionError as error:
            self.send_json(403, {"ok": False, "error": str(error)})
            return
        except FileNotFoundError as error:
            self.send_json(404, {"ok": False, "error": str(error)})
            return
        except ValueError as error:
            self.send_json(400, {"ok": False, "error": str(error)})
            return
        try:
            with WRITE_LOCK:
                size = write_block(target, edits)
        except LookupError as error:
            self.send_json(422, {"ok": False, "error": str(error)})
            return
        except OSError as error:
            self.send_json(500, {"ok": False, "error": "写入失败：" + str(error)})
            return
        self.send_json(200, {"ok": True, "bytes": size})


def main():
    parser = argparse.ArgumentParser(description="PyPTO Deck 本机免选框自动保存服务")
    parser.add_argument("--port", type=int, default=4195, help="监听端口（默认 4195）")
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), DeckEditHandler)
    server.daemon_threads = True
    print(f"PyPTO 本地编辑服务已启动：http://127.0.0.1:{args.port}（根目录 {ROOT}）", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
