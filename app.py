#!/usr/bin/env python3
"""
Oolo developer launcher: run, set up and check the app from one menu.

    python app.py              interactive menu
    python app.py 1            run one menu option directly (number or alias)
    python app.py dev          same as option 1
    python app.py --help       list options and aliases

Needs Python 3.8+ and Node.js (npm) on PATH. Standard library only.
"""

from __future__ import annotations

import os
import platform
import re
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Dict, List, Optional, Tuple
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parent
CLIENT = ROOT / "client"
SERVER = ROOT / "server"
IS_WINDOWS = os.name == "nt"

DEFAULT_BACKEND_PORT = 4001  # server/src/server.js default when PORT is unset
FRONTEND_DEV_PORT = 5173  # vite dev default
FRONTEND_PREVIEW_PORT = 4173  # vite preview default
PRISMA_STUDIO_PORT = 5555
MIN_NODE_MAJOR = 18

DIR_LABELS = {ROOT: "root", SERVER: "server", CLIENT: "client"}


# ───────────────────────────── console output ─────────────────────────────


def _setup_console() -> bool:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")  # server logs contain emoji
        except (AttributeError, ValueError):
            pass
    if IS_WINDOWS:
        os.system("")  # turns on ANSI escape handling in Windows 10+ consoles
    return sys.stdout.isatty() and "NO_COLOR" not in os.environ


USE_COLOR = _setup_console()

RESET, BOLD, DIM = "\033[0m", "\033[1m", "\033[2m"
RED, GREEN, YELLOW, BLUE, MAGENTA, CYAN = (f"\033[3{n}m" for n in (1, 2, 3, 4, 5, 6))


def paint(text: str, *styles: str) -> str:
    if not USE_COLOR or not styles:
        return text
    return "".join(styles) + text + RESET


def ok(msg: str) -> None:
    print(f"  {paint('✔', GREEN)} {msg}")


def warn(msg: str) -> None:
    print(f"  {paint('!', YELLOW, BOLD)} {msg}")


def fail(msg: str) -> None:
    print(f"  {paint('✖', RED, BOLD)} {msg}")


def note(msg: str) -> None:
    print(f"  {paint('·', DIM)} {msg}")


def heading(title: str) -> None:
    print("\n" + paint(title, BOLD, CYAN))


# ───────────────────────────── small helpers ──────────────────────────────


def capture(args: List[str], cwd: Optional[Path] = None, timeout: float = 20) -> str:
    """Run a command and return its stdout ("" on any failure)."""
    try:
        result = subprocess.run(
            args,
            cwd=str(cwd or ROOT),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
        )
    except (OSError, subprocess.SubprocessError):
        return ""
    return result.stdout or ""


def ask(prompt: str) -> Optional[str]:
    """input() that returns None instead of raising when stdin is closed."""
    try:
        return input(prompt)
    except EOFError:
        return None


def confirm(question: str, default: bool = False) -> bool:
    answer = ask(f"  {question} [{'Y/n' if default else 'y/N'}] ")
    if answer is None:  # no interactive input: never assume yes
        print()
        return False
    answer = answer.strip().lower()
    return default if not answer else answer in ("y", "yes")


def npm_path() -> Optional[str]:
    return shutil.which("npm")


def node_path() -> Optional[str]:
    return shutil.which("node")


def node_major() -> Optional[int]:
    node = node_path()
    match = re.match(r"v(\d+)", capture([node, "--version"]).strip()) if node else None
    return int(match.group(1)) if match else None


def git_branch() -> str:
    return capture(["git", "rev-parse", "--abbrev-ref", "HEAD"]).strip() if shutil.which("git") else ""


# ──────────────────────────────── .env files ──────────────────────────────


def read_env_file(path: Path) -> Dict[str, str]:
    """Minimal dotenv parser (KEY=VALUE, quotes, comments, `export`)."""
    values: Dict[str, str] = {}
    if not path.is_file():
        return values
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export "):].lstrip()
        key, sep, value = line.partition("=")
        if not sep:
            continue
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        elif " #" in value:
            value = value.split(" #", 1)[0].rstrip()
        values[key.strip()] = value
    return values


def server_env() -> Dict[str, str]:
    return read_env_file(SERVER / ".env")  # dotenv loads only server/.env


def client_env(mode: str = "development") -> Dict[str, str]:
    merged: Dict[str, str] = {}
    for name in (".env", ".env.local", f".env.{mode}", f".env.{mode}.local"):  # Vite's load order
        merged.update(read_env_file(CLIENT / name))
    return merged


def backend_port() -> int:
    try:
        return int(server_env().get("PORT") or DEFAULT_BACKEND_PORT)
    except ValueError:
        return DEFAULT_BACKEND_PORT


def origin_allowed(origin: str, allowed_csv: str) -> bool:
    """Mirror of verifyOrigin() in server/src/server.js."""
    for entry in (o.strip() for o in allowed_csv.split(",")):
        if "*" in entry:
            try:
                if re.match("^" + entry.replace("*", ".*") + "$", origin):
                    return True
            except re.error:
                continue
        elif entry == origin:
            return True
    return False


