export const defaultDirectory = "$HOME/mihako";
export const ports = {
	port: 3000,
	"qbit-port": 8080,
	"peer-port": 6881,
	"jackett-port": 9117,
};

function shellPath(path: string) {
	return path === defaultDirectory
		? '"$HOME/mihako"'
		: `'${path.replaceAll("'", "'\\''")}'`;
}

function lanAddress(address: string) {
	if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(address))
		return false;
	const parts = address.split(".").map(Number);
	return (
		parts.every((n) => n <= 255) &&
		(parts[0] === 10 ||
			(parts[0] === 192 && parts[1] === 168) ||
			(parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31))
	);
}

function httpsOrigin(value: string) {
	if (!/^https:\/\/[a-z\d](?:[a-z\d.-]*[a-z\d])?(?::\d{1,5})?$/i.test(value))
		return false;
	try {
		const url = new URL(value);
		return (
			url.port !== "0" &&
			url.hostname
				.split(".")
				.every(
					(label) => label && !label.startsWith("-") && !label.endsWith("-"),
				)
		);
	} catch {
		return false;
	}
}

// Keep path restrictions aligned with scripts/installer/mihako_install/validation.py.
function validPath(path: string) {
	return (
		path.startsWith("/") &&
		!/^[/]+$/.test(path) &&
		!/[:"'\\$`%\p{Cc}]/u.test(path) &&
		!path.split("/").some((part) => part === "." || part === "..")
	);
}

export function planInstall(data: FormData, zh: boolean) {
	const t = (en: string, cn: string) => (zh ? cn : en);
	const value = (key: string, fallback = "") =>
		String(data.get(key) ?? fallback).trim();
	const podman = value("engine") === "podman";
	const web = !data.has("api");
	const dir = value("directory", defaultDirectory);
	const media =
		value("storage") === "host"
			? data.getAll("media").map((item) => String(item).trim())
			: [];
	if (!dir)
		return {
			error: t(
				"Enter a new installation directory in Advanced settings.",
				"请在高级设置中填写新安装目录。",
			),
		};
	if (media.includes(""))
		return {
			error: t(
				"Enter the full path of each existing media folder on the server.",
				"请填写服务器上每个已有媒体目录的完整路径。",
			),
		};
	const paths = [dir, ...media];
	if (
		(dir !== defaultDirectory && !validPath(dir)) ||
		media.some((path) => !validPath(path)) ||
		media.length > 64
	)
		return {
			error: t(
				"Use absolute folder paths without quotes, colons, backslashes, $, %, backticks or dot segments.",
				"请填写绝对路径，避免引号、冒号、反斜杠、$、%、反引号和相对路径段。",
			),
		};
	const roots = paths.map((path) => `${path}/`.replaceAll(/\/+/g, "/"));
	if (
		roots.some((root, i) =>
			roots.some((other, j) => i !== j && root.startsWith(other)),
		)
	)
		return {
			error: t(
				"Use distinct installation and media folders. None can contain another.",
				"安装目录和媒体目录不能重复或互相包含。",
			),
		};

	const accessValue = value("access", "local");
	const access: "local" | "lan" | "proxy" =
		accessValue === "lan" || accessValue === "proxy" ? accessValue : "local";
	const storage: "managed" | "host" =
		value("storage") === "host" ? "host" : "managed";
	const qbit = data.has("qbit");
	const args = [
		`--engine ${podman ? "podman" : "docker"}`,
		`--deploy-dir ${shellPath(dir)}`,
	];
	let bind = "127.0.0.1";
	let origin = "";
	if (access === "lan") {
		bind = value("bind");
		if (!lanAddress(bind))
			return {
				error: t(
					"Enter the server’s private IPv4 address (10.x, 172.16–31.x or 192.168.x).",
					"请输入服务器的私有 IPv4 地址（10.x、172.16–31.x 或 192.168.x）。",
				),
			};
		args.push(`--bind ${bind}`, "--allow-device-http");
	} else if (access === "proxy") {
		origin = value("origin").replace(/\/$/, "");
		if (!origin.startsWith("https://") || !httpsOrigin(origin))
			return {
				error: t(
					"Enter an HTTPS address without a path, credentials, query or fragment.",
					"请输入 HTTPS 地址，不含路径、登录信息、查询参数或片段。",
				),
			};
		args.push(`--public-origin '${origin}'`);
	}
	const mappings =
		storage === "host"
			? media.map((path, index) => {
					args.push(
						`${index ? "--extra-media" : "--media"} ${shellPath(path)}`,
					);
					if (index) return `${path} → /data/extra/${index}`;
					return qbit
						? `${path} → /data/media (Mihako + qBittorrent)`
						: `${path} → /data/media`;
				})
			: [];
	if (!web) args.push("--no-web");
	for (const service of ["qbit", "jackett"])
		if (data.has(service)) args.push(`--${service}`);
	const used = new Set<number>();
	let peerPort = ports["peer-port"];
	const min = podman ? 1024 : 1;
	for (const [key, standard] of Object.entries(ports)) {
		if (
			key !== "port" &&
			!data.has(key === "jackett-port" ? "jackett" : "qbit")
		)
			continue;
		const raw = value(key, String(standard));
		const port = Number(raw);
		if (!/^\d{1,5}$/.test(raw) || port < min || port > 65535)
			return {
				error: t(
					`Choose ports from ${min} to 65535 in Advanced settings.`,
					`请在高级设置中填写 ${min} 到 65535 之间的端口。`,
				),
			};
		if (used.has(port))
			return {
				error: t(
					`Port ${port} is used twice. Change it in Advanced settings.`,
					`端口 ${port} 重复，请在高级设置中修改。`,
				),
			};
		used.add(port);
		if (key === "peer-port") peerPort = port;
		if (port !== standard) args.push(`--${key} ${port}`);
	}
	const listener = `${bind}:${Number(value("port", "3000"))}`;
	const command = [
		'installer="$(mktemp)" &&',
		'curl -fsSL https://raw.githubusercontent.com/qw0er/Mihako/main/scripts/install.pyz -o "$installer" &&',
		`python3 "$installer" install ${args.join(" \\\n  ")} &&`,
		'rm -f "$installer"',
	].join("\n");
	const logs = podman
		? "journalctl --user -u mihako-backend.service --no-pager -g 'Initial password:' -n 1"
		: `cd ${shellPath(dir)} && docker compose logs --no-color backend | grep -F 'Initial password:'`;
	return {
		command,
		logs,
		peerPort,
		mappings,
		listener,
		address: origin || `http://${listener}`,
		web,
		storage,
	};
}
