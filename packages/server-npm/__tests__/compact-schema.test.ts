/**
 * Regression tests for #1022/#1025 and #12/#16/#17/#18: compact AND full
 * outputs must validate against registered Zod outputSchemas the way the
 * MCP SDK does (JSON Schema with additionalProperties: false + AJV). Zod
 * .parse() strips unknown keys silently, so it cannot catch compact-only
 * fields missing from schemas.
 */
import { describe, it, expect } from "vitest";
import { validateToolOutput } from "@paretools/shared/testing";
import {
  compactListMap,
  compactInfoMap,
  compactSearchMap,
  compactAuditMap,
  compactOutdatedMap,
  compactRunMap,
  compactTestMap,
  compactNvmExecMap,
  compactNvmLsRemoteMap,
} from "../src/lib/formatters.js";
import {
  NpmListSchema,
  NpmInfoSchema,
  NpmSearchSchema,
  NpmAuditOutputSchema,
  NpmOutdatedSchema,
  NpmRunSchema,
  NpmTestSchema,
  NvmResultSchema,
  NvmLsRemoteSchema,
  NvmExecSchema,
} from "../src/schemas/index.js";
import type {
  NpmList,
  NpmInfo,
  NpmSearch,
  NpmAudit,
  NpmOutdated,
  NpmRun,
  NpmTest,
  NvmResult,
  NvmLsRemote,
  NvmExec,
} from "../src/schemas/index.js";

function expectValid(schema: unknown, payload: unknown) {
  const result = validateToolOutput(schema, payload);
  expect(result.errorMessage ?? "valid").toBe("valid");
  expect(result.valid).toBe(true);
}

const longLines = Array.from({ length: 80 }, (_, i) => `line ${i + 1}: build output`).join("\n");
const longByteLine = "x".repeat(9000) + "\nTests:  2 failed, 10 passed, 12 total";

