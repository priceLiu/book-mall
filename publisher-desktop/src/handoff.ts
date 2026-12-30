import * as fs from "node:fs";
import * as http from "node:http";
import * as path from "node:path";
import { decodePublishHandoff, type PublishHandoff } from "@private/publisher-client";

export type HandoffListener = (handoff: PublishHandoff) => void;

export function startHandoffBridge(userData: string, onHandoff: HandoffListener): http.Server {
  const server = http.createServer((req, res) => {
    if (req.method === "POST" && req.url === "/handoff") {
      const chunks: Buffer[] = [];
      req.on("data", (c) => chunks.push(Buffer.from(c)));
      req.on("end", () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as PublishHandoff;
          if (!parsed || parsed.v !== 1 || typeof parsed.content !== "string") {
            res.writeHead(400);
            res.end("invalid");
            return;
          }
          onHandoff(parsed);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(400);
          res.end("invalid");
        }
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.listen(0, "127.0.0.1", () => {
    const addr = server.address();
    const port = typeof addr === "object" && addr ? addr.port : 0;
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(
      path.join(userData, "handoff-bridge.json"),
      JSON.stringify({ port, pid: process.pid }),
      "utf8",
    );
  });
  return server;
}

export function handoffFromProtocolUrl(raw: string): PublishHandoff | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "publisher-desktop:") return null;
    const encoded = url.searchParams.get("handoff");
    if (!encoded) return { v: 1, content: "", assets: [] };
    return decodePublishHandoff(encoded);
  } catch {
    return null;
  }
}