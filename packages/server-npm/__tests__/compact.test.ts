import { describe, it, expect } from "vitest";
import {
  compactListMap,
  formatListCompact,
  COMPACT_LIST_MAX_DEPS,
  COMPACT_AUDIT_MAX_VULNS,
  compactAuditMap,
  formatAudit,
  compactOutdatedMap,
  formatOutdated,
  compactRunMap,
  formatRun,
  compactTestMap,
  formatTest,
  compactNvmExecMap,
  formatNvmExec,
  compactNvmLsRemoteMap,
  formatNvmLsRemote,
  compactInfoMap,
} from "../src/lib/formatters.js";
import {
  NpmListSchema,
  type NpmList,
  type NpmAudit,
  type NpmOutdated,
  type NpmInfo,
} from "../src/schemas/index.js";

describe("compactListMap", () => {
  it("keeps name, version, dependencyCount, and flattened top-level deps (#1022)", () => {
    const list: NpmList = {
      name: "my-app",
      version: "1.0.0",
      dependencies: {
        express: {
          version: "4.18.2",
        },
        lodash: {
          version: "4.17.21",
        },
      },
    };

    const compact = compactListMap(list);

    expect(compact.name).toBe("my-app");
    expect(compact.version).toBe("1.0.0");
    expect(compact.dependencyCount).toBe(2);
    expect(compact.dependencies).toEqual({
      express: { version: "4.18.2" },
      lodash: { version: "4.17.21" },
    });
    expect(compact.omittedDependencyCount).toBeUndefined();
  });

  it("handles empty dependencies", () => {
    const list: NpmList = {
      name: "empty-app",
      version: "0.0.1",
      dependencies: {},
    };

    const compact = compactListMap(list);

    expect(compact.dependencyCount).toBe(0);
    expect(compact).not.toHaveProperty("dependencies");
  });

  it("handles list without dependencies field (optional in schema)", () => {
    const list: NpmList = {
      name: "my-app",
      version: "1.0.0",
    };

    const compact = compactListMap(list);

    expect(compact.name).toBe("my-app");
    expect(compact.version).toBe("1.0.0");
    expect(compact.dependencyCount).toBe(0);
    expect(compact).not.toHaveProperty("dependencies");
  });

  it("counts nested dependencies but flattens them out of the compact tree", () => {
    const list: NpmList = {
      name: "my-app",
      version: "1.0.0",
      dependencies: {
        express: {
          version: "4.18.2",
          dependencies: {
            "body-parser": {
              version: "1.20.1",
              dependencies: {
                bytes: { version: "3.1.2" },
              },
            },
            "content-type": { version: "1.0.5" },
          },
        },
        lodash: { version: "4.17.21" },
      },
    };

    const compact = compactListMap(list);

    // total count includes nested deps
    expect(compact.dependencyCount).toBe(5);
    // only top-level deps are kept, without their nested trees
    expect(Object.keys(compact.dependencies ?? {})).toEqual(["express", "lodash"]);
    expect(compact.dependencies?.express).toEqual({ version: "4.18.2" });
  });

  it("caps top-level deps at COMPACT_LIST_MAX_DEPS and reports the omitted count", () => {
    const deps: NpmList["dependencies"] = {};
    for (let i = 0; i < COMPACT_LIST_MAX_DEPS + 5; i++) {
      deps[`pkg-${String(i).padStart(2, "0")}`] = { version: `1.0.${i}` };
    }
    const list: NpmList = { name: "big-app", version: "1.0.0", dependencies: deps };

    const compact = compactListMap(list);

    expect(compact.dependencyCount).toBe(COMPACT_LIST_MAX_DEPS + 5);
    expect(Object.keys(compact.dependencies ?? {})).toHaveLength(COMPACT_LIST_MAX_DEPS);
    expect(compact.omittedDependencyCount).toBe(5);
  });

  it("always keeps problems (#1022)", () => {
    const list: NpmList = {
      name: "my-app",
      version: "1.0.0",
      dependencies: { express: { version: "4.18.2" } },
      problems: ["missing: lodash@^4.0.0, required by my-app@1.0.0"],
    };

    const compact = compactListMap(list);

    expect(compact.problems).toEqual(["missing: lodash@^4.0.0, required by my-app@1.0.0"]);
  });

  it("preserves packageManager and dependency types", () => {
    const list: NpmList = {
      name: "my-app",
      version: "1.0.0",
      packageManager: "pnpm",
      dependencies: {
        vitest: { version: "3.0.0", type: "devDependency" },
      },
    };

    const compact = compactListMap(list);

    expect(compact.packageManager).toBe("pnpm");
    expect(compact.dependencies?.vitest).toEqual({ version: "3.0.0", type: "devDependency" });
  });

  it("produces output that validates against NpmListSchema", () => {
    const deps: NpmList["dependencies"] = {};
    for (let i = 0; i < COMPACT_LIST_MAX_DEPS + 3; i++) {
      deps[`pkg-${i}`] = { version: "1.0.0", type: "dependency" };
    }
    const list: NpmList = {
      name: "my-app",
      version: "1.0.0",
      packageManager: "npm",
      dependencies: deps,
      problems: ["extraneous: foo@1.0.0"],
    };

    const compact = compactListMap(list);

    const parsed = NpmListSchema.safeParse(compact);
    expect(parsed.success).toBe(true);
  });
});

