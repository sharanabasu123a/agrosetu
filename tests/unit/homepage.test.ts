// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { loadRenderers } from "astro:container";
import { getContainerRenderer } from "@astrojs/react/container-renderer";
import { describe, expect, it } from "vitest";
import HomePage from "@/pages/index.astro";

describe("Homepage rendering", () => {
  it("renders the Agro Setu homepage shell", async () => {
    const renderers = await loadRenderers([getContainerRenderer()]);
    const container = await AstroContainer.create({ renderers });
    const html = await container.renderToString(HomePage);

    expect(html).toContain("Agro Setu");
    expect(html).toContain("Bridging Farmers &amp; Agricultural Services Across India");
    expect(html).toContain("Service Coverage Map Preview");
  });
});
