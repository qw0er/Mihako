"""Mount permission, free-space, and post-startup readiness diagnostics."""

from __future__ import annotations

import os
import shutil
import socket
import time
import urllib.error
import urllib.request

from .config import Settings
from .log import log


def format_bytes(size_bytes: int) -> str:
    """Format a byte count using binary units (GiB, MiB, etc.)."""

    units = ("B", "KiB", "MiB", "GiB", "TiB", "PiB")
    value = float(max(0, size_bytes))
    unit = 0
    while value >= 1024.0 and unit < len(units) - 1:
        value /= 1024.0
        unit += 1
    if unit == 0:
        return f"{int(value)} {units[unit]}"
    return f"{value:.1f} {units[unit]}"


def report_media_mounts(settings: Settings) -> None:
    """Log process-perspective mount views, permissions, and free space."""

    if not settings.media_path and not settings.extra_paths:
        qbit_view = " · qBittorrent: /data/media" if settings.qbit else ""
        log(f"Mount: managed volume -> Mihako: /data/media{qbit_view}")
        return

    mounts: list[tuple[str, str, bool]] = []
    if settings.media_path:
        mounts.append((settings.media_path, "/data/media", True))
    for index, extra in enumerate(settings.extra_paths, start=1):
        mounts.append((extra, f"/data/extra/{index}", False))

    for host_path, container_path, is_primary in mounts:
        qbit_view = " · qBittorrent: /data/media" if is_primary and settings.qbit else ""
        readable = os.access(host_path, os.R_OK | os.X_OK)
        writable = os.access(host_path, os.W_OK)
        access_parts = [
            "readable" if readable else "not readable",
            "writable" if writable else "read-only",
        ]
        try:
            free = shutil.disk_usage(host_path).free
            access_parts.append(f"{format_bytes(free)} free")
        except OSError:
            pass
        log(
            f"Mount: {host_path} -> Mihako: {container_path}{qbit_view} "
            f"({', '.join(access_parts)})"
        )
        if not writable:
            log(
                f"Warning: {host_path} (container: {container_path}) is read-only. "
                "Scanning and playback work, but moving/deleting files and "
                "automatic downloads require write access."
            )
        if settings.method == "compose" and os.name == "posix":
            try:
                st = os.stat(host_path)
            except OSError:
                continue
            world_writable = bool(st.st_mode & 0o002)
            if st.st_uid != 1000 and not world_writable:
                log(
                    f"Note: {host_path} is owned by UID {st.st_uid} (not UID 1000). "
                    "Docker Backend runs as UID/GID 1000; ensure group/ACL write "
                    "permissions if moving/deleting files or downloading."
                )

    log(
        "Container path reminder: configure /data/media (not the host path) in "
        "Settings -> Library; adding a host path in Settings cannot create a "
        "container mount."
    )


def _health_timeout(explicit: float | None) -> float:
    if explicit is not None:
        return max(0.1, explicit)
    raw = os.environ.get("MIHAKO_INSTALL_HEALTH_TIMEOUT", "").strip()
    if raw:
        try:
            return max(0.1, float(raw))
        except ValueError:
            pass
    return 8.0


def probe_backend_health(
    host: str,
    port: int,
    *,
    timeout_seconds: float | None = None,
) -> tuple[bool, int | None, str | None, str]:
    """Poll http://{host}:{port}/api/health until HTTP 200 or timeout."""

    url = f"http://{host}:{port}/api/health"
    deadline = time.monotonic() + _health_timeout(timeout_seconds)
    last_status: int | None = None
    last_reason = "no response"

    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        request_timeout = min(1.0, max(0.1, remaining))
        try:
            with opener.open(url, timeout=request_timeout) as response:
                status = response.getcode()
                device_http = response.headers.get("X-Mihako-Device-HTTP")
                if status == 200:
                    return (True, 200, device_http, "ok")
                last_status = status
                last_reason = f"HTTP {status}"
        except urllib.error.HTTPError as error:
            last_status = error.code
            last_reason = f"HTTP {error.code}"
        except (urllib.error.URLError, OSError, TimeoutError) as error:
            reason = getattr(error, "reason", error)
            last_reason = str(reason) or "connection failed"
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        time.sleep(min(0.25, remaining))

    return (False, last_status, None, last_reason)


def probe_tcp_service(
    host: str,
    port: int,
    *,
    timeout_seconds: float = 0.5,
) -> bool:
    """Return True when host:port accepts a TCP connection."""

    try:
        with socket.create_connection((host, port), timeout=timeout_seconds):
            return True
    except OSError:
        return False


def report_startup_diagnostics(
    settings: Settings,
    *,
    address: str,
    password_command: str,
    reconfigure: bool,
) -> None:
    """Probe Backend and optional services after startup, then report next steps."""

    probe_host = "127.0.0.1" if settings.bind_address == "0.0.0.0" else settings.bind_address
    health_url = f"http://{probe_host}:{settings.app_port}/api/health"
    healthy, _status, device_http_header, reason = probe_backend_health(
        probe_host, settings.app_port
    )
    if healthy:
        log(f"Startup check: Backend is healthy (HTTP 200 at {health_url}).")
        if settings.allow_device_http:
            if device_http_header == "enabled":
                log(
                    "Startup check: HTTP device login confirmed "
                    "(X-Mihako-Device-HTTP: enabled)."
                )
            else:
                log(
                    "Startup check warning: HTTP device login was enabled, but "
                    "/api/health did not return X-Mihako-Device-HTTP: enabled."
                )
    else:
        log(
            "Startup check warning: start command succeeded, but Backend did not "
            f"confirm readiness at {health_url} ({reason}). Services may still be "
            "starting; inspect Backend logs and verify /api/health."
        )

    if settings.qbit:
        reachable = probe_tcp_service("127.0.0.1", settings.qbit_port)
        state = "reachable" if reachable else "still starting"
        log(
            f"Service check: qBittorrent WebUI {state} at "
            f"http://127.0.0.1:{settings.qbit_port}"
        )
    if settings.jackett:
        reachable = probe_tcp_service("127.0.0.1", settings.jackett_port)
        state = "reachable" if reachable else "still starting"
        log(
            f"Service check: Jackett WebUI {state} at "
            f"http://127.0.0.1:{settings.jackett_port}"
        )

    report_media_mounts(settings)

    if not reconfigure:
        log(f"Password check: {password_command}")

    if settings.public_origin or settings.bind_address != "127.0.0.1":
        log(
            f"Next step: from a second device, open {address}, sign in, and play "
            "a known file in Files to confirm network access and media mounts."
        )
    else:
        log(
            f"Next step: open {address}, sign in, and play a known file in Files "
            "to confirm media mounts."
        )
