import { expirePending } from "./approval.js";
import { app } from "./app.js";
import { configure, endpoint } from "./provider.js";
import { recover } from "./runtime.js";
import { db } from "./core.js";
import { z } from "zod";
const server = app();
for (const base of [process.env.MSH_BASE_URL, process.env.MC_BASE_URL])
	if (base) endpoint(base);
await configure();
await recover();
await expirePending();
setInterval(
	() =>
		void expirePending().catch(() =>
			console.error("Approval expiry check failed"),
		),
	30000,
).unref();
const port = z.coerce
	.number()
	.int()
	.min(1)
	.max(65535)
	.parse(process.env.PORT || 3001);
const http = server.listen(port, () =>
	console.log("CampusTalk listening", port),
);
for (const signal of ["SIGTERM", "SIGINT"])
	process.once(signal, () => http.close(() => void db.$disconnect()));
