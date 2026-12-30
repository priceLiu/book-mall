"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.startHandoffBridge = startHandoffBridge;
exports.handoffFromProtocolUrl = handoffFromProtocolUrl;
const fs = __importStar(require("node:fs"));
const http = __importStar(require("node:http"));
const path = __importStar(require("node:path"));
const publisher_client_1 = require("@private/publisher-client");
function startHandoffBridge(userData, onHandoff) {
    const server = http.createServer((req, res) => {
        if (req.method === "POST" && req.url === "/handoff") {
            const chunks = [];
            req.on("data", (c) => chunks.push(Buffer.from(c)));
            req.on("end", () => {
                try {
                    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
                    if (!parsed || parsed.v !== 1 || typeof parsed.content !== "string") {
                        res.writeHead(400);
                        res.end("invalid");
                        return;
                    }
                    onHandoff(parsed);
                    res.writeHead(200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ ok: true }));
                }
                catch {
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
        fs.writeFileSync(path.join(userData, "handoff-bridge.json"), JSON.stringify({ port, pid: process.pid }), "utf8");
    });
    return server;
}
function handoffFromProtocolUrl(raw) {
    try {
        const url = new URL(raw);
        if (url.protocol !== "publisher-desktop:")
            return null;
        const encoded = url.searchParams.get("handoff");
        if (!encoded)
            return { v: 1, content: "", assets: [] };
        return (0, publisher_client_1.decodePublishHandoff)(encoded);
    }
    catch {
        return null;
    }
}
