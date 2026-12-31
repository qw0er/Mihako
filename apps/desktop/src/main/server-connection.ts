import { createHash, randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { dialog, net } from "electron";
import { isRemoteHttp } from "../shared/server-origin.js";
import { needsHttpConfirmation, parseServerOrigin } from "./server/address.js";

const settingsFile = "server-origin";

function approvalFile(profile: string, origin: string) {
	return join(
		profile,
		`http-approved-${createHash("sha256").update(origin).digest("hex")}`,
	);
}

async function approved(profile: string, origin: string) {
	try {
		return (await readFile(approvalFile(profile, origin), "utf8")) === origin;
	} catch (error) {
		if (!(error instanceof Error && "code" in error && error.code === "ENOENT"))
			console.warn("desktop.http_approval_read_failed");
		return false;
	}
}

export async function confirmHttp(
	profile: string,
	origin: string,
	locale: string,
) {
	if (await approved(profile, origin)) return true;
	const zh = locale.toLowerCase().startsWith("zh");
	const result = await dialog.showMessageBox({
		type: "warning",
		title: "Mihako",
		defaultId: 0,
		cancelId: 0,
		message: zh
			? "允许通过未加密的 HTTP 连接？"
			: "Allow an unencrypted HTTP connection?",
		detail:
			origin +
			"\n\n" +
			(zh
				? "无法确认此地址是否位于可信网络。登录密码和设备令牌可能被截获。建议使用 HTTPS。登录成功后将记住此地址。"
				: "This address may be outside your trusted network. Your password and device token could be intercepted. Use HTTPS when possible. A successful sign-in remembers this address."),
		buttons: zh ? ["取消", "允许 HTTP 连接"] : ["Cancel", "Allow HTTP"],
	});
	console.info("desktop.http_confirmation", {
		accepted: result.response === 1,
	});
	return result.response === 1;
}

export async function readServerOrigin(
	profile: string,
): Promise<string | null> {
	try {
		const saved = await readFile(join(profile, settingsFile), "utf8");
		const origin = parseServerOrigin(saved);
		if (
			origin &&
			(!needsHttpConfirmation(origin) || (await approved(profile, origin)))
		)
			return origin;
		console.warn("desktop.saved_server_invalid");
	} catch (error) {
		if (!(error instanceof Error && "code" in error && error.code === "ENOENT"))
			console.warn("desktop.saved_server_read_failed");
	}
	return null;
}

export async function writeServerOrigin(
	profile: string,
	origin: string | null,
) {
	const path = join(profile, settingsFile);
	if (origin === null) {
		await rm(path, { force: true });
		return;
	}
	if (needsHttpConfirmation(origin))
		await writeFile(approvalFile(profile, origin), origin, { mode: 0o600 });
	const temporary = `${path}.${randomUUID()}.tmp`;
	try {
		await writeFile(temporary, `${origin}\n`, { mode: 0o600, flag: "wx" });
		await rename(temporary, path);
	} finally {
		await rm(temporary, { force: true }).catch(() => {
			console.warn("desktop.server_settings_cleanup_failed");
		});
	}
}

export async function checkServerConnection(
	origin: string,
): Promise<
	"ok" | "httpDisabled" | "invalidResponse" | "slowResponse" | "unreachable"
> {
	const deadline = AbortSignal.timeout(5_000);
	try {
		const response = await net.fetch(`${origin}/api/health`, {
			credentials: "omit",
			redirect: "error",
			cache: "no-store",
			signal: deadline,
		});
		if (response.ok) {
			const body: unknown = await response.json().catch((error: unknown) => {
				if (error instanceof SyntaxError) return null;
				throw error;
			});
			if (
				body &&
				typeof body === "object" &&
				"status" in body &&
				body.status === "ok"
			) {
				if (
					isRemoteHttp(origin) &&
					response.headers.get("X-Mihako-Device-HTTP") !== "enabled"
				) {
					console.warn("desktop.server_http_disabled");
					return "httpDisabled";
				}
				return "ok";
			}
		} else {
			await response.body?.cancel();
		}
		console.warn("desktop.server_check_invalid_response", {
			origin,
			status: response.status,
		});
		return "invalidResponse";
	} catch {
		if (deadline.aborted) {
			console.info("desktop.server_check_slow_response", { origin });
			return "slowResponse";
		}
		console.warn("desktop.server_check_unreachable", { origin });
		return "unreachable";
	}
}