describe("formatListCompact", () => {
  it("formats compact list output with dependency count and top-level deps", () => {
    const output = formatListCompact({
      name: "my-app",
      version: "1.0.0",
      dependencyCount: 2,
      dependencies: {
        express: { version: "4.18.2" },
        lodash: { version: "4.17.21" },
      },
    });

    expect(output).toContain("my-app@1.0.0 (2 dependencies)");
    expect(output).toContain("express@4.18.2");
    expect(output).toContain("lodash@4.17.21");
  });

  it("formats empty compact list", () => {
    const output = formatListCompact({
      name: "empty-app",
      version: "0.0.1",
      dependencyCount: 0,
    });

    expect(output).toBe("empty-app@0.0.1 (0 dependencies)");
  });

  it("shows problems and the omitted-dependency marker", () => {
    const output = formatListCompact({
      name: "my-app",
      version: "1.0.0",
      dependencyCount: 30,
      dependencies: { express: { version: "4.18.2" } },
      omittedDependencyCount: 9,
      problems: ["missing: lodash@^4.0.0"],
    });

    expect(output).toContain("Problems (1):");
    expect(output).toContain("missing: lodash@^4.0.0");
    expect(output).toContain("... and 9 more top-level dependencies");
  });
});

describe("compactAuditMap & formatAudit (#17)", () => {
  it("computes full severity summary BEFORE sorting critical→high→moderate→low→info and capping", () => {
    const lowVulns = Array.from({ length: COMPACT_AUDIT_MAX_VULNS }, (_, i) => ({
      name: `low-${i}`,
      severity: "low" as const,
      title: `Low issue ${i}`,
      url: `https://example.com/low-${i}`,
      range: "<1.0.0",
      fixAvailable: false,
    }));
    const data: NpmAudit = {
      packageManager: "npm",
      vulnerabilities: [
        ...lowVulns,
        {
          name: "crit-pkg",
          severity: "critical",
          title: "Remote Code Execution",
          url: "https://example.com/crit",
          range: "*",
          fixAvailable: true,
          cve: "CVE-2026-9999",
          cwe: ["CWE-94"],
        },
        {
          name: "high-pkg",
          severity: "high",
          title: "Prototype Pollution",
          fixAvailable: true,
        },
        {
          name: "info-pkg",
          severity: "info",
          title: "Info note",
          fixAvailable: false,
        },
      ],
    };

    const compact = compactAuditMap(data);

    // Full counts across ALL 23 findings
    expect(compact.summary).toEqual({
      total: 23,
      critical: 1,
      high: 1,
      moderate: 0,
      low: 20,
      info: 1,
    });
    expect(compact.vulnerabilities).toHaveLength(COMPACT_AUDIT_MAX_VULNS);
    expect(compact.vulnerabilitiesTruncated).toBe(true);
    expect(compact.omittedVulnerabilityCount).toBe(3);

    // Critical and high MUST be kept first, never dropped behind low noise
    expect(compact.vulnerabilities[0]).toEqual({
      name: "crit-pkg",
      severity: "critical",
      fixAvailable: true,
      range: "*",
      cve: "CVE-2026-9999",
    });
    // Non-CVE advisory retains range and title so it stays identifiable
    expect(compact.vulnerabilities[1]).toEqual({
      name: "high-pkg",
      severity: "high",
      fixAvailable: true,
      title: "Prototype Pollution",
    });
    expect(compact.vulnerabilities[0]).not.toHaveProperty("title");
    expect(compact.vulnerabilities[0]).not.toHaveProperty("url");
    expect(compact.vulnerabilities[0]).not.toHaveProperty("cwe");

    const text = formatAudit(compact);
    expect(text).toContain("23 vulnerabilities (1 critical, 1 high, 0 moderate, 20 low, 1 info)");
    expect(text).toContain("[critical] crit-pkg (*) [CVE-2026-9999] (fix available)");
    expect(text).toContain("... and 3 more vulnerabilities (compact: false for full list)");
  });

  it("retains range, url, and 80-char capped title for GHSA-only advisories without CVE", () => {
    const longTitle =
      "Prototype Pollution and Arbitrary Property Injection in Request Query String Parser Library";
    const compact = compactAuditMap({
      packageManager: "npm",
      vulnerabilities: [
        {
          name: "qs-like",
          severity: "high",
          title: longTitle,
          url: "https://github.com/advisories/GHSA-1234-5678-9abc",
          range: "<6.11.0",
          fixAvailable: true,
          cwe: ["CWE-1321"],
        },
      ],
    });
    const entry = compact.vulnerabilities[0];
    expect(entry.range).toBe("<6.11.0");
    expect(entry.url).toBe("https://github.com/advisories/GHSA-1234-5678-9abc");
    expect(entry.title?.length).toBe(80);
    expect(entry.title?.endsWith("…")).toBe(true);
    expect(entry).not.toHaveProperty("cwe");
    expect(entry).not.toHaveProperty("cve");

    const text = formatAudit(compact);
    expect(text).toContain("(<6.11.0)");
    expect(text).toContain("[https://github.com/advisories/GHSA-1234-5678-9abc]");
  });

  it("handles zero vulnerabilities cleanly without truncation flags", () => {
    const compact = compactAuditMap({ packageManager: "npm", vulnerabilities: [] });
    expect(compact.summary).toEqual({
      total: 0,
      critical: 0,
      high: 0,
      moderate: 0,
      low: 0,
      info: 0,
    });
    expect(compact.vulnerabilitiesTruncated).toBeUndefined();
    expect(compact.omittedVulnerabilityCount).toBeUndefined();
    expect(formatAudit(compact)).toBe("No vulnerabilities found.");
  });
});

