"""Read and validate saved deployment bundles before the workflow mutates them."""

from __future__ import annotations

import json
import os
from pathlib import Path

from .config import parse_profile
from .errors import InstallerError
from .log import log
from .validation import (
    absolute_input,
    exists,
    is_regular_file,
    known_unit,
    read_single_quoted_env,
    resolve_directory,
)


def load_existing(raw: str, *, test: bool, engine_option: str | None, force: bool) -> dict:
    try:
        deploy_dir = resolve_directory(absolute_input(raw))
    except ValueError as error:
        raise InstallerError("Choose a real saved deployment directory.") from error

    profile_path = deploy_dir / ".deployment-profile"
    profile = parse_profile(profile_path) if is_regular_file(profile_path) else None
    if profile not in {"production", "testing"}:
        raise InstallerError("Missing or unrecognized deployment profile.")
    test_mode = profile == "testing"
    if test and not test_mode:
        raise InstallerError("Cannot apply --test to a production bundle.")
    stack = "mihako-test" if test_mode else "mihako"

    compose_yaml = deploy_dir / "compose.yaml"
    env_file = deploy_dir / ".env"
    quadlet_dir = deploy_dir / "quadlet"
    if exists(compose_yaml) and exists(quadlet_dir):
        raise InstallerError("Mixed deployment bundles must be reconciled manually.")

    if is_regular_file(compose_yaml) and is_regular_file(env_file):
        saved_engine = read_single_quoted_env(env_file, "MIHAKO_DEPLOY_ENGINE")
        if saved_engine != "docker":
            raise InstallerError("Not a recognized installer Compose bundle.")
        saved_project = read_single_quoted_env(env_file, "COMPOSE_PROJECT_NAME")
        if saved_project != stack:
            raise InstallerError("Not a recognized installer Compose bundle.")
        if engine_option and engine_option != saved_engine:
            raise InstallerError(
                "Use the original engine to preserve its volumes."
            )
        method = "compose"
        engine = saved_engine
    elif (
        quadlet_dir.is_dir()
        and not quadlet_dir.is_symlink()
        and is_regular_file(quadlet_dir / f"{stack}-backend.container")
        and is_regular_file(quadlet_dir / f"{stack}.target")
    ):
        method = "quadlet"
        engine = "podman"
        if engine_option and engine_option != "podman":
            raise InstallerError(
                "Use the original engine to preserve its volumes."
            )
        _validate_saved_quadlet(deploy_dir, stack, force=force)
    else:
        raise InstallerError(
            "Not a recognized saved installer deployment; source checkouts "
            "cannot be removed."
        )

    info = {
        "deploy_dir": deploy_dir,
        "engine": engine,
        "method": method,
        "stack": stack,
        "test_mode": test_mode,
    }
    manifest = deploy_dir / "deployment.json"
    if not is_regular_file(manifest):
        raise InstallerError("Missing deployment.json. Restore the original installer bundle.")
    try:
        saved = json.loads(manifest.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise InstallerError("Cannot read deployment.json.") from error
    if (
        not isinstance(saved, dict)
        or saved.get("stack") != stack
        or saved.get("engine") != engine
        or saved.get("method") != method
        or saved.get("test_mode") is not test_mode
        or not isinstance(saved.get("settings"), dict)
    ):
        raise InstallerError("Deployment identity or settings do not match this bundle.")
    info["settings"] = saved["settings"]
    log(
        f"Selected saved deployment: {deploy_dir} ({engine}/{method}). "
        "Volumes and media will be preserved."
    )
    return info

def _validate_saved_quadlet(deploy_dir: Path, stack: str, *, force: bool) -> None:
    config_home = Path(
        os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")
    )
    installed_quadlet = config_home / "containers" / "systemd"
    installed_systemd = config_home / "systemd" / "user"
    for unit in sorted((deploy_dir / "quadlet").iterdir()):
        name = unit.name
        if not known_unit(name, stack):
            raise InstallerError(f"Unrecognized bundle unit: {name}")
        if not is_regular_file(unit):
            raise InstallerError(f"Bundle unit must be a regular file: {unit}")
        destination = installed_quadlet / name
        if name == f"{stack}.target":
            destination = installed_systemd / name
        if not exists(destination):
            continue
        if is_regular_file(destination) and destination.read_bytes() == unit.read_bytes():
            continue
        if force and is_regular_file(destination):
            continue
        raise InstallerError(
            "Installed unit differs from the bundle; reconcile it first or "
            f"use --force: {destination}"
        )
