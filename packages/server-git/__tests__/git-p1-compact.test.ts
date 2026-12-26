import { describe, it, expect, vi, beforeEach } from "vitest";
import { expectToolOutputMatchesSchema } from "@paretools/shared/testing";

vi.mock("../src/lib/git-runner.js", () => ({
  git: vi.fn(),
  resolveFilePath: vi.fn(async (file: string) => file),
  resolveFilePaths: vi.fn(async (files: string[]) => files),
}));

import { git } from "../src/lib/git-runner.js";
import { registerBlameTool } from "../src/tools/blame.js";
import { registerDiffTool, attachDiffPatches } from "../src/tools/diff.js";
import { registerLogTool } from "../src/tools/log.js";
import { registerBranchTool } from "../src/tools/branch.js";
import { formatDiff } from "../src/lib/formatters.js";
import {
  GitBlameSchema,
  GitDiffSchema,
  GitLogSchema,
  GitBranchSchema,
  type GitDiffFull,
} from "../src/schemas/index.js";

type ToolHandler = (params: Record<string, unknown>) => Promise<{
  content: Array<{ type: string; text: string }>;
  structuredContent: Record<string, unknown>;
}>;

class FakeServer {
  tools = new Map<string, { handler: ToolHandler }>();
  registerTool(name: string, _meta: unknown, handler: ToolHandler) {
    this.tools.set(name, { handler });
  }
}

function mockGit(stdout: string, stderr = "", exitCode = 0) {
  vi.mocked(git).mockResolvedValueOnce({ stdout, stderr, exitCode });
}

