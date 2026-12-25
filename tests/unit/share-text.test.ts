import { describe, expect, it } from "vitest";
import { buildWorkShareText } from "../../apps/web/src/features/share-text";

describe("work share text", () => {
  it("includes the title, message, and URL", () => {
    expect(
      buildWorkShareText(
        {
          title: "  A doodle  ",
          nickname: "Author",
          description: "  A short message  ",
        },
        "https://draw.example/works/1",
      ),
    ).toBe("A doodle\n\nA short message\n\nhttps://draw.example/works/1");
  });

  it("falls back to the nickname when the work has no title", () => {
    expect(
      buildWorkShareText(
        {
          title: "",
          nickname: "Author",
          description: "",
        },
        "https://draw.example/works/1",
      ),
    ).toBe("Author\n\nhttps://draw.example/works/1");
  });
});
