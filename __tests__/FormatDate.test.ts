import { formatShortDate, parseUtc, timeAgo } from "@/utils/FormatDate";

describe("parseUtc", () => {
  it("reads a zone-less backend date as UTC", () => {
    expect(parseUtc("2026-11-12T10:00:00").toISOString()).toBe("2026-11-12T10:00:00.000Z");
  });

  it("keeps a date that already ends in Z", () => {
    expect(parseUtc("2026-11-12T10:00:00Z").toISOString()).toBe("2026-11-12T10:00:00.000Z");
  });

  it("keeps an explicit offset instead of adding a Z to it", () => {
    expect(parseUtc("2026-11-12T15:30:00+05:30").toISOString()).toBe("2026-11-12T10:00:00.000Z");
    expect(parseUtc("2026-11-12T06:00:00-0400").toISOString()).toBe("2026-11-12T10:00:00.000Z");
  });
});

describe("timeAgo", () => {
  it("counts from a zone-less UTC date", () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60000).toISOString().replace("Z", "");
    expect(timeAgo(fiveMinAgo)).toBe("5m");
  });

  it("is empty without a date", () => {
    expect(timeAgo(undefined)).toBe("");
  });
});

describe("formatShortDate", () => {
  it("is empty without a date", () => {
    expect(formatShortDate(undefined)).toBe("");
  });

  it("formats a date", () => {
    expect(formatShortDate("2026-11-12T10:00:00")).toMatch(/12 Nov 2026/);
  });
});
