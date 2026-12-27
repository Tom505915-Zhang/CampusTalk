import { Chat, providers, endpoint } from "../src/provider.js";
import { seal } from "../src/core.js";
import assert from "node:assert/strict";
const provider = process.argv[2];
assert(providers.includes(provider));
const p = provider.toUpperCase();
const key = process.env[`${p}_API_KEY`],
	model = process.env[`${p}_MODEL`],
	base = process.env[`${p}_BASE_URL`];
assert(key && model && base, "Provide explicit API key, model and base URL");
const chat = new Chat({
	provider,
	model,
	baseURL: endpoint(base),
	encryptedApiKey: seal(key, provider),
	timeout: 30000,
	maxOutputTokens: 256,
	capabilities: {
		streaming: true,
		vision: false,
		structuredOutput: false,
		toolCalling: true,
	},
});
const result = await chat.run(
	[
		{
			role: "user",
			content: "Call ping with value hello. Do not reply in prose.",
		},
	],
	[
		{
			type: "function",
			function: {
				name: "ping",
				description: "Test only",
				parameters: {
					type: "object",
					properties: { value: { type: "string" } },
					required: ["value"],
				},
			},
		},
	],
	AbortSignal.timeout(35000),
	async () => {},
);
assert(result.calls[0]?.function.name === "ping");
assert(JSON.parse(result.calls[0].function.arguments).value === "hello");
console.log(provider, "tool stream OK", result.usage);
