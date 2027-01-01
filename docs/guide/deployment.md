# Deployment

Deploy Mihako on **AMD64** or **ARM64** using **Docker Compose** or **rootless Podman Quadlet** (Podman Compose is not supported). Always deploy matching Web and Backend image tags.

Mihako 4.0 requires a fresh installation. Start with empty app, cache and
service volumes. Keep the previous stack stopped and intact for rollback.
Never attach an earlier database, reuse a downloader session or share writable
media between stacks. The installer manages only bundles created for Mihako.

Choose a deployment method:

- **[CLI installer](#cli-installer) (recommended):** Generates and validates a ready-to-run Compose or Quadlet setup using `install.pyz`.
- **[Docker Compose](#docker-compose):** Manually configure `compose.yaml` and `.env`.
- **[Rootless Podman Quadlet](#rootless-podman-quadlet):** Manually install systemd Quadlet units under a dedicated non-root user.
- **[Source installation](#source-installation):** Build and run directly with Node.js.

## Share a NAS library

Already running Mihako? [Reconfigure the existing deployment](#managing-installer-deployments)
to change mounts or services. Switching mounts does not move your files.

1. Use the [CLI installer](#cli-installer) on the NAS. Replace the example
   `--media` path with your existing host folder, for example
   `--media "/volume1/Anime Collection"`. Check [folder permissions](#permissions-and-selinux)
   first. Mihako sees this folder as `/data/media` inside the container.
2. Choose how clients will connect. The default `127.0.0.1:3000` is local to
   the NAS. For public access or a mobile home-screen app, use an
   [HTTPS reverse proxy](#https-reverse-proxy). On a trusted LAN,
   you can bind to the NAS's LAN address with `--bind <NAS_LAN_IP>` during
   installation. For Desktop over HTTP, also [enable device access](#device-access-over-http).
3. Run the installation. For Docker Compose, open the deployment directory
   (`cd "$HOME/mihako"` with the example below) and run
   `docker compose logs --no-color backend | grep -F 'Initial password:'` to read the initial password.
4. From a second device, open the server address and sign in. Check **Files**
   for a known video and play it. If the page loads but files are missing,
   check [media mounts](#media-directories) and use the container path in
   **Settings → Library**. Adding a host path in Settings cannot create a mount.

## CLI installer

Install Docker with Compose v2, or complete the [dedicated user setup](#dedicated-user) for rootless Podman, then run:

```sh
installer="$(mktemp)"
curl -fsSL https://raw.githubusercontent.com/qw0er/Mihako/main/scripts/install.pyz -o "$installer"
python3 "$installer" install --engine docker --deploy-dir "$HOME/mihako" --media /srv/mihako/media
rm -f "$installer"
```

> **Note:** A Python zipapp must be a seekable file and cannot be piped directly into `python3`, so the snippet downloads to a temporary file first. From a source checkout, run `python3 scripts/install.pyz install` directly.

### How the installer works

- **Self-contained:** `install.pyz` requires only Python 3.9+ (standard library) and bundles all deployment templates—nothing is fetched at runtime.
- **Validation & permissions:** Configuration is rendered in memory and written to the deployment directory. Compose reconfiguration writes a temporary pair to `/dev/shm` (falling back to `TMPDIR`) for validation, then removes it. If Docker socket access is denied, the installer prompts for `sudo`; non-interactive runs require Docker socket access or pre-authorized `sudo`. Rootless Podman commands run as the service user.
- **Engine & defaults:** If only one container engine is installed, it is detected automatically; if both are present, pass `--engine docker` or `--engine podman` (Podman uses rootless Quadlet). Defaults: `~/mihako` (`~/mihako-test` with `--test`), bind `127.0.0.1:3000`, tag `latest`, managed media volume, and log level `info` (`debug` with `--test`) to `stdout`.
- **Native management:** After installation, manage the stack with native `docker compose` or `systemctl --user` commands (printed by the installer). No Python runtime or management script is needed for daily operations.
- **Startup:** Once the service start commands succeed, the installer prints
  the Web address when Web is enabled and probes `/api/health` (plus bundled
  qBittorrent/Jackett ports when selected), clearly distinguishing a successful
  start command from a confirmed healthy service. When `--allow-device-http` is
  set, it also checks for the `X-Mihako-Device-HTTP: enabled` header.

### Media directories

Pass `--media` for your primary host media directory, and repeat `--extra-media` for additional directories:

```sh
python3 scripts/install.pyz install \
  --engine podman \
  --deploy-dir "$HOME/mihako" \
  --media /srv/mihako/media \
  --extra-media /srv/mihako/extra \
  --qbit --jackett
```

Each process sees its own path:

| Host / NAS path | Mihako container path | qBittorrent container path |
| --- | --- | --- |
| Primary `--media` (or managed volume) | `/data/media` | `/data/media` (bundled) or matching completed path (external) |
| Each `--extra-media` | `/data/extra/1`, `/data/extra/2`, … | Not mounted (Mihako only) |

- Always configure **container paths** (such as `/data/media`) in **Settings → Library**. Entering a host/NAS path in Settings cannot create a container mount.
- Scanning and playback work on read-only folders. Moving/deleting files and automatic downloads require **write access**. The installer reports readability, writability, free space, and (for Docker Compose) whether the folder owner differs from UID `1000`.
- Relative paths resolve from the current working directory.
- Additional directories mount inside Backend at `/data/extra/1`, `/data/extra/2`, etc. For new setups, they are added to initial resource roots automatically; for existing installations, add those container paths in **Settings** after reconfiguration.
- The bundled downloader always writes completed downloads to the primary `--media` location (or managed volume).
- SELinux `:z` shared labels are applied automatically when SELinux is enforcing or permissive and host media is used. Override with `--selinux-relabel` or `--no-selinux-relabel`.
- Keep the generated deployment folder; failures are recorded in `install.log`.

### Backend-only mode (`--no-web`)

Pass `--no-web` to omit the Web container and publish Backend directly on the configured bind address and port. This exposes the API only (no browser UI). Use `--web` during reconfiguration to restore Web.

- Use HTTPS for remote desktop clients unless you explicitly [allow HTTP](#device-access-over-http) on a trusted network. Place a TLS reverse proxy in front of Backend—or use SSH port forwarding—and set `MIHAKO_TRUSTED_PROXIES` (in `.env` for Docker, or in the Backend unit for Quadlet) to the proxy's actual source address.
- Configure the proxy to preserve `Host` and set `X-Forwarded-Proto` from the client connection.
- When Web is disabled, omit `web` and `mihako-web.service` from management commands.

### Logging

- Set verbosity with `--log-level` (`info` by default, `debug` with `--test`).
- Use `--log-destination file` or `--log-destination both` to write rotating logs to `logs/mihako.log` under the deployment directory.
- The container user (UID/GID 1000 for Docker; mapped to the service user for rootless Quadlet) needs write access to `logs/` and search (`+x`) access to parent directories.
- Reconfiguration archives the old deployment directory (including its logs) and creates a new log directory.
- Use `--log-path /absolute/dedicated-directory/mihako.log` to write elsewhere on the host. The parent directory must already exist, should be a dedicated directory outside the deployment folder, and is **not** automatically SELinux-relabeled.

### Managing installer deployments

```sh
python3 scripts/install.pyz reconfigure "$HOME/mihako"
python3 scripts/install.pyz remove "$HOME/mihako"
```

| Command | Purpose |
| --- | --- |
| `install` | Configure and start a new deployment (refuses to overwrite existing Quadlet units) |
| `reconfigure DIRECTORY` | Archive a saved deployment and apply updated settings in place |
| `remove DIRECTORY` | Stop a saved deployment and archive/remove its active configuration |

`reconfigure` and `remove` also accept `--force` to back up conflicting regular Quadlet unit files into a sibling `*.quadlet-backup.*` directory before replacing or removing them (symlinks and unrelated custom units still block the operation).

**How `deployment.json` and `reconfigure` work:**

- `deployment.json` records installer choices so `reconfigure` can inherit them; explicit flags override saved values. Runtime config still lives in `.env`/Compose or Quadlet units—manual edits to those files are allowed, but are **not** imported back into `deployment.json` (pass flags to preserve them across `reconfigure`).
- Clearing saved options: use `--no-qbit` / `--no-jackett` to disable optional services, `--managed-media` to switch from a host path to the managed volume, `--clear-extra-media` to drop extra mounts, and `--public-origin ''` to clear a fixed origin. Repeating `--extra-media` replaces the saved list. Changing media mounts does not move existing files.
- `reconfigure` keeps the engine and method, validates the new templates (and pulls Quadlet images) before stopping the old stack, then archives the old folder to a sibling backup while preserving volumes and media. Configuration archives are not data backups; if replacement fails after shutdown, restore the archived folder and matching data.
- Keep both `deployment.json` and `.deployment-profile` with the generated files. The installer checks their identity before reconfiguration and removal.
- For `--generate-only` Quadlet bundles, copy `.container`, `.volume`, and `.network` files from `DIRECTORY/quadlet/` to `${XDG_CONFIG_HOME:-$HOME/.config}/containers/systemd/`, copy `.target` to `${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/`, run `systemctl --user daemon-reload`, and enable/start the target.

### Testing deployment

```sh
python3 scripts/install.pyz install --test
```

Uses the `testing` tag, `mihako-test` namespace, app port `3001`, qBittorrent ports `8081`/`6882`, and Jackett port `9118`. Host media mounts are disabled in `--test` mode. Use independent credentials and sample media—never import production app data. Wait for both image manifests before passing `--image-tag test-<full-SHA>`. Each engine/account supports one installer-managed testing namespace (network access is not isolated).

### CLI options reference

| Option | Purpose |
| --- | --- |
| `--deploy-dir DIRECTORY` | Deployment directory (default: `~/mihako`, or `~/mihako-test` with `--test`) |
| `--engine docker` / `--engine podman` | Select container engine (required when both are installed) |
| `--web` / `--no-web` | Include Web UI (default) or publish Backend API directly |
| `--image-tag TAG` | Matching Web/Backend image tag (default: `latest`) |
| `--log-level LEVEL` | `trace`, `debug`, `info`, `warn`, `error`, `fatal`, or `silent` (default: `info`; `debug` with `--test`) |
| `--log-destination MODE` | `stdout`, `file`, or `both` (default: `stdout`) |
| `--log-path FILE` | Host Backend log file (default: `DEPLOY_DIR/logs/mihako.log`; custom parent must exist) |
| `--media DIRECTORY` / `--managed-media` | Use an existing primary host directory or a managed volume |
| `--extra-media DIRECTORY` / `--clear-extra-media` | Replace the additional mount list or clear it |
| `--selinux-relabel` / `--no-selinux-relabel` | Override automatic `:z` labeling |
| `--bind IPV4` | Application bind address (default: `127.0.0.1`) |
| `--port PORT` | Application host port (default: `3000`) |
| `--allow-device-http` / `--no-allow-device-http` | Enable or disable [remote HTTP device authentication](#device-access-over-http). Off by default. |
| `--public-origin ORIGIN` | Optional fixed HTTPS browser origin |
| `--qbit` / `--jackett` | Include bundled qBittorrent or Jackett (`--no-qbit` / `--no-jackett` disables them) |
| `--qbit-port PORT` | qBittorrent WebUI port (default: `8080`) |
| `--peer-port PORT` | qBittorrent peer TCP/UDP port (default: `6881`) |
| `--jackett-port PORT` | Jackett WebUI port (default: `9117`) |
| `--generate-only` | Write configuration without starting services |
| `--test` | Use isolated testing images, services, network, volumes, and ports |

## Docker Compose

### Manual installation

Save [compose.yaml](../../deployment/templates/compose.yaml) and [.env.example](../../deployment/templates/.env.example) as `compose.yaml` and `.env` in a new deployment folder (the repository-root Compose file builds from source instead). Generic templates use Compose profiles for optional services; installer-generated Compose files include only the selected services and do not use profiles.

All `.env` settings are optional:

| `.env` setting | Purpose |
| --- | --- |
| `MIHAKO_TAG` | Matching Web/Backend image tag (default: `latest`) |
| `MIHAKO_LOG_LEVEL` | Backend log level (default: `info`) |
| `MIHAKO_MEDIA_PATH` | Absolute host media directory (omit for a managed volume) |
| `COMPOSE_PROFILES=qbittorrent,jackett` | Include either or both bundled services |
| `MIHAKO_BIND_ADDRESS=0.0.0.0` | Allow LAN access (default: `127.0.0.1`) |
| `MIHAKO_PORT` | Browser port (default: `3000`) |
| `MIHAKO_PUBLIC_ORIGIN=https://anime.example.com` | Optional fixed HTTPS address |

Start the stack from that folder:

```sh
docker compose pull
docker compose up -d
docker compose logs backend
```

Open `http://localhost:3000` (or your server IP and port). Read the one-time initial password from the Backend logs, then see [first use](README.md#first-use).

## Rootless Podman Quadlet

Requires Linux, rootless Podman with Quadlet, cgroup v2, and a systemd user session. Run all Podman and `systemctl --user` commands as the same non-root account.

On minimal Debian 13 installations, install the rootless networking tools
alongside Podman. The default Netavark setup tested here used `passt`,
`nftables` and `aardvark-dns`. If the target starts but the backend stays
inactive, inspect `journalctl --user -u mihako-backend.service`. A missing
`nft` executable prevents network setup before the application starts.

### Dedicated user

An administrator can create a dedicated service account and enable lingering so services run after logout/reboot:

```sh
sudo useradd --create-home --shell /bin/bash mihako
sudo loginctl enable-linger mihako
sudo machinectl shell mihako@.host
```

Skip account creation if it already exists. If `machinectl` is unavailable, log in over SSH as `mihako` (a plain `su` may not establish a systemd user session). Ensure `/etc/subuid` and `/etc/subgid` allocate at least 65,536 subordinate UIDs/GIDs for the account.

### Manual installation

If using the CLI installer, run it inside this account—selecting Podman uses Quadlet automatically. For manual installation from a source checkout, copy the [canonical units](../../deployment/templates/quadlet/):

```sh
mkdir -p ~/.config/containers/systemd ~/.config/systemd/user
cp deployment/templates/quadlet/mihako.network ~/.config/containers/systemd/
cp deployment/templates/quadlet/*.volume ~/.config/containers/systemd/
cp deployment/templates/quadlet/mihako-backend.container ~/.config/containers/systemd/
cp deployment/templates/quadlet/mihako-web.container ~/.config/containers/systemd/
cp deployment/templates/quadlet/mihako.target ~/.config/systemd/user/
```

Review image tags, `PublishPort`, environment variables, and media mounts in the copied files (Quadlet reads its unit files, not Compose `.env`). To include qBittorrent or Jackett, copy both their `.container` and `-init.container` files—volume files alone do not start optional services.

Pull every selected container image (`Image=` in the installed units), then enable and start the target:

```sh
systemctl --user daemon-reload
systemctl --user enable --now mihako.target
journalctl --user -u mihako-backend.service -n 100
```

Enable only `mihako.target` (stopping it later does not disable boot startup; use `systemctl --user disable mihako.target` to disable it). Open the configured address and use the initial password from Backend logs.

## Storage and optional services

### Permissions and SELinux

- Backend and bundled qBittorrent require read, write, and directory search (`+x`) access to media directories.
- Docker Compose runs Backend as UID/GID `1000` (`node`); rootless Podman maps the host service account to UID/GID `1000` inside the container. Prepare host ownership or ACLs before starting (the installer does not recursively `chown` host media).
- On SELinux hosts, shared media mounts require `:z` labels. Apply relabeling only to a dedicated media tree; use administrator-prepared labels on NFS or storage that must retain existing labels.

### Writable media for file management

Backend mounts `/data/media` read-write (`:rw`) in Docker Compose and rootless Podman Quadlet so **Files** can move and permanently delete files and folders.

- Read-only roots still allow playback, but Move/Delete will be rejected. Do **not** change read-only credential or configuration mounts.
- Move/Delete uses Node filesystem APIs without an external `coreutils` dependency. See [operations](operations.md#move-and-delete-originals) for confirmation, preservation, and download-client behavior.

### Optional services

| Service | Setup |
| --- | --- |
| Bundled qBittorrent | New installations connect automatically; view WebUI credentials in **Settings → Downloads → qBittorrent** |
| External qBittorrent | Save credentials, test connection, then save and validate the destination |
| Bundled Jackett | Connects from shared configuration; [select sites](jackett-setup.md) |

Mihako enables selective file downloads for qBittorrent Web API 2.11.9 or
newer. If season-pack selection is unavailable on an external client, check
its Web API version and enable a separate incomplete directory.

Completed downloads use `/data/media` and incomplete files use `/data/incomplete`. External downloaders must map completed paths to the same files visible to Backend. After changing downloader credentials, update **Settings** and revalidate the destination. Existing configurations are never reset by initialization.

## Network and reverse proxy

Domains, IPs, and custom ports work without registering an access address.

### Device access over HTTP

For an isolated LAN, choose **Local network** in the website installer or
add `--bind 192.168.1.10 --allow-device-http` to the install command.
Replace the example IP with the server's LAN address. Connect Desktop to
`http://192.168.1.10:3000` using your chosen port.

For an existing installer deployment, use the updated installer and Backend.
Run `python3 scripts/install.pyz reconfigure "$HOME/mihako" --allow-device-http`
from a checkout. To disable it again, use `--no-allow-device-http`.
For manual deployments set `MIHAKO_ALLOW_DEVICE_HTTP=true` on Backend
and recreate the container. Binding an address alone does not opt in.

**This setting affects every client that can reach Backend.** HTTP exposes
passwords and bearer tokens to anyone who can observe the connection.
Restrict access to trusted devices. Keep the setting off for public deployments
and use [HTTPS](#https-reverse-proxy). A private or VPN address does not
guarantee encryption. The setting does not change Web login, PWA installation
requirements or the built-in desktop server.

If Desktop reports that HTTP device login is unavailable, check the server
version and setting. The response from `/api/health` must include
`X-Mihako-Device-HTTP: enabled`. Check any proxy in front of the server too.

### HTTPS reverse proxy

For a fixed HTTPS domain, set `MIHAKO_PUBLIC_ORIGIN` in Compose `.env` or in **both** Quadlet Web and Backend units, then point your TLS proxy at Web and preserve `Host`/`Origin`:

```caddyfile
anime.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

The fixed origin declares the external scheme, so the proxy must terminate and enforce HTTPS (local HTTP remains usable via a different address). Recreate or restart Web and Backend after changes.

### Advanced proxy and host settings

- **Multiple or automatic HTTPS addresses:** Leave `MIHAKO_PUBLIC_ORIGIN` unset and set `MIHAKO_WEB_TRUSTED_PROXIES` to space-separated proxy IPs/CIDRs as seen by Web (also useful for preserving client IPs). A host proxy behind Docker may appear as a bridge gateway—check Web logs to verify. Backend's trust of Web is preconfigured via `MIHAKO_TRUSTED_PROXIES`.
- **Host allowlist:** `MIHAKO_ALLOWED_HOSTS` optionally restricts Backend to exact comma-separated hostnames/IPs without ports. Include `127.0.0.1` for the Backend container health check and any hostnames clients use to connect.
- Keep Backend private and management WebUIs on loopback or behind protected access. See [configuration](operations.md#environment-variables) for all environment variables.

### SSH port forwarding

For remote access when using loopback defaults:

```sh
ssh -N -L 3000:127.0.0.1:3000 user@server
```

## Operations and maintenance

Run Docker commands from the deployment folder (with Docker socket access or `sudo`). Run Quadlet commands as the owning service account.

### Day-to-day commands

| Task | Docker Compose | Rootless Quadlet |
| --- | --- | --- |
| Status | `docker compose ps` | `systemctl --user status mihako-backend.service mihako-web.service` |
| Logs | `docker compose logs -f --tail=100 backend web` | `journalctl --user -u mihako-backend.service -u mihako-web.service -f` |
| Stop application | `docker compose stop web backend` | `systemctl --user stop mihako-web.service mihako-backend.service` |
| Start application | `docker compose up -d backend web` | `systemctl --user start mihako-backend.service mihako-web.service` |
| Stop all | `docker compose stop` | `systemctl --user stop mihako.target` |
| Start all | `docker compose up -d` | `systemctl --user start mihako.target` |

For `--test` Quadlet deployments, use `mihako-test.target` and `mihako-test-*.service`.

### Finding the initial password

Ask the server owner for the password if someone else installed Mihako.
For a new installation, run the command printed by the installer on the server.
You can also use the matching command below on the server.

**Docker Compose** — run in the deployment directory.

```sh
docker compose logs --no-color backend | grep -F 'Initial password:'
```

**Rootless Quadlet** — run as the user who installed Mihako.

```sh
journalctl --user -u mihako-backend.service --no-pager -g 'Initial password:' -n 1
```

Backend prints the generated password once at first startup. If startup is
still in progress, retry shortly. Restarting does not generate a new password.
After changing the password, the original log entry no longer works.
If the logs are gone and you have lost the current password, follow the reset
steps below. Resetting and restarting signs out all devices and revokes media links.

### Resetting the password

Run the reset command, then restart the application services:

```sh
# Docker Compose
docker compose exec backend node apps/server/dist/cli.js auth reset-password
docker compose restart backend web

# Rootless Quadlet
podman exec mihako-backend node apps/server/dist/cli.js auth reset-password
systemctl --user restart mihako-backend.service mihako-web.service
```

### Updates

[Back up](#backup-and-recovery) before updating. Always pull all selected images before replacing or restarting services, and keep Web and Backend on matching tags. Moving tags (`latest`, `testing`) resolve to new builds; pinned release tags stay pinned. Image updates do not upgrade deployment templates—use a newer installer and `reconfigure` when a release requires template changes.

#### Docker Compose updates

Set `MIHAKO_TAG` in `.env`, then update the application only:

```sh
docker compose pull backend web &&
  docker compose up -d --no-deps backend web
```

Or update all configured services (including bundled qBittorrent/Jackett):

```sh
docker compose pull && docker compose up -d
```

Merge any required template changes; do not delete volumes.

#### Rootless Podman Quadlet updates

Run as the service account, using the actual `Image=` values from your `.container` files (if you edit unit files, run `systemctl --user daemon-reload` before restarting):

```sh
# Application only
podman pull ghcr.io/qw0er/mihako-backend:latest ghcr.io/qw0er/mihako-web:latest &&
  systemctl --user restart mihako-backend.service mihako-web.service

# Application and optional services (omit any service not installed)
podman pull ghcr.io/qw0er/mihako-backend:latest ghcr.io/qw0er/mihako-web:latest \
  docker.io/linuxserver/qbittorrent:latest ghcr.io/linuxserver/jackett:latest &&
  systemctl --user restart mihako-backend.service mihako-web.service \
    mihako-qbittorrent.service mihako-jackett.service
```

The `&&` prevents restarts if pulling fails. Restart the container services directly (their one-shot initializers continue to handle bootstrap). `mihako.target` uses `Wants=`, so optional services stay running during an application-only restart. For testing bundles, use `testing` images and `mihako-test-*.service` names.

### Backup and recovery

Stop the services that own the volumes before copying them. Preserve ownership, and never copy a live SQLite file alone.

| Volume | Contents |
| --- | --- |
| `mihako-app` | Database, settings, credentials, and prepared copies |
| `mihako-cache` | Rebuildable artwork and media inspections. This volume can be omitted from backups. |
| `mihako-media` or host media path | Original media and completed downloads |
| `mihako-qbittorrent-config` | Downloader settings and task state |
| `mihako-qbittorrent-connection` | Bundled credentials (back up together with app/downloader state) |
| `mihako-qbittorrent-incomplete` | In-progress downloads |
| `mihako-jackett-config` | Jackett settings, API key, and sites |

Restore matching application/service data and ownership while stopped, then start matching image versions. Database rollback requires the pre-update backup. Never share one `mihako-app` volume between backends or between production and testing.

### Uninstall

- **Installer-managed:** Run `python3 scripts/install.pyz remove DIRECTORY`.
- **Docker Compose:** Run `docker compose down --remove-orphans` (preserves volumes and media).
- **Manual Quadlet:** Stop and disable `mihako.target`, remove only this stack's installed unit files, and run `systemctl --user daemon-reload`. Keep persistent volumes unless intentionally deleting data.

## Source installation

Install the Node.js version in `.nvmrc` and ensure `ffmpeg` and `ffprobe` are available on `PATH`.

### Backend only

From the repository root:

```sh
npm ci
npm run build --workspace @mihako/backend
npm run start:backend
```

Backend listens on `127.0.0.1:3000` by default. Check `/api/health` and sign in with the first-start password from logs. Local clients can connect via loopback; for remote clients, point a TLS reverse proxy directly at Backend, set `MIHAKO_TRUSTED_PROXIES` to the proxy's actual source address, preserve `Host`, and set `X-Forwarded-Proto` from the connection. See the [device session API](../development/clients.md#device-session-api).

### Web and Backend together

To build and serve both the browser interface and API from the repository root:

```sh
npm start
```

For development, use `npm run dev`. To update a source installation, stop the server, back up data, check out the target release, and repeat the build/start commands. See [Development](../development/README.md).
