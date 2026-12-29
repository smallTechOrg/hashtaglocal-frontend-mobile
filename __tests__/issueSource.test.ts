import { issueSourceCredit } from "@/utils/issueSource";

describe("issueSourceCredit", () => {
  it("uses the credit the backend sends, with its links", () => {
    const credit = {
      name: "Track Your Garbage",
      url: "https://trackyourgarbage.com/open-data/",
      licence: "CC BY 4.0",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
    };
    expect(issueSourceCredit({ source: "TYG", source_attribution: credit })).toEqual(credit);
  });
  it("uses the backend's name over the app's own list", () => {
    expect(
      issueSourceCredit({ source: "BBMP", source_attribution: { name: "BBMP Sahaaya (new name)" } })
        ?.name,
    ).toBe("BBMP Sahaaya (new name)");
  });
  it("falls back to the app's own names for an older backend", () => {
    expect(issueSourceCredit({ source: "TYG" })).toEqual({ name: "Track Your Garbage" });
    expect(issueSourceCredit({ source: "BBMP" })).toEqual({ name: "BBMP Sahaaya" });
  });
  it("credits a platform this app version does not know by its own name", () => {
    expect(issueSourceCredit({ source: "NEWPLATFORM" })).toEqual({ name: "NEWPLATFORM" });
  });
  it("shows nothing for an issue our users reported", () => {
    expect(issueSourceCredit({ source: null })).toBeNull();
    expect(issueSourceCredit(undefined)).toBeNull();
  });
});