describe("compactOutdatedMap & formatOutdated (#17)", () => {
  it("emits compact strings with count and omits verbose fields", () => {
    const data: NpmOutdated = {
      packageManager: "npm",
      packages: [
        {
          name: "lodash",
          current: "4.17.20",
          wanted: "4.17.21",
          latest: "4.17.21",
          location: "node_modules/lodash",
          homepage: "https://lodash.com",
          type: "dependencies",
        },
        {
          name: "express",
          current: "4.18.0",
          wanted: "4.19.2",
          latest: "5.0.0",
        },
      ],
    };

    const compact = compactOutdatedMap(data);
    expect(compact.count).toBe(2);
    expect(compact.packages).toEqual([
      "lodash: 4.17.20 → 4.17.21 (4.17.21)",
      "express: 4.18.0 → 4.19.2 (5.0.0)",
    ]);
    const text = formatOutdated(compact);
    expect(text).toContain("2 outdated packages:");
    expect(text).toContain("lodash: 4.17.20 → 4.17.21 (4.17.21)");
    expect(text).not.toContain("https://lodash.com");
  });
});

describe("compactRunMap / compactTestMap & truncation markers (#12)", () => {
  it("omits empty streams and surfaces line-cap truncation notices", () => {
    const longStdout = Array.from({ length: 65 }, (_, i) => `out-${i}`).join("\n");
    const compact = compactRunMap({
      packageManager: "npm",
      exitCode: 0,
      stdout: longStdout,
      stderr: "",
      success: true,
      timedOut: false,
    });
    expect(compact.stderr).toBeUndefined();
    expect(compact.stdoutTruncated).toBe(true);
    expect(compact.stdoutTotalLines).toBe(65);

    const text = formatRun(compact, "build", 1.2);
    expect(text).toContain("65 total lines");
    expect(text).toContain("compact:false");
  });

  it("preserves pre-truncation testResults even when byte cap cuts off the tail", () => {
    const hugeStdout = "a".repeat(9000) + "\nTests:  3 failed, 7 passed, 10 total";
    const compact = compactTestMap({
      packageManager: "npm",
      exitCode: 1,
      stdout: hugeStdout,
      stderr: "",
      success: false,
      timedOut: false,
      testResults: { passed: 7, failed: 3, skipped: 0, total: 10 },
    });
    expect(compact.stdoutTruncated).toBe(true);
    expect(compact.testResults).toEqual({ passed: 7, failed: 3, skipped: 0, total: 10 });
    expect(compact.stderr).toBeUndefined();

    const text = formatTest(compact, 2.0);
    expect(text).toContain("Results: 7 passed, 3 failed, 0 skipped (10 total)");
    expect(text).toContain("[stdout truncated");
  });
});

