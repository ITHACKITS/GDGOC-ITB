import { createServer } from "node:http";
import { handleBackendRequest } from "./app";

const PORT = Number(process.env.PORT ?? 4000);

export function startBackendServer(port = PORT) {
  const server = createServer((req, res) => {
    void handleBackendRequest(req, res);
  });

  server.listen(port, () => {
    process.stdout.write(`@overseas/backend listening on http://localhost:${port}\n`);
  });

  return server;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  startBackendServer();
}
