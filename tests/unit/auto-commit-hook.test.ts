// @vitest-environment node
import { describe, expect, it } from "vitest";
import agentsRuleText from "../../AGENTS.md?raw";
import hooksJsonText from "../../.agents/hooks.json?raw";
import {
  evaluateStopDecision,
  parseGitStatusPaths,
} from "../../.agents/scripts/check-uncommitted.mjs";

describe("Workspace auto-commit rule & Antigravity Stop hook", () => {
  it("defines AGENTS.md local-commit policy and valid .agents/hooks.json Stop config", () => {
    expect(agentsRuleText).toContain("Commit locally after every completed change");
    expect(agentsRuleText).toContain("Never run `git push`");

    const parsed = JSON.parse(hooksJsonText) as Record<
      string,
      { Stop?: Array<{ type?: string; command?: string }> }
    >;
    expect(parsed["auto-commit-guard"]?.Stop?.[0]).toMatchObject({
      type: "command",
      command: "node ./scripts/check-uncommitted.mjs",
    });
  });

  it("ignores unrelated pre-existing untracked docs while detecting modified/new repo files", () => {
    const porcelain = [
      "?? Agro_setu_Documentation/navigation.md",
      " M src/pages/index.astro",
      "?? tests/unit/new.test.ts",
    ].join("\n");

    expect(parseGitStatusPaths(porcelain)).toEqual([
      "src/pages/index.astro",
      "tests/unit/new.test.ts",
    ]);

    expect(parseGitStatusPaths("?? Agro_setu_Documentation/prd.md\n")).toEqual(
      []
    );
  });

  it("prompts local commit once on NO_TOOL_CALL and avoids loops/canceled turns", () => {
    expect(
      evaluateStopDecision(
        {
          terminationReason: "NO_TOOL_CALL",
          fullyIdle: true,
          continuationActive: false,
        },
        "?? Agro_setu_Documentation/prd.md\n"
      )
    ).toEqual({});

    const decision = evaluateStopDecision(
      {
        terminationReason: "NO_TOOL_CALL",
        fullyIdle: true,
        continuationActive: false,
      },
      " M AGENTS.md\n?? .agents/hooks.json\n"
    );
    expect(decision.decision).toBe("continue");
    expect(decision.reason).toContain("AGENTS.md");
    expect(decision.reason).toContain(".agents/hooks.json");

    expect(
      evaluateStopDecision(
        {
          terminationReason: "NO_TOOL_CALL",
          fullyIdle: true,
          continuationActive: true,
        },
        " M AGENTS.md\n"
      )
    ).toEqual({});

    expect(
      evaluateStopDecision(
        {
          terminationReason: "USER_CANCELED",
          fullyIdle: true,
          continuationActive: false,
        },
        " M AGENTS.md\n"
      )
    ).toEqual({});
  });
});
