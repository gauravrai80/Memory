import { describe, expect, it } from "vitest";

import { DEFAULT_VISIBILITY, allowedViewerIds, isVisibility, viewerSummary } from "@/lib/visibility";

describe("memory visibility", () => {
  it("is private until the uploader chooses Everyone", () => {
    expect(DEFAULT_VISIBILITY).toBe("private");
  });

  it("knows only the two choices", () => {
    expect(isVisibility("public")).toBe(true);
    expect(isVisibility("private")).toBe(true);
    expect(isVisibility("friends")).toBe(false);
    expect(isVisibility(null)).toBe(false);
  });

  it("only lets favourite people be chosen as viewers", () => {
    expect(allowedViewerIds(["gaurav", "stranger", "ramesh"], ["gaurav", "ramesh"], "me")).toEqual([
      "gaurav",
      "ramesh",
    ]);
  });

  it("never lists the uploader or the same person twice", () => {
    expect(allowedViewerIds(["me", "gaurav", "gaurav"], ["gaurav", "me"], "me")).toEqual(["gaurav"]);
  });

  it("says who will see the memory, and the uploader always can", () => {
    expect(viewerSummary("public", ["Gaurav Rai"])).toBe("Everyone visiting the archive can see this memory.");
    expect(viewerSummary("private", [])).toBe("Only you can see this memory.");
    expect(viewerSummary("private", ["Gaurav Rai"])).toBe("Only you and Gaurav Rai can see this memory.");
    expect(viewerSummary("private", ["Gaurav Rai", "Ramesh"])).toBe(
      "Only you, Gaurav Rai and Ramesh can see this memory.",
    );
  });
});
