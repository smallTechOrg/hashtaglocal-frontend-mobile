import { latestMedia, newestFirst } from "@/utils/media";

describe("issue media order (SMA-75)", () => {
  const report = { url: "report.jpg", created_at: "2026-11-01T10:00:00" };
  const verify = { url: "verify.jpg", created_at: "2026-11-05T09:00:00" };
  const resolve = { url: "resolve.jpg", url_thumbnail: "resolve-t.jpg", created_at: "2026-11-09T18:30:00Z" };

  it("puts the newest media first, whatever the API order", () => {
    expect(newestFirst([report, resolve, verify]).map((m) => m.url)).toEqual([
      "resolve.jpg",
      "verify.jpg",
      "report.jpg",
    ]);
  });

  it("puts media without a date last and keeps the API order on ties", () => {
    const undated = { url: "old.jpg" };
    const twin = { url: "twin.jpg", created_at: verify.created_at };
    expect(newestFirst([undated, verify, twin]).map((m) => m.url)).toEqual([
      "verify.jpg",
      "twin.jpg",
      "old.jpg",
    ]);
  });

  it("picks the newest item that has something to show for a card", () => {
    const empty = { url: "", created_at: "2026-12-01T00:00:00" };
    expect(latestMedia([report, empty, resolve])).toBe(resolve);
    expect(latestMedia([])).toBeUndefined();
    expect(latestMedia(undefined)).toBeUndefined();
  });

  it("does not change the input list", () => {
    const list = [report, resolve];
    newestFirst(list);
    expect(list).toEqual([report, resolve]);
  });
});