describe("compact and full outputs validate against registered outputSchemas (SDK-style AJV)", () => {
  it("list (compact truncated + full)", () => {
    const data: NpmList = {
      packageManager: "npm",
      name: "my-app",
      version: "1.0.0",
      dependencies: Object.fromEntries(
        Array.from({ length: 25 }, (_, i) => [
          `pkg${i}`,
          {
            version: "1.0.0",
            type: "dependency" as const,
            dependencies: { [`nested${i}`]: { version: "0.1.0" } },
          },
        ]),
      ),
      problems: ["missing: left-pad@1.0.0"],
    };
    const compact = compactListMap(data);
    expect(compact.omittedDependencyCount).toBe(5);
    expect(compact.dependencyCount).toBe(50);
    expectValid(NpmListSchema, compact);
    expectValid(NpmListSchema, data);
  });

  it("info (compact + full + single-field)", () => {
    const data: NpmInfo = {
      packageManager: "npm",
      name: "react",
      version: "19.0.0",
      description: "React library",
      license: "MIT",
      homepage: "https://react.dev",
      isDeprecated: true,
      dependencies: { "loose-envify": "^1.1.0" },
      versions: ["18.0.0", "19.0.0"],
    };
    expectValid(NpmInfoSchema, compactInfoMap(data));
    expectValid(NpmInfoSchema, data);

    const fieldData: NpmInfo = {
      packageManager: "npm",
      name: "express",
      field: "engines",
      value: { node: ">= 0.10.0" },
    };
    expectValid(NpmInfoSchema, compactInfoMap(fieldData));
    expectValid(NpmInfoSchema, fieldData);
  });

  it("search (compact + full)", () => {
    const data: NpmSearch = {
      packageManager: "npm",
      packages: [
        {
          name: "react",
          version: "19.0.0",
          description: "React library",
          author: "meta",
          date: "2026-01-01",
          keywords: ["ui"],
          score: 0.9,
          links: { npm: "https://npmjs.com/react" },
          scope: "unscoped",
        },
      ],
    };
    expectValid(NpmSearchSchema, compactSearchMap(data));
    expectValid(NpmSearchSchema, data);
  });

  it("run (compact normal + line-truncated + byte-truncated + full)", () => {
    const normal: NpmRun = {
      packageManager: "npm",
      exitCode: 0,
      stdout: "Build OK",
      stderr: "",
      success: true,
      timedOut: false,
    };
    expectValid(NpmRunSchema, compactRunMap(normal));
    expectValid(NpmRunSchema, normal);

    const truncated: NpmRun = {
      packageManager: "npm",
      exitCode: 1,
      stdout: longLines,
      stderr: longLines,
      success: false,
      timedOut: false,
    };
    const compactTrunc = compactRunMap(truncated);
    expect(compactTrunc.stdoutTruncated).toBe(true);
    expect(compactTrunc.stderrTruncated).toBe(true);
    expect(compactTrunc.stdoutTotalLines).toBe(80);
    expectValid(NpmRunSchema, compactTrunc);

    const byteTrunc = compactRunMap({ ...normal, stdout: longByteLine });
    expect(byteTrunc.stdoutTruncated).toBe(true);
    expectValid(NpmRunSchema, byteTrunc);
  });

  it("test (compact with pre-truncation testResults + truncated + full)", () => {
    const data: NpmTest = {
      packageManager: "npm",
      exitCode: 1,
      stdout: longByteLine,
      stderr: "FAIL src/app.test.ts",
      success: false,
      timedOut: false,
      testResults: { passed: 10, failed: 2, skipped: 0, total: 12 },
    };
    const compact = compactTestMap(data);
    expect(compact.stdoutTruncated).toBe(true);
    expect(compact.testResults).toEqual({ passed: 10, failed: 2, skipped: 0, total: 12 });
    expectValid(NpmTestSchema, compact);
    expectValid(NpmTestSchema, data);
  });

  it("audit (compact normal + capped >20 + full + PareError shape)", () => {
    const vulnerabilities = Array.from({ length: 25 }, (_, i) => ({
      name: `pkg-${i}`,
      severity: (i < 2 ? "critical" : i < 5 ? "high" : "low") as "critical" | "high" | "low",
      title: `Advisory ${i}`,
      url: `https://example.com/${i}`,
      range: "<2.0.0",
      fixAvailable: i % 2 === 0,
      ...(i === 0 ? { cve: "CVE-2026-0001", cwe: ["CWE-94"] } : {}),
    }));
    const data: NpmAudit = { packageManager: "npm", vulnerabilities };
    const compact = compactAuditMap(data);
    expect(compact.vulnerabilitiesTruncated).toBe(true);
    expect(compact.omittedVulnerabilityCount).toBe(5);
    expect(compact.summary).toEqual({
      total: 25,
      critical: 2,
      high: 3,
      moderate: 0,
      low: 20,
      info: 0,
    });
    expectValid(NpmAuditOutputSchema, compact);
    expectValid(NpmAuditOutputSchema, data);

    // Clean audit
    const clean: NpmAudit = { packageManager: "npm", vulnerabilities: [] };
    expectValid(NpmAuditOutputSchema, compactAuditMap(clean));

    // PareError shape (#1024)
    expectValid(NpmAuditOutputSchema, {
      isError: true,
      category: "configuration-error",
      message: "npm audit failed: ENOLOCK",
      exitCode: 1,
    });
  });

  it("outdated (compact string[] + count + full object[])", () => {
    const data: NpmOutdated = {
      packageManager: "npm",
      packages: [
        {
          name: "lodash",
          current: "4.17.20",
          wanted: "4.17.21",
          latest: "4.17.21",
          location: "node_modules/lodash",
          type: "dependencies",
          homepage: "https://lodash.com",
        },
      ],
    };
    const compact = compactOutdatedMap(data);
    expect(compact.count).toBe(1);
    expect(compact.packages).toEqual(["lodash: 4.17.20 → 4.17.21 (4.17.21)"]);
    expectValid(NpmOutdatedSchema, compact);
    expectValid(NpmOutdatedSchema, data);
  });

  it("nvm (ALL 5 actions validate against NvmResultSchema via AJV)", () => {
    // 1. list
    const listResult: NvmResult = {
      current: "v20.11.1",
      versions: [{ version: "v20.11.1", lts: "iron" }, { version: "v18.19.0" }],
      default: "v20.11.1",
      which: "/home/user/.nvm/versions/node/v20.11.1/bin/node",
    };
    expectValid(NvmResultSchema, listResult);

    // 2. current
    const currentResult: NvmResult = {
      current: "v20.11.1",
      versions: [],
      which: "/home/user/.nvm/versions/node/v20.11.1/bin/node",
      required: "20",
    };
    expectValid(NvmResultSchema, currentResult);

    // 3. version
    const versionResult: NvmResult = {
      current: "none",
      versions: [],
      requestedVersion: "20",
      resolvedVersion: "v20.11.1",
    };
    expectValid(NvmResultSchema, versionResult);

    // 4. ls-remote (compact + full)
    const lsRemoteFull: NvmLsRemote = {
      versions: [{ version: "v20.11.1", lts: "iron" }, { version: "v22.0.0" }],
    };
    const lsRemoteCompact = compactNvmLsRemoteMap(lsRemoteFull);
    expectValid(NvmLsRemoteSchema, lsRemoteFull);
    expectValid(NvmLsRemoteSchema, lsRemoteCompact);
    expectValid(NvmResultSchema, lsRemoteFull);
    expectValid(NvmResultSchema, lsRemoteCompact);

    // 5. exec (compact normal + compact truncated + full)
    const execFull: NvmExec = {
      version: "v20.11.1",
      exitCode: 0,
      stdout: longLines,
      stderr: "",
      success: true,
    };
    const execCompact = compactNvmExecMap(execFull);
    expect(execCompact.stdoutTruncated).toBe(true);
    expect(execCompact.stderr).toBeUndefined();
    expectValid(NvmExecSchema, execFull);
    expectValid(NvmExecSchema, execCompact);
    expectValid(NvmResultSchema, execFull);
    expectValid(NvmResultSchema, execCompact);
  });
});
