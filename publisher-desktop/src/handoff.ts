import * as fs from "node:fs";
import * as http from "node:http";
import * as path from "node:path";
import { decodePublishHandoff, type PublishHandoff } from "@private/publisher-client";

export type HandoffListener = (handoff: PublishHandoff) => void;
export type FocusListener = () => void;
export type DesktopAuthPayload = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  deviceId: string;
  userId: string;
};
export type AuthListener = (auth: DesktopAuthPayload) => void;
export type SessionProbe = () => boolean;
export type WorkbenchOpenListener = () => void;

export function startHandoffBridge(
  userData: string,
  onHandoff: HandoffListener,
  onFocus?: FocusListener,
  onAuth?: AuthListener,
  isLoggedIn?: SessionProbe,
  onFromWorkbench?: WorkbenchOpenListener,
): http.Server {
  const server = http.createServer((req, res) => {
    if ((req.method === "GET" || req.method === "POST") && (req.url === "/health" || req.url === "/focus")) {
      if (req.url === "/focus") onFocus?.();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "POST" && req.url === "/from-workbench") {
      onFromWorkbench?.();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "GET" && req.url === "/session") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, loggedIn: Boolean(isLoggedIn?.()) }));
      return;
    }
    if (req.method === "POST" && req.url === "/auth") {
      const chunks: Buffer[] = [];
      req.on("data", (c) => chunks.push(Buffer.from(c)));
      req.on("end", () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Partial<DesktopAuthPayload>;
          if (
            !parsed ||
            typeof parsed.accessToken !== "string" ||
            typeof parsed.refreshToken !== "string" ||
            typeof parsed.deviceId !== "string" ||
            typeof parsed.userId !== "string" ||
            typeof parsed.expiresAt !== "number"
          ) {
            res.writeHead(400);
            res.end("invalid");
            return;
          }
          onAuth?.({
            accessToken: parsed.accessToken,
            refreshToken: parsed.refreshToken,
            expiresAt: parsed.expiresAt,
            deviceId: parsed.deviceId,
            userId: parsed.userId,
          });
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        } catch {
          res.writeHead(400);
          res.end("invalid");
        }
      });
      return;
    }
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