describe("compactNvmLsRemoteMap / compactNvmExecMap (#18)", () => {
  it("formats ls-remote entries as compact strings preserving LTS name", () => {
    const compact = compactNvmLsRemoteMap({
      versions: [{ version: "v20.19.0", lts: "iron" }, { version: "v22.14.0" }],
    });
    expect(compact.versions).toEqual(["v20.19.0 (iron)", "v22.14.0"]);
    expect(formatNvmLsRemote(compact)).toContain("  v20.19.0 (iron)");
    expect(formatNvmLsRemote(compact)).toContain("  v22.14.0");
  });

  it("truncates nvm exec streams while preserving version/exitCode/success", () => {
    const longErr = Array.from({ length: 70 }, (_, i) => `err-${i}`).join("\n");
    const compact = compactNvmExecMap({
      version: "v20.19.0",
      exitCode: 2,
      stdout: "",
      stderr: longErr,
      success: false,
    });
    expect(compact.stdout).toBeUndefined();
    expect(compact.stderrTruncated).toBe(true);
    expect(compact.stderrTotalLines).toBe(70);
    expect(compact.version).toBe("v20.19.0");
    expect(compact.exitCode).toBe(2);
    expect(compact.success).toBe(false);
    expect(formatNvmExec(compact)).toContain("[stderr truncated: 70 total lines");
  });
});

describe("compactInfoMap deprecation preservation (#16)", () => {
  it("preserves isDeprecated: true in compact mode", () => {
    const data: NpmInfo = {
      name: "request",
      version: "2.88.2",
      description: "Simplified HTTP request client",
      isDeprecated: true,
      versions: ["1.0.0", "2.88.2"],
    };
    const compact = compactInfoMap(data);
    expect(compact.isDeprecated).toBe(true);
    expect(compact.versionCount).toBe(2);
  });
});
