const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isRemoteHttp(address: string): boolean {
	const url = URL.parse(address);
	return url?.protocol === "http:" && !loopbackHosts.has(url.hostname);
}
