import { issueSourceLabel } from "@/utils/issueSource";

describe("issueSourceLabel", () => {
  it("credits Track Your Garbage", () => {
    expect(issueSourceLabel("TYG")).toBe("Source: Track Your Garbage");
  });
  it("credits BBMP Sahaaya", () => {
    expect(issueSourceLabel("BBMP")).toBe("Source: BBMP Sahaaya");
  });
  it("credits NammaKasa", () => {
    expect(issueSourceLabel("NAMMAKASA")).toBe("Source: NammaKasa");
  });
  it("shows nothing for an issue our users reported", () => {
    expect(issueSourceLabel(null)).toBeNull();
    expect(issueSourceLabel(undefined)).toBeNull();
  });
  it("credits a platform this app version does not know by its own name", () => {
    expect(issueSourceLabel("NEWPLATFORM")).toBe("Source: NEWPLATFORM");
  });
});
