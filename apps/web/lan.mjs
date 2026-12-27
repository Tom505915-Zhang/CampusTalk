import { networkInterfaces } from "node:os";
import { preview } from "vite";

const host = process.argv[2];
if (
  !Object.values(networkInterfaces())
    .flat()
    .some(
      (entry) =>
        entry.family === "IPv4" && !entry.internal && entry.address === host,
    )
)
  throw new Error("请传入本机局域网 IPv4 地址");

const port = 5173;
const origin = "http://" + host + ":" + port;
const server = await preview({
  configFile: false,
  preview: {
    host,
    port,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        configure(proxy) {
          proxy.on("proxyReq", (outgoing, incoming) => {
            if (
              incoming.headers.origin === origin &&
              incoming.headers.host === origin.slice(7)
            ) {
              outgoing.setHeader("Origin", "http://localhost:5173");
            }
          });
        },
      },
    },
  },
});
server.printUrls();
