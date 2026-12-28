/** 接入契约真源。XXAI 与运维台共用。这里不保存、返回或记录密钥。 */
export const CONNECTION_IDS = [
  "codex",
  "claude",
  "kimi",
  "deepseek",
  "minimax",
  "workbuddy",
  "codebuddy",
  "copilot",
  "cursor",
  "opencode",
  "qwen",
  "dreamina",
  "minimax-speech",
  "hailuo",
];

export const AGENT_CONNECTION_IDS = [
  "codex",
  "claude",
  "kimi",
  "deepseek",
  "minimax",
  "workbuddy",
  "codebuddy",
  "copilot",
  "cursor",
  "opencode",
  "qwen",
];

export const CONNECTION_DEFINITIONS = [
  { id: "codex", name: "Codex", kind: "agent", baseUrl: "https://api.openai.com/v1", hosts: ["api.openai.com"], protocol: "responses", cliNames: ["codex"], heavySupported: true, repairSupported: true, loginArgs: ["login"], logoutArgs: ["logout"], authStatusArgs: ["login", "status"], installCommand: "curl -fsSL https://chatgpt.com/codex/install.sh | sh", page: "https://developers.openai.com/codex/cli/" },
  { id: "claude", name: "Claude Code", kind: "agent", baseUrl: "https://api.anthropic.com", hosts: ["api.anthropic.com"], protocol: "anthropic", cliNames: ["claude"], heavySupported: true, repairSupported: false, loginArgs: ["auth", "login"], logoutArgs: ["auth", "logout"], authStatusArgs: ["auth", "status", "--json"], page: "https://code.claude.com/docs/en/overview" },
  { id: "kimi", name: "Kimi", kind: "agent", baseUrl: "https://api.moonshot.cn/v1", hosts: ["api.moonshot.cn", "api.moonshot.ai"], protocol: "chat", cliNames: ["kimi"], heavySupported: true, repairSupported: false, acpArgs: ["acp"], loginArgs: ["login"], installCommand: "curl -fsSL https://code.kimi.com/kimi-code/install.sh | bash", acpVerification: "local", page: "https://www.kimi.com/code/docs/en/kimi-code-cli/" },
  { id: "deepseek", name: "DeepSeek", kind: "agent", baseUrl: "https://api.deepseek.com", hosts: ["api.deepseek.com"], protocol: "chat", cliNames: ["dsh"], heavySupported: true, repairSupported: false, acpArgs: ["--profile", "acp"], installCommand: "npm install -g @deepseek-ai/dsh", page: "https://github.com/deepseek-ai/deepseek-harness" },
  { id: "minimax", name: "MiniMax Code", kind: "agent", baseUrl: "https://api.minimax.io/v1", hosts: ["api.minimax.io", "api.minimax.cn", "api.minimaxi.com"], protocol: "chat", cliNames: ["mcode", "mmx-code"], heavySupported: true, repairSupported: false, acpArgs: ["acp"], loginArgs: ["login"], logoutArgs: ["logout"], installCommand: "curl -fsSL https://filecdn.minimax.chat/public/install.sh | bash", page: "https://platform.minimax.io/docs/api-reference/text-openai-api" },
  { id: "workbuddy", name: "MiniMax WorkBuddy", kind: "agent", baseUrl: "https://api.minimax.io/v1", hosts: ["api.minimax.io", "api.minimax.cn", "api.minimaxi.com"], protocol: "chat", cliNames: ["workbuddy", "mmx-workbuddy"], heavySupported: true, repairSupported: false, loginArgs: ["login"], cliReason: "官方命令行改仓库能力待实机验收", page: "https://platform.minimax.io/" },
  { id: "codebuddy", name: "CodeBuddy", kind: "agent", baseUrl: "", hosts: [], protocol: "pending", cliNames: ["codebuddy", "cbc"], heavySupported: true, repairSupported: false, acpArgs: ["--acp"], loginHint: "终端打开后输入 /login", installCommand: "curl -fsSL https://www.codebuddy.cn/cli/install.sh | bash", apiReason: "官方通用 API 接入格式待适配", page: "https://www.codebuddy.cn/docs/cli/installation" },
  { id: "copilot", name: "GitHub Copilot", kind: "agent", baseUrl: "", hosts: [], protocol: "pending", cliNames: ["copilot"], heavySupported: true, repairSupported: false, acpArgs: ["--acp", "--stdio"], loginArgs: ["login"], installCommand: "npm install -g @github/copilot", apiReason: "使用本机 Copilot 登录，通用 API 待适配", page: "https://docs.github.com/en/copilot/reference/copilot-cli-reference/acp-server" },
  { id: "cursor", name: "Cursor", kind: "agent", baseUrl: "", hosts: [], protocol: "pending", cliNames: ["agent", "cursor-agent"], heavySupported: true, repairSupported: true, acpArgs: ["acp"], loginArgs: ["login"], logoutArgs: ["logout"], authStatusArgs: ["status"], installCommand: "curl https://cursor.com/install -fsS | bash", apiReason: "使用本机 Cursor 登录，通用 API 待适配", page: "https://cursor.com/docs/cli/acp" },
  { id: "opencode", name: "OpenCode", kind: "agent", baseUrl: "", hosts: [], protocol: "pending", cliNames: ["opencode"], heavySupported: true, repairSupported: false, acpArgs: ["acp"], loginArgs: ["auth", "login"], logoutArgs: ["auth", "logout"], authStatusArgs: ["auth", "list"], installCommand: "curl -fsSL https://opencode.ai/install | bash", apiReason: "在 OpenCode 自己的终端配置服务商", page: "https://opencode.ai/docs/acp/" },
  { id: "qwen", name: "Qwen Code", kind: "agent", baseUrl: "", hosts: [], protocol: "pending", cliNames: ["qwen"], heavySupported: true, repairSupported: false, acpArgs: ["--acp"], loginHint: "终端打开后输入 /auth", installCommand: "npm install -g @qwen-code/qwen-code@latest", apiReason: "在 Qwen Code 自己的终端配置服务商", page: "https://qwenlm.github.io/qwen-code-docs/en/users/configuration/settings/" },
  { id: "dreamina", name: "即梦 · Seedance 视频 / Seedream 图片", kind: "service", baseUrl: "https://ark.cn-beijing.volces.com/api/v3", hosts: ["ark.cn-beijing.volces.com"], protocol: "ark", cliNames: ["dreamina"], heavySupported: false, repairSupported: false, page: "https://www.volcengine.com/docs/82379" },
  { id: "minimax-speech", name: "MiniMax 语音", kind: "service", baseUrl: "https://api.minimax.io/v1", hosts: ["api.minimax.io", "api.minimax.cn", "api.minimaxi.com"], protocol: "voices", cliNames: [], heavySupported: false, repairSupported: false, cliReason: "官方没有提供命令行，只能用 API 密钥", page: "https://platform.minimax.io/docs/api-reference/voice-management-get" },
  { id: "hailuo", name: "MiniMax 视频 · 海螺", kind: "service", baseUrl: "https://api.minimax.io/v2", hosts: ["api.minimax.io", "api.minimax.cn", "api.minimaxi.com"], protocol: "hailuo", cliNames: [], heavySupported: false, repairSupported: false, cliReason: "官方没有提供命令行，只能用 API 密钥", page: "https://platform.minimax.io/docs/api-reference/video-generation-intro" },
];

export function connectionDefinition(id) {
  const definition = CONNECTION_DEFINITIONS.find((item) => item.id === id);
  if (!definition) throw new Error("未知接入项");
  return definition;
}

export function defaultConnection(id) {
  return {
    mode: "cli",
    enabled: id !== "claude",
    baseUrl: connectionDefinition(id).baseUrl,
    model: "default",
    cliPath: "",
    hasKey: false,
    models: [],
  };
}