SERVER_ENV_TEMPLATE = """\
# Oolo backend settings (created by app.py). This file is gitignored, keep secrets here.

# Port for HTTP + WebSocket. The client's VITE_SIGNALING_SERVER_URL must use the same port.
PORT={port}

# Browser origins allowed to call the API / open the WebSocket (comma-separated, * wildcards allowed).
ALLOWED_ORIGINS=http://localhost:{dev_port},http://127.0.0.1:{dev_port},http://localhost:{preview_port}

# REQUIRED: PostgreSQL connection string. The backend exits on start without it.
# DATABASE_URL=postgresql://<user>:<password>@localhost:5432/oolo

# Web push keys (see docs/push-notifications-and-vapid.md). Temporary keys are generated if unset.
# VAPID_PUBLIC_KEY=
# VAPID_PRIVATE_KEY=

# Optional: enables GET /api/metrics (sent as the X-Metrics-Secret header, or typed on the /metrics page).
# METRICS_SECRET=
"""

CLIENT_ENV_TEMPLATE = """\
# Oolo frontend settings (created by app.py). Vite ships VITE_* values to the browser: no secrets here.

# Backend URL (HTTP + WebSocket). Must match the backend PORT.
VITE_SIGNALING_SERVER_URL=http://localhost:{port}
"""


def create_env_files(server: bool = True, client: bool = True) -> None:
    """Write missing .env files from templates. Never overwrites an existing file."""
    port = backend_port()
    if server:
        path = SERVER / ".env"
        if path.exists():
            note("server/.env already exists, left unchanged.")
        else:
            path.write_text(
                SERVER_ENV_TEMPLATE.format(
                    port=port,
                    dev_port=FRONTEND_DEV_PORT,
                    preview_port=FRONTEND_PREVIEW_PORT,
                ),
                encoding="utf-8",
            )
            ok("Created server/.env.")
            warn("Set DATABASE_URL in server/.env: the backend needs Postgres to start.")
    if client:
        path = CLIENT / ".env"
        if path.exists():
            note("client/.env already exists, left unchanged.")
        else:
            path.write_text(CLIENT_ENV_TEMPLATE.format(port=port), encoding="utf-8")
            ok(f"Created client/.env (backend at http://localhost:{port}).")


# ────────────────────────────────── ports ─────────────────────────────────


def port_in_use(port: int) -> bool:
    for family, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        try:
            with socket.socket(family, socket.SOCK_STREAM) as sock:
                sock.settimeout(0.3)
                if sock.connect_ex((host, port)) == 0:
                    return True
        except OSError:
            continue
    return False


def listening_pids(port: int) -> List[int]:
    pids = set()
    if IS_WINDOWS:
        for line in capture(["netstat", "-ano", "-p", "TCP"]).splitlines() + capture(
            ["netstat", "-ano", "-p", "TCPv6"]
        ).splitlines():
            parts = line.split()
            # Proto  Local  Foreign  State  PID; the State word is localized, a :0 foreign address is not.
            if len(parts) >= 5 and parts[1].rsplit(":", 1)[-1] == str(port) and parts[2] in ("0.0.0.0:0", "[::]:0"):
                if parts[-1].isdigit():
                    pids.add(int(parts[-1]))
    elif shutil.which("lsof"):
        out = capture(["lsof", "-nP", f"-iTCP:{port}", "-sTCP:LISTEN", "-t"])
        pids.update(int(p) for p in out.split() if p.isdigit())
    pids.discard(0)
    pids.discard(os.getpid())
    return sorted(pids)


def process_name(pid: int) -> str:
    if IS_WINDOWS:
        match = re.match(r'"([^"]+)"', capture(["tasklist", "/FI", f"PID eq {pid}", "/FO", "CSV", "/NH"]).strip())
        return match.group(1) if match else "unknown"
    return capture(["ps", "-p", str(pid), "-o", "comm="]).strip() or "unknown"


def describe_port(port: int) -> str:
    pids = listening_pids(port)
    return ", ".join(f"{process_name(p)} (pid {p})" for p in pids) or "unknown process"


