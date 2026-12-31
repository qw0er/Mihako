import { expect, test, vi } from "vitest";
import { ActiveServerConnection } from "../src/main/server/active-connection.js";

const local = { origin: "http://127.0.0.1:4321", deviceToken: "l".repeat(43) };
const remote = "https://example.test";

function fixture() {
	let token: string | null = null;
	const store = {
		authorization: () => (token ? `Bearer ${token}` : undefined),
		set: vi.fn(async (value: string | null) => {
			token = value;
		}),
	};
	const detach = vi.fn();
	const options = {
		confirmHttp: vi.fn(async () => false),
		openTokens: vi.fn(async () => store),
		attachCredentials: vi.fn(() => detach),
		checkConnection: vi.fn(async () => "ok" as const),
		signIn: vi.fn(async () => ({ token: "device" })),
		writeOrigin: vi.fn(async () => {}),
		startLocalBackend: vi.fn(async () => local),
		stopLocalBackend: vi.fn(async () => {}),
		onChanged: vi.fn(),
	};
	return { owner: new ActiveServerConnection(options), options, detach, store };
}

test("switches connections once and keeps existing consumers pointed at the active server", async () => {
	const { owner, options, detach } = fixture();
	const consumer = () => owner.currentAuth();
	await owner.initialize(local);
	const first = consumer();
	expect(first.authorization()).toBe(`Bearer ${local.deviceToken}`);
	await expect(owner.signIn(remote, "password")).resolves.toEqual({
		status: "ok",
		origin: remote,
	});
	expect(first.authorization()).toBeUndefined();
	expect(consumer().authorization()).toBe("Bearer device");
	expect(consumer().origin).toBe(remote);
	expect(options.stopLocalBackend).toHaveBeenCalledOnce();
	expect(detach).toHaveBeenCalledOnce();
	await owner.signIn(remote, "password");
	expect(options.attachCredentials).toHaveBeenCalledTimes(2);
	expect(options.onChanged.mock.calls).toEqual([
		["connection"],
		["connection"],
		["credentials"],
	]);
	await owner.useLocalBackend();
	expect(consumer().origin).toBe(local.origin);
	expect(detach).toHaveBeenCalledTimes(2);
	owner.dispose();
	owner.dispose();
	expect(detach).toHaveBeenCalledTimes(3);
});

test("serializes sign-in and return to local while a switch is pending", async () => {
	const { owner, options } = fixture();
	await owner.initialize(remote);
	const started = Promise.withResolvers<void>();
	const ready = Promise.withResolvers<typeof local>();
	options.startLocalBackend.mockImplementationOnce(() => {
		started.resolve();
		return ready.promise;
	});
	const switching = owner.useLocalBackend();
	await started.promise;
	await expect(owner.signIn(remote, "password")).resolves.toEqual({
		status: "busy",
	});
	await expect(owner.useLocalBackend()).resolves.toEqual({ status: "busy" });
	ready.resolve(local);
	await expect(switching).resolves.toEqual({
		status: "ok",
		origin: local.origin,
	});
	expect(options.startLocalBackend).toHaveBeenCalledOnce();
});

test("disposal during sign-in prevents persistence and listener replacement", async () => {
	const { owner, options, detach, store } = fixture();
	await owner.initialize(local);
	const started = Promise.withResolvers<void>();
	const response = Promise.withResolvers<{ token: string }>();
	options.signIn.mockImplementationOnce(() => {
		started.resolve();
		return response.promise;
	});
	const switching = owner.signIn(remote, "password");
	await started.promise;
	owner.dispose();
	response.resolve({ token: "device" });
	await expect(switching).resolves.toEqual({ status: "busy" });
	expect(options.writeOrigin).not.toHaveBeenCalled();
	expect(store.set).not.toHaveBeenCalled();
	expect(options.attachCredentials).toHaveBeenCalledOnce();
	expect(detach).toHaveBeenCalledOnce();
});

test.each([
	"http://192.168.1.1",
	"http://10.2.3.4",
	"http://172.31.0.1",
	"http://[fd00::1]",
	"http://localhost:3000",
])("allows %s without an extra confirmation", async (origin) => {
	const { owner, options } = fixture();
	await owner.initialize(local);
	expect((await owner.signIn(origin, "password")).status).toBe("ok");
	expect(options.confirmHttp).not.toHaveBeenCalled();
});

test.each([
	"http://nas.local",
	"http://100.64.0.2",
	"http://203.0.113.1",
	"http://172.32.0.1",
	"http://192.168.0.1.example.com",
])("requires confirmation before contacting %s", async (origin) => {
	const { owner, options } = fixture();
	await owner.initialize(local);
	expect((await owner.signIn(origin, "password")).status).toBe("httpDeclined");
	expect(options.checkConnection).not.toHaveBeenCalled();
	expect(options.signIn).not.toHaveBeenCalled();
	expect(options.openTokens).not.toHaveBeenCalled();
	options.confirmHttp.mockResolvedValueOnce(true);
	expect((await owner.signIn(origin, "password")).status).toBe("ok");
});
