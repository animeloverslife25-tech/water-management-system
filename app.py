"""Run with python app.py and open the local address printed in the terminal."""
import argparse
import getpass
import http.client
import json
import os
import sys
import webbrowser
from http.cookies import SimpleCookie, CookieError
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import parse_qs, urlsplit

from greencity import Store, as_json, csv_text, snapshot
from admin import Admin, set_password, SESSION_SECONDS

ROOT = Path(__file__).resolve().parent
# Set automatically by Render. Empty when running on your own computer.
PUBLIC_HOST = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "")
STATIC = {"index.html": "text/html", "login.html": "text/html", "login.js": "text/javascript",
          "app.js": "text/javascript", "style.css": "text/css",
          "city.svg": "image/svg+xml", "logo.png": "image/png"}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        if sys.stderr is not None:
            super().log_message(*args)

    def send(self, data, mime="application/json", status=200, filename=None, cookie=None):
        body = data if isinstance(data, bytes) else data.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime if mime == "image/png" else mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if cookie is not None:
            life = SESSION_SECONDS if cookie else 0
            self.send_header("Set-Cookie", f"{self.server.cookie_name}={cookie}; Path=/; HttpOnly; SameSite=Strict; Max-Age={life}" + ("; Secure" if PUBLIC_HOST else ""))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'")
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        self.wfile.write(body)

    def dispatch(self):
        host = self.headers.get("Host")
        allowed = (f"127.0.0.1:{self.server.server_port}", f"localhost:{self.server.server_port}")
        if host not in allowed and not (PUBLIC_HOST and host == PUBLIC_HOST):
            return self.send_error(403)
        url = urlsplit(self.path)
        name = url.path[1:] or "index.html"
        cookies = SimpleCookie()
        try:
            cookies.load(self.headers.get("Cookie", ""))
        except CookieError:
            cookies.clear()
        session = cookies.get(self.server.cookie_name)
        token = session.value if session else ""
        admin = self.server.admin
        if self.command == "GET" and name in STATIC:
            if name == "index.html" and not admin.signed_in(token):
                name = "login.html"
            return self.send((ROOT / "static" / name).read_bytes(), STATIC[name])
        if self.command == "POST":
            origin = ("https://" if host == PUBLIC_HOST else "http://") + host
            if (self.headers.get("Origin", origin) != origin
                    or self.headers.get_content_type() != "application/json"):
                return self.send_error(403)
            length = int(self.headers.get("Content-Length", 0))
            if not 0 < length <= 16384:
                return self.send_error(413)
            data = json.loads(self.rfile.read(length))
            if not isinstance(data, dict):
                raise ValueError("Expected a record.")
        with self.server.lock:
            if self.command == "POST" and name == "api/login":
                if not admin.verify(data.get("username"), data.get("password")):
                    return self.send(as_json({"error": "Incorrect username or password."}), status=401)
                admin.sessions.pop(token, None)
                return self.send("{}", cookie=admin.start())
            if self.command == "POST" and name == "api/logout":
                admin.sessions.pop(token, None)
                return self.send("{}", cookie="")
            if not admin.signed_in(token):
                return self.send(as_json({"error": "Sign in to continue."}), status=401)
            if name == "api/session" and self.command == "GET":
                return self.send("{}")
            if name == "api/password" and self.command == "POST":
                admin.change(data.get("current"), data.get("password"))
                return self.send("{}", cookie="")
            query = parse_qs(url.query)
            store = self.server.stores[query.get("space", ["demo"])[0]]
            days = int(query.get("days", ["7"])[0])
            if days not in (0, 7, 30, 90):
                raise ValueError("Unsupported date range.")
            if self.command == "POST":
                if name == "api/collections":
                    key = store.save_collection(data)
                elif name == "api/recycling":
                    key = store.save_transaction(data)
                else:
                    return self.send_error(404)
                return self.send(as_json({"id": key}))
            if name == "api/state":
                return self.send(as_json(snapshot(store, days)))
            if name == "collections.csv":
                return self.send(store.csv.read_bytes(), "text/csv", filename=name)
            if name == "recycling.json":
                return self.send(store.json.read_bytes(), filename=name)
            if name == "areas.csv":
                areas = snapshot(store, days)["stats"]["areas"]
                fields = ("area", "pickups", "pending", "total", "recyclable", "recycled", "rate", "low")
                return self.send(csv_text(fields, areas), "text/csv", filename=name)
        self.send_error(404)

    def do_GET(self):
        try:
            self.dispatch()
        except (ValueError, TypeError, KeyError) as error:
            self.send(as_json({"error": str(error)}), status=400)
        except (BrokenPipeError, ConnectionResetError):
            pass
        except OSError:
            self.send(as_json({"error": "File unavailable. Close any open data files and try again."}), status=500)

    do_POST = do_GET


def make_server(folder, port, address="127.0.0.1"):
    admin = Admin(folder / "admin.json")
    server = ThreadingHTTPServer((address, port), Handler)
    server.admin = admin
    server.cookie_name = f"greencity_{server.server_port}"
    server.lock = Lock()
    server.stores = {space: Store(folder / space, demo=space == "demo") for space in ("demo", "local")}
    return server


def already_running(port):
    """Allow the Windows shortcut to reopen an existing GreenCity dashboard."""
    probe = http.client.HTTPConnection("127.0.0.1", port, timeout=1)
    try:
        probe.request("GET", "/")
        response = probe.getresponse()
        return response.status == 200 and b"GreenCity</title>" in response.read(2048)
    except (OSError, http.client.HTTPException):
        return False
    finally:
        probe.close()

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--open", action="store_true", help="Open the dashboard in your browser")
    parser.add_argument("--reset-password", action="store_true", help="Set a new local admin password")
    args = parser.parse_args()
    credentials = ROOT / "data" / "admin.json"
    if PUBLIC_HOST:
        # Online there is no terminal to type into, so read the password from a setting.
        password = os.environ.get("ADMIN_PASSWORD", "")
        credentials.parent.mkdir(parents=True, exist_ok=True)
        try:
            set_password(credentials, password)
        except ValueError as error:
            raise SystemExit(f"ADMIN_PASSWORD: {error}")
        with make_server(ROOT / "data", int(os.environ.get("PORT", 10000)), "0.0.0.0") as server:
            print(f"GreenCity is running at https://{PUBLIC_HOST}/", flush=True)
            server.serve_forever()
    if args.reset_password or not credentials.exists():
        if already_running(args.port):
            raise SystemExit("Stop GreenCity before setting the password.")
        password = getpass.getpass("Choose a password for admin (12 or more characters): ")
        if password != getpass.getpass("Type it again: "):
            raise SystemExit("Passwords did not match.")
        try:
            set_password(credentials, password, initial=not args.reset_password)
        except ValueError as error:
            raise SystemExit(str(error))
        del password
        if args.reset_password:
            raise SystemExit
    if args.open and already_running(args.port):
        webbrowser.open(f"http://127.0.0.1:{args.port}/")
        raise SystemExit
    with make_server(ROOT / "data", args.port) as server:
        address = f"http://127.0.0.1:{server.server_port}/"
        print(f"GreenCity is running at {address}  (Ctrl+C to stop)", flush=True)
        if args.open:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
