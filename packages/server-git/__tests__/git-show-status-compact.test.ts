import { describe, it, expect, vi, beforeEach } from "vitest";
import { expectToolOutputMatchesSchema } from "@paretools/shared/testing";

vi.mock("../src/lib/git-runner.js", () => ({
  git: vi.fn(),
}));

import { git } from "../src/lib/git-runner.js";
import { registerShowTool } from "../src/tools/show.js";
import { registerStatusTool } from "../src/tools/status.js";
import { formatStatus, formatShowBlob } from "../src/lib/formatters.js";
import { GitShowSchema, GitStatusSchema } from "../src/schemas/index.js";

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

describe("PR B2: git/show (#19) and git/status (#20)", () => {
  beforeEach(() => {
    vi.mocked(git).mockReset();
  });

  describe("git/show (#19)", () => {
    it("preserves small text blob content in compact mode (Gap #926)", async () => {
      const server = new FakeServer();
      registerShowTool(server as never);
      const show = server.tools.get("show")!.handler;

      const text = "export const ok = true;\nexport const n = 1;\n";
      mockGit(text); // git show HEAD:src/ok.ts
      mockGit(`${text.length}\n`); // cat-file -s
      mockGit("100644 blob abc123\tsrc/ok.ts\n"); // ls-tree

      const res = await show({ ref: "HEAD", file: "src/ok.ts", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, res.structuredContent);
      expect(res.structuredContent).toMatchObject({
        objectType: "blob",
        file: "src/ok.ts",
        objectSize: text.length,
        fileContent: text,
      });
      expect(res.structuredContent.fileContentTruncated).toBeUndefined();
      expect(res.structuredContent.binary).toBeUndefined();
      expect(res.structuredContent.isSymlink).toBeUndefined();
      expect(res.content[0].text).toContain("export const ok = true;");
    });

    it("truncates large text blobs in compact mode and keeps full content on compact: false", async () => {
      const server = new FakeServer();
      registerShowTool(server as never);
      const show = server.tools.get("show")!.handler;

      const lines = Array.from({ length: 120 }, (_, i) => `const line${i + 1} = ${i + 1};`);
      const content = lines.join("\n");

      mockGit(content);
      mockGit(`${content.length}\n`);
      mockGit("100644 blob abc123\tsrc/big.ts\n");
      const compactRes = await show({ ref: "HEAD", file: "src/big.ts", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, compactRes.structuredContent);
      expect(compactRes.structuredContent.fileContentTruncated).toBe(true);
      expect(compactRes.structuredContent.fileContentTotalLines).toBe(120);
      expect(compactRes.structuredContent.objectSize).toBe(content.length);
      expect(String(compactRes.structuredContent.fileContent)).toContain("lines omitted");
      expect(compactRes.content[0].text).toContain("[truncated, 120 lines]");

      mockGit(content);
      mockGit(`${content.length}\n`);
      mockGit("100644 blob abc123\tsrc/big.ts\n");
      const fullRes = await show({ ref: "HEAD", file: "src/big.ts", compact: false });
      expectToolOutputMatchesSchema(GitShowSchema, fullRes.structuredContent);
      expect(fullRes.structuredContent.fileContent).toBe(content);
      expect(fullRes.structuredContent.fileContentTruncated).toBeUndefined();
    });

    it("detects binary blobs, omits content in compact mode, and preserves raw on compact: false", async () => {
      const server = new FakeServer();
      registerShowTool(server as never);
      const show = server.tools.get("show")!.handler;

      const bin = "PNG\x00\x01\x02binary-data";
      mockGit(bin);
      mockGit(`${bin.length}\n`);
      mockGit("100644 blob def456\tassets/logo.png\n");
      const compactRes = await show({ ref: "HEAD", file: "assets/logo.png", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, compactRes.structuredContent);
      expect(compactRes.structuredContent.binary).toBe(true);
      expect(compactRes.structuredContent.fileContent).toBeUndefined();
      expect(compactRes.content[0].text).toContain("[binary]");
      expect(compactRes.content[0].text).toContain("Binary file content omitted");

      mockGit(bin);
      mockGit(`${bin.length}\n`);
      mockGit("100644 blob def456\tassets/logo.png\n");
      const fullRes = await show({ ref: "HEAD", file: "assets/logo.png", compact: false });
      expectToolOutputMatchesSchema(GitShowSchema, fullRes.structuredContent);
      expect(fullRes.structuredContent.binary).toBe(true);
      expect(fullRes.structuredContent.fileContent).toBe(bin);

      // Direct formatter check with binary flag
      expect(
        formatShowBlob({
          objectType: "blob",
          objectName: "HEAD:assets/logo.png",
          file: "assets/logo.png",
          binary: true,
          message: "blob HEAD:assets/logo.png",
        }),
      ).toContain("[binary]");
    });

    it("detects symlink blobs (mode 120000) with --full-tree for repo-root paths and omits it for relative paths", async () => {
      const server = new FakeServer();
      registerShowTool(server as never);
      const show = server.tools.get("show")!.handler;

      mockGit("../real/target.txt");
      mockGit("18\n");
      mockGit("120000 blob 111222\tsrc/link.txt\n");
      const res = await show({ ref: "HEAD", file: "src/link.txt", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, res.structuredContent);
      expect(res.structuredContent).toMatchObject({
        objectType: "blob",
        file: "src/link.txt",
        isSymlink: true,
        fileContent: "../real/target.txt",
      });
      expect(res.content[0].text).toContain("[symlink]");
      expect(res.content[0].text).toContain("../real/target.txt");
      expect(vi.mocked(git).mock.calls[2][0]).toEqual([
        "ls-tree",
        "--full-tree",
        "HEAD",
        "--",
        "src/link.txt",
      ]);

      vi.mocked(git).mockReset();
      mockGit("../real/target.txt");
      mockGit("18\n");
      mockGit("120000 blob 111222\tlink.txt\n");
      const relRes = await show({ ref: "HEAD", file: "./link.txt", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, relRes.structuredContent);
      expect(relRes.structuredContent.isSymlink).toBe(true);
      expect(vi.mocked(git).mock.calls[2][0]).toEqual(["ls-tree", "HEAD", "--", "./link.txt"]);
    });

    it("preserves multi-line tree and tag objects in compact mode and bounds oversized trees", async () => {
      const server = new FakeServer();
      registerShowTool(server as never);
      const show = server.tools.get("show")!.handler;

      const treeOutput =
        "100644 blob aaa111\tREADME.md\n" +
        "100644 blob bbb222\tpackage.json\n" +
        "040000 tree ccc333\tsrc";
      mockGit("tree\n");
      mockGit(`${treeOutput}\n`);
      mockGit("85\n");
      const treeRes = await show({ ref: "HEAD^{tree}", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, treeRes.structuredContent);
      expect(treeRes.structuredContent.objectType).toBe("tree");
      expect(treeRes.structuredContent.message).toBe(treeOutput);
      expect(treeRes.structuredContent.fileContentTruncated).toBeUndefined();

      const tagOutput =
        "object abc1234\ntype commit\ntag v1.0\ntagger Alice\n\nRelease v1.0\nHighlights:\n- Fast";
      mockGit("tag\n");
      mockGit(`${tagOutput}\n`);
      mockGit("92\n");
      const tagRes = await show({ ref: "v1.0", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, tagRes.structuredContent);
      expect(tagRes.structuredContent.objectType).toBe("tag");
      expect(tagRes.structuredContent.message).toBe(tagOutput);

      const largeTree = Array.from(
        { length: 80 },
        (_, i) => `100644 blob abc${i}\tfile-${i}.ts`,
      ).join("\n");
      mockGit("tree\n");
      mockGit(`${largeTree}\n`);
      mockGit(`${largeTree.length}\n`);
      const bigTreeRes = await show({ ref: "HEAD^{tree}", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, bigTreeRes.structuredContent);
      expect(bigTreeRes.structuredContent.fileContentTruncated).toBe(true);
      expect(bigTreeRes.structuredContent.fileContentTotalLines).toBe(80);
      expect(String(bigTreeRes.structuredContent.message)).toContain("lines omitted");
      expect(bigTreeRes.content[0].text).toContain("[truncated, 80 lines]");
    });

    it("always compacts commit show output even when diff stats are compact", async () => {
      const server = new FakeServer();
      registerShowTool(server as never);
      const show = server.tools.get("show")!.handler;

      mockGit("commit\n");
      mockGit(
        "1234567890abcdef1234567890abcdef12345678\x00Alice <a@e.com>\x002h ago\x00feat: add thing\n\nLong body\n",
      );
      mockGit("10\t2\tsrc/a.ts\n");

      const res = await show({ ref: "HEAD", compact: true });
      expectToolOutputMatchesSchema(GitShowSchema, res.structuredContent);
      expect(res.structuredContent.hashShort).toBe("1234567");
      expect(res.structuredContent.message).toBe("feat: add thing");
      expect(res.structuredContent.diff).toBeUndefined();
    });

    it("keeps flag-injection guards intact on ref, file, dateFormat, and diffFilter", async () => {
      const server = new FakeServer();
      registerShowTool(server as never);
      const show = server.tools.get("show")!.handler;

      await expect(show({ ref: "--exec=evil" })).rejects.toThrow();
      await expect(show({ ref: "HEAD", file: "--exec=evil" })).rejects.toThrow();
      await expect(show({ ref: "HEAD", dateFormat: "--exec=evil" })).rejects.toThrow();
      await expect(show({ ref: "HEAD", diffFilter: "--exec=evil" })).rejects.toThrow();
    });
  });

  describe("git/status (#20)", () => {
    it("omits empty arrays and default porcelainVersion v1 in compact mode; preserves all on compact: false", async () => {
      const server = new FakeServer();
      registerStatusTool(server as never);
      const status = server.tools.get("status")!.handler;

      mockGit("## main...origin/main\n");
      const compactRes = await status({ compact: true });
      expectToolOutputMatchesSchema(GitStatusSchema, compactRes.structuredContent);
      expect(compactRes.structuredContent).toEqual({
        branch: "main",
        upstream: "origin/main",
        ahead: 0,
        behind: 0,
        clean: true,
      });

      mockGit("## main...origin/main\n");
      const fullRes = await status({ compact: false });
      expectToolOutputMatchesSchema(GitStatusSchema, fullRes.structuredContent);
      expect(fullRes.structuredContent).toEqual({
        branch: "main",
        upstream: "origin/main",
        ahead: 0,
        behind: 0,
        staged: [],
        modified: [],
        deleted: [],
        untracked: [],
        conflicts: [],
        clean: true,
      });
    });

    it("never omits or truncates non-empty conflicts, untracked, modified, deleted, or staged arrays", async () => {
      const server = new FakeServer();
      registerStatusTool(server as never);
      const status = server.tools.get("status")!.handler;

      const manyUntracked = Array.from({ length: 60 }, (_, i) => `?? untracked-${i}.txt`).join(
        "\n",
      );
      mockGit(`## main\nUU conflict.ts\nA  staged.ts\n M mod.ts\n D del.ts\n${manyUntracked}\n`);

      const res = await status({ compact: true });
      expectToolOutputMatchesSchema(GitStatusSchema, res.structuredContent);
      expect(res.structuredContent.clean).toBe(false);
      expect(res.structuredContent.conflicts).toEqual(["conflict.ts"]);
      expect(res.structuredContent.staged).toEqual([{ file: "staged.ts", status: "added" }]);
      expect(res.structuredContent.modified).toEqual(["mod.ts"]);
      expect(res.structuredContent.deleted).toEqual(["del.ts"]);
      expect((res.structuredContent.untracked as string[]).length).toBe(60);
    });

    it("applies identical compact logic to porcelainVersion v2 while preserving v2 marker", async () => {
      const server = new FakeServer();
      registerStatusTool(server as never);
      const status = server.tools.get("status")!.handler;

      mockGit("# branch.head main\n# branch.upstream origin/main\n# branch.ab +1 -0\n");
      const cleanV2 = await status({ porcelainVersion: "v2", compact: true });
      expectToolOutputMatchesSchema(GitStatusSchema, cleanV2.structuredContent);
      expect(cleanV2.structuredContent).toEqual({
        branch: "main",
        porcelainVersion: "v2",
        upstream: "origin/main",
        ahead: 1,
        behind: 0,
        clean: true,
      });

      mockGit(
        "# branch.head main\n# branch.ab +0 -0\n" +
          "u UU N... 100644 100644 100644 100644 abc def ghi conflicted.ts\n",
      );
      const conflictV2 = await status({ porcelainVersion: "v2", compact: true });
      expectToolOutputMatchesSchema(GitStatusSchema, conflictV2.structuredContent);
      expect(conflictV2.structuredContent.porcelainVersion).toBe("v2");
      expect(conflictV2.structuredContent.clean).toBe(false);
      expect(conflictV2.structuredContent.conflicts).toEqual(["conflicted.ts"]);
      expect(conflictV2.structuredContent.staged).toBeUndefined();
      expect(conflictV2.structuredContent.modified).toBeUndefined();
    });

    it("formatStatus handles undefined optional arrays without throwing TypeError", () => {
      expect(formatStatus({ branch: "main", clean: false })).toBe("On branch main");
    });

    it("keeps pathspec flag-injection guard intact", async () => {
      const server = new FakeServer();
      registerStatusTool(server as never);
      const status = server.tools.get("status")!.handler;

      await expect(status({ pathspec: ["--exec=evil"] })).rejects.toThrow();
    });
  });
});
