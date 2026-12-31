import { BlockList, isIP } from "node:net";
import { isRemoteHttp } from "../../shared/server-origin.js";

const privateNetworks = new BlockList();
privateNetworks.addSubnet("10.0.0.0", 8);
privateNetworks.addSubnet("172.16.0.0", 12);
privateNetworks.addSubnet("192.168.0.0", 16);
privateNetworks.addSubnet("fc00::", 7, "ipv6");

// Classify literal addresses only. A DNS result can change between requests.
export function needsHttpConfirmation(origin: string) {
	if (!isRemoteHttp(origin)) return false;
	const host = new URL(origin).hostname.replace(/^\[|\]$/g, "");
	const family = isIP(host);
	if (family === 4) return !privateNetworks.check(host, "ipv4");
	if (family === 6) return !privateNetworks.check(host, "ipv6");
	return true;
}

export function parseServerOrigin(target: unknown): string | null {
	if (typeof target !== "string") return null;
	const address = target.trim();
	if (!/^https?:\/\/[^\s/@?#\\]+\/?$/i.test(address)) return null;
	const url = URL.parse(address);
	if (
		!url ||
		(url.protocol !== "http:" && url.protocol !== "https:") ||
		url.href !== `${url.origin}/`
	) {
		return null;
	}
	return url.origin;
}
