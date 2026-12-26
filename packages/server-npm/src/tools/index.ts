import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  shouldRegisterTool,
  isCoreToolForServer,
  registerDiscoverTool,
  type LazyToolManager,
} from "@paretools/shared";
import { registerInstallTool } from "./install.js";
import { registerAuditTool } from "./audit.js";
import { registerOutdatedTool } from "./outdated.js";
import { registerListTool } from "./list.js";
import { registerRunTool } from "./run.js";
import { registerTestTool } from "./test.js";
import { registerInitTool } from "./init.js";
import { registerInfoTool } from "./info.js";
import { registerSearchTool } from "./search.js";
import { registerNvmTool } from "./nvm.js";

const TOOL_DEFS: Array<{
  name: string;
  description: string;
  register: (server: McpServer) => void;
}> = [
  {
    name: "install",
    description:
      "Runs npm/pnpm/yarn install and returns available package statistics; supports silent pnpm installs without output-derived statistics.",
    register: registerInstallTool,
  },
  {
    name: "audit",
    description:
      "Runs npm/pnpm/yarn audit and returns structured vulnerability data. Compact default returns full severity summary and top 20 prioritized vulnerabilities (critical→info) with vulnerabilitiesTruncated (compact: false for full details).",
    register: registerAuditTool,
  },
  {
    name: "outdated",
    description:
      'Checks for outdated packages. Compact default returns "pkg: current → wanted (latest)" strings and count (compact: false for full objects).',
    register: registerOutdatedTool,
  },
  {
    name: "list",
    description:
      "Lists installed packages. Compact default returns dependencyCount, problems, and up to 20 flattened top-level dependencies (compact: false for full tree).",
    register: registerListTool,
  },
  {
    name: "run",
    description:
      "Runs a package.json script and returns exit code and output. Compact default truncates long stdout/stderr (40 head / 10 tail lines, 8 KiB cap; compact: false for full streams).",
    register: registerRunTool,
  },
  {
    name: "test",
    description:
      "Runs npm/pnpm/yarn test and returns exit code, parsed testResults, and output. Compact default truncates long stdout/stderr after parsing testResults (40 head / 10 tail lines, 8 KiB cap; compact: false for full streams).",
    register: registerTestTool,
  },
  {
    name: "init",
    description: "Initializes a new package.json in the target directory.",
    register: registerInitTool,
  },
  {
    name: "info",
    description:
      "Shows package metadata from the npm registry. Compact default returns summary counts instead of full dependency/version lists (compact: false for full metadata).",
    register: registerInfoTool,
  },
  {
    name: "search",
    description:
      "Searches the npm registry. Compact default returns name, version, and description per package (compact: false for full metadata).",
    register: registerSearchTool,
  },
  {
    name: "nvm",
    description:
      "Manages Node.js versions via nvm. Compact default truncates exec streams and returns compact version strings for ls-remote (compact: false for full output).",
    register: registerNvmTool,
  },
];

/** Registers all npm tools on the given MCP server, filtered by policy. */
export function registerAllTools(server: McpServer, lazyManager?: LazyToolManager) {
  const s = (name: string) => shouldRegisterTool("npm", name);
  const isCore = (name: string) => isCoreToolForServer("npm", name);

  for (const def of TOOL_DEFS) {
    if (!s(def.name)) continue;

    if (lazyManager && !isCore(def.name)) {
      lazyManager.registerLazy(def);
    } else {
      def.register(server);
    }
  }

  if (lazyManager && lazyManager.hasDeferredTools()) {
    registerDiscoverTool(server, lazyManager, "npm");
  }
}