describe("PR B1: git compact outputs & AJV validation", () => {
  beforeEach(() => {
    vi.mocked(git).mockReset();
  });

  describe("git/blame (#10)", () => {
    const HASH_A = "abcdef1211111111111111111111111111111111";
    const HASH_B = "abcdef1222222222222222222222222222222222";
    const PORCELAIN =
      `${HASH_A} 1 1 2\n` +
      "author Alice\n" +
      "author-mail <alice@example.com>\n" +
      "author-time 1700000000\n" +
      "author-tz +0000\n" +
      "committer Alice\n" +
      "committer-mail <alice@example.com>\n" +
      "committer-time 1700000000\n" +
      "committer-tz +0000\n" +
      "summary Initial\n" +
      "filename src/a.ts\n" +
      "\tconst a = 1;\n" +
      `${HASH_A} 2 2\n` +
      "filename src/a.ts\n" +
      "\tconst b = 2;\n" +
      `${HASH_B} 3 3 1\n` +
      "author Bob\n" +
      "author-mail <bob@example.com>\n" +
      "author-time 1700086400\n" +
      "author-tz +0000\n" +
      "committer Bob\n" +
      "committer-mail <bob@example.com>\n" +
      "committer-time 1700086400\n" +
      "committer-tz +0000\n" +
      "summary Update\n" +
      "filename src/a.ts\n" +
      "\tconst c = 3;\n";

    it("always compacts when compact !== false, keeping provenance and collision-safe hashes", async () => {
      const server = new FakeServer();
      registerBlameTool(server as never);
      const blame = server.tools.get("blame")!.handler;

      mockGit(PORCELAIN);
      const res = await blame({ file: "src/a.ts", compact: true });
      expectToolOutputMatchesSchema(GitBlameSchema, res.structuredContent);

      expect(res.structuredContent).toEqual({
        file: "src/a.ts",
        commits: [
          { hash: "abcdef121", author: "Alice", date: "2023-11-14", lines: "1-2" },
          { hash: "abcdef122", author: "Bob", date: "2023-11-15", lines: "3" },
        ],
      });
      expect(res.content[0].text).toContain("abcdef121 (Alice 2023-11-14): lines 1-2");
    });

    it("keeps full 40-char hash, email, ISO date, and line contents when compact: false", async () => {
      const server = new FakeServer();
      registerBlameTool(server as never);
      const blame = server.tools.get("blame")!.handler;

      mockGit(PORCELAIN);
      const res = await blame({ file: "src/a.ts", compact: false });
      expectToolOutputMatchesSchema(GitBlameSchema, res.structuredContent);

      const commits = res.structuredContent.commits as Array<{
        hash: string;
        email: string;
        date: string;
        lines: Array<{ lineNumber: number; content: string }>;
      }>;
      expect(commits[0].hash).toBe(HASH_A);
      expect(commits[0].email).toBe("alice@example.com");
      expect(commits[0].date).toContain("T");
      expect(commits[0].lines).toEqual([
        { lineNumber: 1, content: "const a = 1;" },
        { lineNumber: 2, content: "const b = 2;" },
      ]);
    });
  });

  describe("git/diff (#11)", () => {
    it("always compacts full=false stats to compact strings with rename and [binary]", async () => {
      const server = new FakeServer();
      registerDiffTool(server as never);
      const diff = server.tools.get("diff")!.handler;

      const numstat =
        "10\t3\tsrc/app.ts\n" + "-\t-\tassets/logo.png\n" + "2\t1\tsrc/{old.ts => new.ts}\n";
      mockGit(numstat);
      const res = await diff({ full: false, compact: true });
      expectToolOutputMatchesSchema(GitDiffSchema, res.structuredContent);

      expect(res.structuredContent.files).toEqual([
        "M +10 -3 src/app.ts",
        "M +0 -0 assets/logo.png [binary]",
        "R +2 -1 src/old.ts -> src/new.ts",
      ]);

      mockGit(numstat);
      const fullRes = await diff({ full: false, compact: false });
      expectToolOutputMatchesSchema(GitDiffSchema, fullRes.structuredContent);
      const files = fullRes.structuredContent.files as Array<{ file: string; binary?: boolean }>;
      expect(files[0].file).toBe("src/app.ts");
      expect(files[1].binary).toBe(true);
    });

    it.each([false, true])(
      "omits lockfile patches in full=true compact mode (atomicFull=%s) while keeping CHANGELOG.md, stats & notice",
      async (atomicFull) => {
        const server = new FakeServer();
        registerDiffTool(server as never);
        const diff = server.tools.get("diff")!.handler;

        const stats = "1\t1\tsrc/app.ts\n" + "500\t300\tpnpm-lock.yaml\n" + "20\t0\tCHANGELOG.md\n";
        const patches =
          "diff --git a/src/app.ts b/src/app.ts\n" +
          "@@ -1,1 +1,1 @@\n-old\n+new\n" +
          "diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml\n" +
          "@@ -1,2 +1,2 @@\n-foo: 1\n+foo: 2\n" +
          "diff --git a/CHANGELOG.md b/CHANGELOG.md\n" +
          "@@ -1,1 +1,2 @@\n+# Unreleased\n";

        if (atomicFull) {
          mockGit(`${stats}${patches}`);
        } else {
          mockGit(stats);
          mockGit(patches);
        }

        const res = await diff({ full: true, atomicFull, compact: true });
        expectToolOutputMatchesSchema(GitDiffSchema, res.structuredContent);

        expect(res.structuredContent.omittedLockfiles).toBe(1);
        const files = res.structuredContent.files as Array<{
          file: string;
          additions: number;
          deletions: number;
          patchOmitted?: boolean;
          patchOmittedReason?: string;
          chunks?: unknown[];
        }>;
        expect(files[0].chunks).toHaveLength(1);
        expect(files[1]).toMatchObject({
          file: "pnpm-lock.yaml",
          additions: 500,
          deletions: 300,
          patchOmitted: true,
          patchOmittedReason: "lockfile",
        });
        expect(files[1].chunks).toBeUndefined();
        // Hand-maintained CHANGELOG.md must remain included by default
        expect(files[2].patchOmitted).toBeUndefined();
        expect(files[2].chunks).toHaveLength(1);
        expect(res.content[0].text).toContain("[patch omitted: lockfile]");
        expect(res.content[0].text).toContain("1 lockfile patch(es) omitted");
      },
    );

    it("includes nested lockfile patch when a parent directory is explicitly targeted", () => {
      const diff: GitDiffFull = {
        files: [
          { file: "packages/app/pnpm-lock.yaml", status: "modified", additions: 10, deletions: 5 },
          {
            file: "packages/other/pnpm-lock.yaml",
            status: "modified",
            additions: 10,
            deletions: 5,
          },
        ],
      };
      const patches = [
        "a/packages/app/pnpm-lock.yaml b/packages/app/pnpm-lock.yaml\n@@ -1,1 +1,1 @@\n-a\n+b\n",
        "a/packages/other/pnpm-lock.yaml b/packages/other/pnpm-lock.yaml\n@@ -1,1 +1,1 @@\n-c\n+d\n",
      ];

      attachDiffPatches(diff, patches, {
        filterLockfiles: true,
        explicitFiles: ["packages/app/"],
        applyBudget: false,
      });

      expectToolOutputMatchesSchema(GitDiffSchema, diff);
      expect(diff.files[0].patchOmitted).toBeUndefined();
      expect(diff.files[0].chunks).toHaveLength(1);
      expect(diff.files[1].patchOmitted).toBe(true);
      expect(diff.files[1].patchOmittedReason).toBe("lockfile");
      expect(diff.omittedLockfiles).toBe(1);
    });

    it.each([false, true])(
      "includes lockfile patch when explicitly targeted via file or compact: false (atomicFull=%s)",
      async (atomicFull) => {
        const server = new FakeServer();
        registerDiffTool(server as never);
        const diff = server.tools.get("diff")!.handler;

        const stats = "1\t1\tpnpm-lock.yaml\n";
        const patch =
          "diff --git a/pnpm-lock.yaml b/pnpm-lock.yaml\n@@ -1,1 +1,1 @@\n-foo: 1\n+foo: 2\n";

        if (atomicFull) {
          mockGit(`${stats}${patch}`);
        } else {
          mockGit(stats);
          mockGit(patch);
        }
        const explicitRes = await diff({
          full: true,
          atomicFull,
          file: "./pnpm-lock.yaml",
          compact: true,
        });
        expectToolOutputMatchesSchema(GitDiffSchema, explicitRes.structuredContent);
        const explicitFiles = explicitRes.structuredContent.files as Array<{
          patchOmitted?: boolean;
          chunks?: unknown[];
        }>;
        expect(explicitFiles[0].patchOmitted).toBeUndefined();
        expect(explicitFiles[0].chunks).toHaveLength(1);

        if (atomicFull) {
          mockGit(`${stats}${patch}`);
        } else {
          mockGit(stats);
          mockGit(patch);
        }
        const fullRes = await diff({ full: true, atomicFull, compact: false });
        expectToolOutputMatchesSchema(GitDiffSchema, fullRes.structuredContent);
        const fullFiles = fullRes.structuredContent.files as Array<{
          patchOmitted?: boolean;
          chunks?: unknown[];
        }>;
        expect(fullFiles[0].patchOmitted).toBeUndefined();
        expect(fullFiles[0].chunks).toHaveLength(1);
      },
    );

    it("applies per-file and total patch budgets when applyBudget is true", () => {
      const largeBody = `+${"x".repeat(500)}\n`.repeat(10);
      const diff: GitDiffFull = {
        files: [
          { file: "a.ts", status: "modified", additions: 10, deletions: 0 },
          { file: "b.ts", status: "modified", additions: 10, deletions: 0 },
        ],
      };
      const patches = [
        `a/a.ts b/a.ts\n@@ -1,1 +1,10 @@\n${largeBody}`,
        `a/b.ts b/b.ts\n@@ -1,1 +1,10 @@\n${largeBody}`,
      ];

      attachDiffPatches(diff, patches, {
        filterLockfiles: true,
        explicitFiles: [],
        applyBudget: true,
        maxPatchBytesPerFile: 200,
        maxTotalPatchBytes: 250,
      });

      expectToolOutputMatchesSchema(GitDiffSchema, diff);
      expect(diff.chunksTruncated).toBe(true);
      expect(diff.files[0].patchTruncated).toBe(true);
      expect(diff.files[0].chunks?.[0].lines).toContain("... (truncated)");
      // Fully omitted budget remainder sets patchOmitted without patchTruncated
      expect(diff.files[1].patchOmitted).toBe(true);
      expect(diff.files[1].patchOmittedReason).toBe("budget");
      expect(diff.files[1].patchTruncated).toBeUndefined();

      const formatted = formatDiff(diff);
      expect(formatted).toContain("[patch truncated]");
      expect(formatted).toContain("[patch omitted: budget]");
      expect(formatted).toContain("Patch output truncated to fit budget");
    });

    it("bypasses patch budgets completely when applyBudget is false (compact: false)", () => {
      const largeBody = `+${"x".repeat(500)}\n`.repeat(40);
      const diff: GitDiffFull = {
        files: [{ file: "a.ts", status: "modified", additions: 40, deletions: 0 }],
      };
      attachDiffPatches(diff, [`a/a.ts b/a.ts\n@@ -1,1 +1,40 @@\n${largeBody}`], {
        filterLockfiles: false,
        explicitFiles: [],
        applyBudget: false,
      });

      expectToolOutputMatchesSchema(GitDiffSchema, diff);
      expect(diff.chunksTruncated).toBeUndefined();
      expect(diff.files[0].patchTruncated).toBeUndefined();
      expect(diff.files[0].chunks?.[0].lines).toBe(largeBody);
    });
  });

  describe("git/log (#13)", () => {
    const NUL = "\x00";
    const SOH = "\x01";
    const longBody = "This is a long multi-line commit body.\n".repeat(12);
    const STDOUT =
      `1234567890abcdef1234567890abcdef12345678${NUL}12345678${NUL}Alice <a@e.com>${NUL}2h ago${NUL}HEAD -> main${NUL}feat: test${NUL}${longBody}${SOH}\n` +
      `abcdef1234567890abcdef1234567890abcdef12${NUL}abcdef123${NUL}Bob <b@e.com>${NUL}1d ago${NUL}${NUL}fix: other${NUL}${SOH}`;

    it("always compacts to string array preserving git %h length and refs", async () => {
      const server = new FakeServer();
      registerLogTool(server as never);
      const log = server.tools.get("log")!.handler;

      mockGit(STDOUT);
      const res = await log({ compact: true });
      expectToolOutputMatchesSchema(GitLogSchema, res.structuredContent);
      expect(res.structuredContent.commits).toEqual([
        "12345678 feat: test (HEAD -> main)",
        "abcdef123 fix: other",
      ]);
    });

    it("keeps full 40-char hash and body without duplicating subject when compact: false", async () => {
      const server = new FakeServer();
      registerLogTool(server as never);
      const log = server.tools.get("log")!.handler;

      mockGit(STDOUT);
      const res = await log({ compact: false });
      expectToolOutputMatchesSchema(GitLogSchema, res.structuredContent);
      const commits = res.structuredContent.commits as Array<{
        hash: string;
        message: string;
        body?: string;
        fullMessage?: string;
      }>;
      expect(commits[0].hash).toBe("1234567890abcdef1234567890abcdef12345678");
      expect(commits[0].message).toBe("feat: test");
      expect(commits[0].body).toBe(longBody.trim());
      expect(commits[0].fullMessage).toBeUndefined();
    });
  });

  describe("git/branch (#14)", () => {
    const BRANCH_VV =
      "* main           abc1234 [origin/main: ahead 1] latest commit message here\n" +
      "  feature/alpha  def5678 [origin/feature/alpha] implement alpha feature\n";

    it("always compacts branch list when compact !== false and mergedInto is unset", async () => {
      const server = new FakeServer();
      registerBranchTool(server as never);
      const branch = server.tools.get("branch")!.handler;

      mockGit(BRANCH_VV);
      const res = await branch({ all: false, switchAfterCreate: false, compact: true });
      expectToolOutputMatchesSchema(GitBranchSchema, res.structuredContent);
      expect(res.structuredContent).toEqual({
        branches: ["main", "feature/alpha"],
        current: "main",
      });
    });

    it("keeps full schema with merged/unmerged metadata when mergedInto is set", async () => {
      const server = new FakeServer();
      registerBranchTool(server as never);
      const branch = server.tools.get("branch")!.handler;

      mockGit(BRANCH_VV);
      mockGit("0\n"); // main vs trunk
      mockGit("3\n"); // feature/alpha vs trunk
      const res = await branch({
        all: false,
        switchAfterCreate: false,
        mergedInto: "trunk",
        compact: true,
      });
      expectToolOutputMatchesSchema(GitBranchSchema, res.structuredContent);
      const branches = res.structuredContent.branches as Array<{
        name: string;
        merged?: boolean;
        unmerged?: number;
      }>;
      expect(branches[0]).toMatchObject({ name: "main", merged: true, unmerged: 0 });
      expect(branches[1]).toMatchObject({ name: "feature/alpha", merged: false, unmerged: 3 });
    });

    it("keeps full schema when compact: false", async () => {
      const server = new FakeServer();
      registerBranchTool(server as never);
      const branch = server.tools.get("branch")!.handler;

      mockGit(BRANCH_VV);
      const res = await branch({ all: false, switchAfterCreate: false, compact: false });
      expectToolOutputMatchesSchema(GitBranchSchema, res.structuredContent);
      const branches = res.structuredContent.branches as Array<{
        name: string;
        current: boolean;
        upstream?: string;
      }>;
      expect(branches[0]).toMatchObject({
        name: "main",
        current: true,
        upstream: "origin/main",
      });
    });
  });
});