def kill_pid(pid: int) -> bool:
    if IS_WINDOWS:
        result = subprocess.run(
            ["taskkill", "/PID", str(pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
        return result.returncode == 0
    try:
        os.kill(pid, signal.SIGTERM)
        return True
    except (ProcessLookupError, PermissionError):
        return False


# Launchers that sit above a dev server (npm run → cmd /c → nodemon → node). Stopping only the
# listening process would leave nodemon alive, and it would grab the port again on the next file change.
_WRAPPER_RE = re.compile(r"nodemon|npm-cli\.js|npx-cli\.js|[\\/]vite[\\/]bin|\bcmd(\.exe)?\s+/d\s+/s\s+/c\b|\bsh -c\b", re.I)


def process_info(pid: int) -> Tuple[Optional[int], str]:
    """(parent pid, command line) for a process, or (None, "") when it can't be read."""
    if IS_WINDOWS:
        out = capture(
            [
                "powershell", "-NoProfile", "-Command",
                f"$p = Get-CimInstance Win32_Process -Filter 'ProcessId={pid}'; "
                "if ($p) { \"$($p.ParentProcessId)`t$($p.CommandLine)\" }",
            ],
            timeout=15,
        ).strip()
    else:
        out = capture(["ps", "-o", "ppid=", "-o", "args=", "-p", str(pid)]).strip().replace(" ", "\t", 1)
    if not out:
        return None, ""
    ppid, _, cmd = out.partition("\t")
    return (int(ppid) if ppid.strip().isdigit() else None), cmd.strip()


def dev_server_root(pid: int) -> int:
    """Walk up from a listening process through npm / nodemon / vite wrappers; return the top one."""
    root = pid
    for _ in range(5):
        ppid, _cmd = process_info(root)
        if not ppid or ppid in (0, 4, os.getpid()):
            break
        _pp, parent_cmd = process_info(ppid)
        if not _WRAPPER_RE.search(parent_cmd):
            break
        root = ppid
    return root


def stop_port(port: int) -> bool:
    """Stop whatever listens on `port` (with its npm / nodemon wrappers). True once the port is free."""
    for pid in listening_pids(port):
        root = dev_server_root(pid)
        label = f"pid {pid}" if root == pid else f"pid {pid} and its launcher (pid {root})"
        if kill_pid(root) or kill_pid(pid):
            note(f"Stopped {label} on port {port}.")
        else:
            fail(f"Could not stop {label} on port {port}.")
    deadline = time.time() + 8
    while time.time() < deadline:
        if not port_in_use(port):
            return True
        time.sleep(0.25)
    return not port_in_use(port)


def next_free_port(start: int, avoid: Tuple[int, ...] = ()) -> int:
    for port in range(start, start + 200):
        if port not in avoid and not port_in_use(port):
            return port
    raise RuntimeError(f"No free port found between {start} and {start + 199}.")


def claim_port(port: int, label: str, avoid: Tuple[int, ...] = ()) -> Optional[int]:
    """
    Return a port `label` can listen on: `port` itself if it's free; otherwise ask whether to stop
    what's using it or move to the next free port. None means the user cancelled.
    """
    if port not in avoid and not port_in_use(port):
        return port
    alternative = next_free_port(port + 1, avoid)
    if port in avoid:
        note(f"Port {port} is taken by the {label}'s partner; using {alternative} for the {label}.")
        return alternative
    warn(f"Port {port} ({label}) is already in use by {describe_port(port)}.")
    print(f"    1  Stop it and start the {label} on {port}")
    print(f"    2  Leave it running and start the {label} on {alternative}")
    print("    0  Cancel")
    answer = ask("  Choose [1]: ")
    if answer is None:  # no interactive input: never stop processes unasked
        print()
        note(f"No input; using free port {alternative} for the {label}.")
        return alternative
    choice = answer.strip() or "1"
    if choice == "1":
        if stop_port(port):
            ok(f"Port {port} is free.")
            return port
        warn(f"Port {port} is still busy; using {alternative} for the {label} instead.")
        return next_free_port(port + 1, avoid)
    if choice == "2":
        return alternative
    return None


# ─────────────────────────────── processes ────────────────────────────────


@dataclass
class Service:
    name: str
    cwd: Path
    npm_args: List[str]
    color: str = CYAN
    url: Optional[str] = None
    env: Dict[str, str] = field(default_factory=dict)  # extra environment for this process


class _IgnoreCtrlC:
    """Keep a second Ctrl+C from interrupting cleanup."""

    def __enter__(self) -> None:
        self._previous = signal.signal(signal.SIGINT, signal.SIG_IGN)

    def __exit__(self, *exc: object) -> None:
        signal.signal(signal.SIGINT, self._previous)


def _spawn(svc: Service, piped: bool) -> subprocess.Popen:
    npm = npm_path()
    if not npm:
        raise RuntimeError("npm not found on PATH")
    sys.stdout.flush()  # keep our own lines ahead of the child's output
    env = {**os.environ, **svc.env}  # process env wins over .env files (dotenv / Vite don't override it)
    kwargs: dict = {"cwd": str(svc.cwd), "env": env}
    if piped:
        if USE_COLOR:
            env.setdefault("FORCE_COLOR", "1")  # keep Vite/nodemon colors through the pipe
        kwargs.update(stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        # Own process group: Ctrl+C goes only to this launcher, which then stops each tree itself
        # (avoids cmd.exe's "Terminate batch job (Y/N)?" prompt on Windows).
        if IS_WINDOWS:
            kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
        else:
            kwargs["start_new_session"] = True
    return subprocess.Popen([npm, *svc.npm_args], **kwargs)


def _signal(proc: subprocess.Popen, own_group: bool, sig: int) -> None:
    try:
        if own_group:
            os.killpg(proc.pid, sig)  # type: ignore[attr-defined]  (POSIX only)
        else:
            proc.send_signal(sig)
    except (ProcessLookupError, PermissionError):
        pass


def _stop(proc: subprocess.Popen, own_group: bool) -> None:
    """Stop a process and its children (npm -> node -> ...)."""
    if proc.poll() is not None:
        return
    if IS_WINDOWS:
        subprocess.run(
            ["taskkill", "/PID", str(proc.pid), "/T", "/F"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
        )
    else:
        _signal(proc, own_group, signal.SIGTERM)
    try:
        proc.wait(timeout=8)
    except subprocess.TimeoutExpired:
        if not IS_WINDOWS:
            _signal(proc, own_group, signal.SIGKILL)
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            pass


def _print_urls(services: List[Service]) -> None:
    width = max(len(s.name) for s in services)
    for svc in services:
        if svc.url:
            print(f"  {paint(svc.name.ljust(width), svc.color, BOLD)}  →  {svc.url}")


def run_foreground(svc: Service) -> int:
    """Run one npm command attached to this console (keyboard input reaches it)."""
    _print_urls([svc])
    proc = _spawn(svc, piped=False)
    try:
        # Poll instead of a blocking wait(): on Windows a blocking wait can't be interrupted, so
        # Ctrl+C would sit behind cmd.exe's "Terminate batch job (Y/N)?" prompt.
        while True:
            try:
                return proc.wait(timeout=0.25)
            except subprocess.TimeoutExpired:
                continue
    except KeyboardInterrupt:
        with _IgnoreCtrlC():
            if not IS_WINDOWS:  # the child got SIGINT too; give it a moment to shut down cleanly
                try:
                    proc.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    pass
            _stop(proc, own_group=False)
        print(paint(f"\n  {svc.name} stopped.", DIM))
        return 130


def _pump(proc: subprocess.Popen, prefix: str, say: Callable[[str], None]) -> None:
    assert proc.stdout is not None
    for raw in iter(proc.stdout.readline, b""):
        say(f"{prefix} {raw.decode('utf-8', 'replace').rstrip()}")


def run_together(services: List[Service]) -> int:
    """Run several npm commands at once with prefixed output; Ctrl+C stops all of them."""
    width = max(len(s.name) for s in services)
    lock = threading.RLock()

    def say(line: str) -> None:
        with lock:
            print(line, flush=True)

    _print_urls(services)
    say(paint("  Press Ctrl+C to stop everything.\n", DIM))
    running: List[Tuple[Service, subprocess.Popen, threading.Thread]] = []
    exit_codes: Dict[str, int] = {}
    try:
        for svc in services:
            proc = _spawn(svc, piped=True)
            prefix = paint(f"{svc.name.ljust(width)} │", svc.color, BOLD)
            thread = threading.Thread(target=_pump, args=(proc, prefix, say), daemon=True)
            thread.start()
            running.append((svc, proc, thread))
        while True:
            for svc, proc, thread in running:
                code = proc.poll()
                if code is not None and svc.name not in exit_codes:
                    thread.join(timeout=2)
                    exit_codes[svc.name] = code
                    say(paint(f"  {svc.name} exited with code {code}", YELLOW if code else DIM))
            if len(exit_codes) == len(running):
                return next((c for c in exit_codes.values() if c), 0)
            time.sleep(0.25)
    except KeyboardInterrupt:
        say("\n" + paint("  Stopping…", YELLOW))
        return 130
    finally:
        with _IgnoreCtrlC():
            for _, proc, _ in running:
                _stop(proc, own_group=True)
            for _, _, thread in running:
                thread.join(timeout=2)


def run_step(directory: Path, npm_args: List[str]) -> int:
    """Run a one-off npm command (install, lint, build, …) and report the result."""
    label = f"npm {' '.join(npm_args)}"
    print(paint(f"\n▶ {label}  ({DIR_LABELS.get(directory, directory.name)})", BOLD))
    code = run_foreground(Service(label, directory, npm_args))
    if code == 0:
        ok(f"{label} finished.")
    elif code != 130:
        fail(f"{label} failed (exit code {code}).")
    return code


# ─────────────────────────────── preflight ────────────────────────────────


def check_node() -> bool:
    if not node_path() or not npm_path():
        fail(f"Node.js / npm not found on PATH. Install Node.js {MIN_NODE_MAJOR}+ from https://nodejs.org")
        return False
    major = node_major()
    if major is not None and major < MIN_NODE_MAJOR:
        warn(f"Node.js {major} detected; Vite needs Node.js {MIN_NODE_MAJOR}+.")
    return True


def ensure_deps(directories: List[Path]) -> bool:
    missing = [d for d in directories if not (d / "node_modules").is_dir()]
    if not missing:
        return True
    warn("Dependencies not installed in: " + ", ".join(DIR_LABELS.get(d, d.name) for d in missing))
    if not confirm("Install them now?", default=True):
        return False
    for directory in missing:
        if run_step(directory, ["install"]) != 0:
            return False
    if SERVER in missing:
        run_step(SERVER, ["run", "db:generate"])
    return True


def prisma_client_state() -> str:
    """'ok', 'missing' or 'stale' (schema changed since the client was generated)."""
    generated = SERVER / "node_modules" / ".prisma" / "client" / "schema.prisma"
    source = SERVER / "prisma" / "schema.prisma"
    if not generated.is_file():
        return "missing"
    try:
        # Prisma re-aligns columns when it copies the schema, so compare with whitespace collapsed.
        normalize = lambda p: re.sub(r"\s+", " ", p.read_text(encoding="utf-8", errors="replace")).strip()  # noqa: E731
        return "ok" if normalize(generated) == normalize(source) else "stale"
    except OSError:
        return "ok"


def ensure_prisma_client() -> bool:
    state = prisma_client_state()
    if state == "ok":
        return True
    warn(
        "Prisma client is not generated."
        if state == "missing"
        else "Prisma client is out of date with prisma/schema.prisma."
    )
    if confirm("Generate it now?", default=True):
        return run_step(SERVER, ["run", "db:generate"]) == 0
    return state == "stale"  # a stale client may still work; a missing one won't


def backend_blockers(env: Dict[str, str]) -> List[str]:
    blockers = []
    if not env.get("DATABASE_URL"):
        blockers.append("DATABASE_URL is not set in server/.env: the backend exits on start without a database.")
    if not env.get("ALLOWED_ORIGINS"):
        blockers.append("ALLOWED_ORIGINS is not set in server/.env: the backend refuses to start.")
    return blockers


def frontend_warnings(cenv: Dict[str, str], senv: Dict[str, str], frontend_port: int) -> List[str]:
    warnings = []
    api = cenv.get("VITE_SIGNALING_SERVER_URL", "")
    if api:
        try:
            parts = urlsplit(api)
            api_port = parts.port or (443 if parts.scheme == "https" else 80)
        except ValueError:
            parts, api_port = None, None
        if parts and parts.hostname in ("localhost", "127.0.0.1", "::1") and api_port != backend_port():
            warnings.append(
                f"VITE_SIGNALING_SERVER_URL uses port {api_port} but the backend listens on {backend_port()}."
            )
    allowed = senv.get("ALLOWED_ORIGINS")
    origin = f"http://localhost:{frontend_port}"
    if allowed and not origin_allowed(origin, allowed):
        warnings.append(f"{origin} is not in ALLOWED_ORIGINS: the backend will reject requests from the frontend.")
    return warnings


def ensure_backend_config() -> bool:
    """server/.env exists and has what the backend needs to start."""
    if not (SERVER / ".env").is_file():
        warn("server/.env not found.")
        if confirm("Create it from a template now?", default=True):
            create_env_files(server=True, client=False)
    env = server_env()
    blockers = backend_blockers(env)
    for blocker in blockers:
        fail(blocker)
    if blockers and not confirm("Start the backend anyway?", default=False):
        return False
    return True


def ensure_client_config(mode: str = "development") -> Dict[str, str]:
    cenv = client_env(mode)
    if not cenv.get("VITE_SIGNALING_SERVER_URL"):
        warn("VITE_SIGNALING_SERVER_URL is not set (client/.env): the app can't reach the backend.")
        if not (CLIENT / ".env").exists() and confirm("Create client/.env from a template now?", default=True):
            create_env_files(server=False, client=True)
            cenv = client_env(mode)
    return cenv


def api_url_for_backend(cenv: Dict[str, str], port: int) -> Optional[str]:
    """
    VITE_SIGNALING_SERVER_URL pointed at a local backend on `port`, or None to leave client/.env as is
    (e.g. it points at a remote server). Keeps the scheme and host from client/.env.
    """
    url = cenv.get("VITE_SIGNALING_SERVER_URL", "")
    if not url:
        return f"http://localhost:{port}"
    try:
        parts = urlsplit(url)
        current = parts.port or (443 if parts.scheme == "https" else 80)
    except ValueError:
        return None
    is_local = parts.hostname in ("localhost", "127.0.0.1", "::1") or current == backend_port()
    if not is_local or current == port:
        return None
    host = f"[{parts.hostname}]" if parts.hostname and ":" in parts.hostname else parts.hostname
    return urlunsplit((parts.scheme, f"{host}:{port}", parts.path, parts.query, parts.fragment))


def origins_with_frontend(allowed_csv: str, frontend_port: int) -> Optional[str]:
    """ALLOWED_ORIGINS plus the local frontend origins, or None if they're already allowed."""
    wanted = [f"http://localhost:{frontend_port}", f"http://127.0.0.1:{frontend_port}"]
    missing = [o for o in wanted if not (allowed_csv and origin_allowed(o, allowed_csv))]
    if not missing:
        return None
    return ",".join([o for o in (x.strip() for x in allowed_csv.split(",")) if o] + missing)


def backend_service(port: int, dev: bool = True, frontend_port: Optional[int] = None) -> Service:
    env = {"PORT": str(port)}
    if frontend_port is not None:
        origins = origins_with_frontend(server_env().get("ALLOWED_ORIGINS", ""), frontend_port)
        if origins:
            env["ALLOWED_ORIGINS"] = origins
            note(f"Backend allows the frontend at http://localhost:{frontend_port} for this run.")
    return Service(
        "backend", SERVER, ["run", "dev"] if dev else ["start"], MAGENTA, f"http://localhost:{port}", env
    )


def frontend_service(port: int, preview: bool = False, backend_port_: Optional[int] = None) -> Service:
    env: Dict[str, str] = {}
    if backend_port_ is not None:
        api = api_url_for_backend(client_env("production" if preview else "development"), backend_port_)
        if api:
            env["VITE_SIGNALING_SERVER_URL"] = api
            note(f"Frontend talks to the backend at {api} for this run.")
    # --strictPort: open on exactly the port we checked, never silently on another one.
    args = ["run", "preview" if preview else "dev", "--", "--port", str(port), "--strictPort"]
    return Service("frontend", CLIENT, args, CYAN, f"http://localhost:{port}", env)


def warn_frontend_vs_running_backend(frontend_port: int, cenv: Dict[str, str]) -> None:
    """Frontend started on its own: the backend is whatever already runs, so only warn about mismatches."""
    for message in frontend_warnings(cenv, server_env(), frontend_port):
        warn(message)
    if frontend_port != FRONTEND_DEV_PORT:
        note("Restart the backend with option 1 if it rejects this frontend's origin.")


# ──────────────────────────────── actions ─────────────────────────────────


def claim_app_ports(frontend_default: int) -> Optional[Tuple[int, int]]:
    """Backend + frontend ports for a full run (asks about busy ones). None if cancelled."""
    be = claim_port(backend_port(), "backend", avoid=(frontend_default,))
    if be is None:
        return None
    fe = claim_port(frontend_default, "frontend", avoid=(be,))
    if fe is None:
        return None
    return be, fe


def action_run_all() -> int:
    if not check_node() or not ensure_deps([SERVER, CLIENT]) or not ensure_backend_config():
        return 1
    ensure_client_config()
    ports = claim_app_ports(FRONTEND_DEV_PORT)  # before Prisma: a running backend locks its engine file
    if not ports or not ensure_prisma_client():
        return 1
    be, fe = ports
    return run_together([backend_service(be, frontend_port=fe), frontend_service(fe, backend_port_=be)])


def action_run_frontend() -> int:
    if not check_node() or not ensure_deps([CLIENT]):
        return 1
    cenv = ensure_client_config()
    fe = claim_port(FRONTEND_DEV_PORT, "frontend")
    if fe is None:
        return 1
    warn_frontend_vs_running_backend(fe, cenv)
    if not port_in_use(backend_port()):
        note(f"No backend on port {backend_port()}: pages load, but calls need option 3 running too.")
    return run_foreground(frontend_service(fe))


def action_run_backend() -> int:
    if not check_node() or not ensure_deps([SERVER]) or not ensure_backend_config():
        return 1
    be = claim_port(backend_port(), "backend")
    if be is None or not ensure_prisma_client():
        return 1
    if be != backend_port():
        note(f"client/.env points at port {backend_port()}: use option 1 to run both on matching ports.")
    note("Runs with nodemon (restarts on file changes). Keys E/C/F/L toggle request-log detail.")
    return run_foreground(backend_service(be))


def action_preview() -> int:
    if not check_node() or not ensure_deps([SERVER, CLIENT]) or not ensure_backend_config():
        return 1
    ensure_client_config("production")
    ports = claim_app_ports(FRONTEND_PREVIEW_PORT)
    if not ports or not ensure_prisma_client():
        return 1
    be, fe = ports
    # Vite bakes VITE_* into the build, so build with the backend URL this run uses.
    build_env = {}
    api = api_url_for_backend(client_env("production"), be)
    if api:
        build_env["VITE_SIGNALING_SERVER_URL"] = api
    print(paint("\n▶ npm run build  (client)", BOLD))
    if run_foreground(Service("npm run build", CLIENT, ["run", "build"], env=build_env)) != 0:
        fail("npm run build failed.")
        return 1
    return run_together([backend_service(be, dev=False, frontend_port=fe), frontend_service(fe, preview=True)])


def action_install() -> int:
    if not check_node():
        return 1
    for directory in (ROOT, SERVER, CLIENT):
        if (directory / "package.json").is_file() and run_step(directory, ["install"]) != 0:
            return 1
    # npm may skip Prisma's postinstall script, so generate the client explicitly.
    return run_step(SERVER, ["run", "db:generate"])


class _Report:
    def __init__(self) -> None:
        self.problems = 0

    def ok(self, msg: str) -> None:
        ok(msg)

    def warn(self, msg: str) -> None:
        warn(msg)

    def fail(self, msg: str) -> None:
        self.problems += 1
        fail(msg)


def action_check() -> int:
    r = _Report()

    heading("Tools")
    r.ok(f"Python {platform.python_version()}")
    node, npm = node_path(), npm_path()
    if node and npm:
        major = node_major()
        line = f"Node {capture([node, '--version']).strip()} · npm {capture([npm, '--version']).strip()}"
        r.ok(line) if major is None or major >= MIN_NODE_MAJOR else r.warn(f"{line} (Node {MIN_NODE_MAJOR}+ needed)")
    else:
        r.fail("Node.js / npm not found on PATH")
    branch = git_branch()
    if branch:
        note(f"git branch: {branch}")

    heading("Dependencies")
    for directory in (ROOT, SERVER, CLIENT):
        name = DIR_LABELS[directory]
        if (directory / "node_modules").is_dir():
            r.ok(f"{name} node_modules installed")
        elif directory is ROOT:
            r.warn("root node_modules missing (only needed for the secret scan / pre-push hook)")
        else:
            r.fail(f"{name} node_modules missing: option 5 installs it")
    state = prisma_client_state()
    if state == "ok":
        r.ok("Prisma client generated and matches prisma/schema.prisma")
    elif state == "stale":
        r.warn("Prisma client is out of date with prisma/schema.prisma: option 8 regenerates it")
    else:
        r.fail("Prisma client not generated: option 8 generates it")

    heading("Backend config (server/.env)")
    senv = server_env()
    if not (SERVER / ".env").is_file():
        r.fail("server/.env not found: option 7 creates it")
    else:
        r.ok(f"PORT = {backend_port()}" + ("" if senv.get("PORT") else " (default)"))
        for blocker in backend_blockers(senv):
            r.fail(blocker)
        if senv.get("DATABASE_URL"):
            r.ok("DATABASE_URL set (hidden)")
        if senv.get("ALLOWED_ORIGINS"):
            r.ok(f"ALLOWED_ORIGINS = {senv['ALLOWED_ORIGINS']}")
        note("Metrics: " + ("on (METRICS_SECRET set)" if senv.get("METRICS_SECRET") else "off (set METRICS_SECRET to enable /api/metrics)"))
        if not (senv.get("VAPID_PUBLIC_KEY") and senv.get("VAPID_PRIVATE_KEY")):
            note("VAPID keys not set: temporary push keys are generated on every start")

    heading("Frontend config (client/.env*)")
    cenv = client_env()
    if cenv.get("VITE_SIGNALING_SERVER_URL"):
        r.ok(f"VITE_SIGNALING_SERVER_URL = {cenv['VITE_SIGNALING_SERVER_URL']}")
    else:
        r.fail("VITE_SIGNALING_SERVER_URL not set: option 7 creates client/.env")

    heading("Cross-checks")
    messages = frontend_warnings(cenv, senv, FRONTEND_DEV_PORT)
    for message in messages:
        r.warn(message)
    if not messages:
        r.ok("Frontend URL and allowed origins line up")

    heading("Ports")
    for port, label in (
        (backend_port(), "backend"),
        (FRONTEND_DEV_PORT, "frontend (dev)"),
        (FRONTEND_PREVIEW_PORT, "frontend (preview)"),
        (PRISMA_STUDIO_PORT, "Prisma Studio"),
    ):
        note(f"{port} {label}: " + (f"in use by {describe_port(port)}" if port_in_use(port) else "free"))

    print()
    if r.problems:
        fail(f"{r.problems} problem(s) to fix before the full app can run.")
        return 1
    ok("Everything needed to run the app is in place.")
    return 0


def action_create_env() -> int:
    create_env_files(server=True, client=True)
    return 0


def _needs_database() -> bool:
    if server_env().get("DATABASE_URL"):
        return True
    fail("DATABASE_URL is not set in server/.env.")
    return False


def action_prisma_generate() -> int:
    if not check_node() or not ensure_deps([SERVER]):
        return 1
    return run_step(SERVER, ["run", "db:generate"])


def action_migrate_deploy() -> int:
    if not check_node() or not ensure_deps([SERVER]) or not _needs_database():
        return 1
    return run_step(SERVER, ["run", "db:migrate"])


def action_migrate_dev() -> int:
    if not check_node() or not ensure_deps([SERVER]) or not _needs_database():
        return 1
    warn("Use this on a development database only: Prisma may offer to reset it if the schema has drifted.")
    if not confirm("Continue?", default=True):
        return 1
    return run_step(SERVER, ["run", "db:migrate:dev"])


def action_prisma_studio() -> int:
    if not check_node() or not ensure_deps([SERVER]) or not _needs_database():
        return 1
    return run_foreground(Service("Prisma Studio", SERVER, ["run", "db:studio"], url=f"http://localhost:{PRISMA_STUDIO_PORT}"))


def action_lint() -> int:
    if not check_node() or not ensure_deps([CLIENT]):
        return 1
    return run_step(CLIENT, ["run", "lint"])


def action_build() -> int:
    if not check_node() or not ensure_deps([CLIENT]):
        return 1
    return run_step(CLIENT, ["run", "build"])


def action_secret_scan() -> int:
    if not check_node() or not ensure_deps([ROOT]):
        return 1
    return run_step(ROOT, ["run", "secret-scan"])


def action_prepush() -> int:
    if not check_node() or not ensure_deps([ROOT, CLIENT]):
        return 1
    return run_step(ROOT, ["run", "prepush"])


def action_free_ports() -> int:
    ports = [backend_port(), FRONTEND_DEV_PORT, FRONTEND_PREVIEW_PORT, PRISMA_STUDIO_PORT]
    busy = [port for port in ports if listening_pids(port)]
    if not busy:
        ok("Nothing is listening on ports " + ", ".join(map(str, ports)) + ".")
        return 0
    for port in busy:
        note(f"port {port}: {describe_port(port)}")
    if not confirm("Stop these processes (and their npm / nodemon launchers)?", default=False):
        return 0
    failures = [port for port in busy if not stop_port(port)]
    for port in failures:
        fail(f"Port {port} is still in use.")
    if not failures:
        ok("All ports are free.")
    return 1 if failures else 0


# ─────────────────────────────── menu / CLI ───────────────────────────────


@dataclass
class Option:
    key: str
    label: str
    section: str
    handler: Callable[[], int]
    aliases: Tuple[str, ...] = ()


OPTIONS: List[Option] = [
    Option("1", "Run full app (backend + frontend)", "Run", action_run_all, ("all", "dev", "app")),
    Option("2", "Run frontend only", "Run", action_run_frontend, ("frontend", "fe", "client")),
    Option("3", "Run backend only", "Run", action_run_backend, ("backend", "be", "server")),
    Option("4", "Preview production build (build, then backend + vite preview)", "Run", action_preview, ("preview",)),
    Option("5", "Install dependencies (root, server, client)", "Setup", action_install, ("install",)),
    Option("6", "Check environment & config", "Setup", action_check, ("check", "doctor")),
    Option("7", "Create missing .env files from templates", "Setup", action_create_env, ("env", "init")),
    Option("8", "Generate Prisma client", "Database (Prisma)", action_prisma_generate, ("generate", "prisma")),
    Option("9", "Apply migrations (migrate deploy)", "Database (Prisma)", action_migrate_deploy, ("migrate",)),
    Option("10", "Create a new migration (migrate dev)", "Database (Prisma)", action_migrate_dev, ("migrate-dev",)),
    Option("11", "Open Prisma Studio", "Database (Prisma)", action_prisma_studio, ("studio",)),
    Option("12", "Lint frontend", "Quality", action_lint, ("lint",)),
    Option("13", "Build frontend for production", "Quality", action_build, ("build",)),
    Option("14", "Scan tracked files for secrets", "Quality", action_secret_scan, ("secrets", "secret-scan")),
    Option("15", "Run pre-push checks (secret scan + lint)", "Quality", action_prepush, ("prepush",)),
    Option("16", "Free dev ports (stop stuck servers)", "Tools", action_free_ports, ("ports", "free-ports")),
    Option("0", "Exit", "Tools", lambda: 0, ("exit", "quit", "q")),
]


def find_option(choice: str) -> Optional[Option]:
    choice = choice.strip().lower()
    return next((o for o in OPTIONS if choice == o.key or choice in o.aliases), None)


def _status_line() -> str:
    def dot(port: int) -> str:
        return paint("● running", GREEN) if port_in_use(port) else paint("○ stopped", DIM)

    parts = []
    branch = git_branch()
    if branch:
        parts.append(f"branch {paint(branch, BOLD)}")
    parts.append(f"backend :{backend_port()} {dot(backend_port())}")
    parts.append(f"frontend :{FRONTEND_DEV_PORT} {dot(FRONTEND_DEV_PORT)}")
    return "  " + "  ·  ".join(parts)


def print_menu() -> None:
    print("\n" + paint("  Oolo · dev launcher", BOLD, BLUE))
    print(_status_line())
    section = None
    for opt in OPTIONS:
        if opt.section != section:
            section = opt.section
            print("\n  " + paint(section.upper(), DIM, BOLD))
        print(f"   {paint(opt.key.rjust(2), CYAN, BOLD)}  {opt.label}")
    print()


def print_help() -> None:
    print(__doc__.strip() + "\n")
    print("Options:")
    for opt in OPTIONS:
        aliases = f"  (aliases: {', '.join(opt.aliases)})" if opt.aliases else ""
        print(f"  {opt.key.rjust(2)}  {opt.label}{aliases}")


def run_option(opt: Option) -> int:
    print(paint(f"\n▶ {opt.label}", BOLD))
    try:
        return opt.handler()
    except KeyboardInterrupt:
        print()
        return 130
    except RuntimeError as exc:
        fail(str(exc))
        return 1


def interactive() -> int:
    while True:
        print_menu()
        choice = ask(paint("  Choose an option: ", BOLD))
        if choice is None:
            print()
            return 0
        if not choice.strip():
            continue
        opt = find_option(choice)
        if opt is None:
            warn(f"Unknown option '{choice.strip()}'.")
            continue
        if opt.key == "0":
            return 0
        code = run_option(opt)
        print()
        if code == 130:
            note("Stopped.")
        elif code:
            warn(f"Finished with exit code {code}.")
        if ask(paint("  Press Enter to return to the menu… ", DIM)) is None:
            return code


def main(argv: List[str]) -> int:
    try:
        if argv and argv[0] in ("-h", "--help", "help"):
            print_help()
            return 0
        if argv:
            opt = find_option(argv[0])
            if opt is None:
                fail(f"Unknown option '{argv[0]}'.\n")
                print_help()
                return 2
            return run_option(opt)
        return interactive()
    except KeyboardInterrupt:
        print("\n  Bye.")
        return 130


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
