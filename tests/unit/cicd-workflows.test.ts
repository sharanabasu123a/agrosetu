// @vitest-environment node
import { describe, expect, it } from "vitest";
import ciWorkflow from "../../.github/workflows/ci.yml?raw";
import stagingWorkflow from "../../.github/workflows/staging.yml?raw";
import productionWorkflow from "../../.github/workflows/production-release.yml?raw";

describe("GitHub Actions CI/CD workflow security & command invariants", () => {
  it("runs typecheck, unit tests, Node SSR build, and local Supabase SQL/PostgREST verification in CI", () => {
    expect(ciWorkflow).toContain("npm ci");
    expect(ciWorkflow).toContain("npm run typecheck");
    expect(ciWorkflow).toContain("npm test");
    expect(ciWorkflow).toContain("npm run build");
    expect(ciWorkflow).toContain("ASTRO_TELEMETRY_DISABLED: \"1\"");
    expect(ciWorkflow).toContain("test -f dist/server/entry.mjs");
    expect(ciWorkflow).toContain("node --check dist/server/entry.mjs");

    // Local Supabase CLI stack executes SQL regression & localhost staging PostgREST checks cleanly
    expect(ciWorkflow).toContain("supabase/setup-cli@v3");
    expect(ciWorkflow).toContain("supabase start --exclude");
    expect(ciWorkflow).toContain("supabase/tests/rls_trigger_security_test.sql");
    expect(ciWorkflow).toContain("npm run test:staging");
    expect(ciWorkflow).toContain("AGRO_STAGING_CONFIRMED=true");
    expect(ciWorkflow).toContain("AGRO_STAGING_ALLOW_LOCALHOST=true");
    expect(ciWorkflow).toContain("::add-mask::");
  });

  it("never resets remote databases or leaks service-role keys into PUBLIC_* variables", () => {
    for (const yml of [ciWorkflow, stagingWorkflow, productionWorkflow]) {
      expect(yml).not.toMatch(/supabase\s+db\s+reset\s+--linked/i);
      expect(yml).not.toMatch(/PUBLIC_[A-Z0-9_]*SERVICE_ROLE/i);
      expect(yml).not.toContain("workflow_run:");
    }

    // Staging & production bind Supabase access/password cleanly for forward db push only
    expect(stagingWorkflow).toContain("environment: staging");
    expect(stagingWorkflow).toContain("supabase db push --dry-run");
    expect(stagingWorkflow).toContain("supabase db push");
    expect(stagingWorkflow).toContain("AGRO_STAGING_ALLOW_LOCALHOST: \"false\"");
    expect(stagingWorkflow).toContain("AGRO_STAGING_CONFIRMED: \"true\"");
    expect(stagingWorkflow).toContain("AGRO_PRODUCTION_SUPABASE_URL:");

    expect(productionWorkflow).toContain("environment: production");
    expect(productionWorkflow).toContain("supabase db push --dry-run");
    expect(productionWorkflow).toContain("supabase db push");
    expect(productionWorkflow).toContain("gh release create");
    expect(productionWorkflow).toContain("sha256sum");
  });

  it("avoids unsafe direct interpolation of workflow_dispatch inputs inside run commands", () => {
    // Ensure inputs/secrets/vars are bound via env: rather than inline run templates
    const allWorkflows = [ciWorkflow, stagingWorkflow, productionWorkflow].join("\n");
    const runBlocks = [...allWorkflows.matchAll(/run:\s*\|\s*\n([\s\S]*?)(?=\n\s*(?:- name:|jobs:|if:|env:|with:|uses:|#|$))/g)];
    for (const match of runBlocks) {
      expect(match[1]).not.toContain("${{ inputs.");
      expect(match[1]).not.toContain("${{ secrets.");
    }
  });
});
