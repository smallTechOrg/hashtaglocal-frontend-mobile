/** A bulletin push tapped after travelling opens the bulletin of where the user is now. */
import { bulletinForPush } from "@/utils/bulletinForPush";

let mockHere: { hashtag: string; moved: boolean } | null;
let mockBulletins: Record<string, { id: number; hashtag: string }>;

jest.mock("@/utils/useFollowPhysicalLocality", () => ({
  checkPhysicalLocality: jest.fn(async () => mockHere),
}));
jest.mock("@/api/bulletin", () => ({
  fetchBulletin: jest.fn(async (tag: string) => mockBulletins[tag] ?? null),
  fetchBulletinForLocality: jest.fn(async () => mockBulletins.ahmedabad ?? null),
}));

beforeEach(() => {
  mockHere = { hashtag: "jaipur", moved: true };
  mockBulletins = {
    ahmedabad: { id: 1, hashtag: "#Ahmedabad" },
    jaipur: { id: 2, hashtag: "#Jaipur" },
  };
});

const tap = () => bulletinForPush({ localityId: "7" }, "india");

it("opens the bulletin of the locality the user is now in", async () => {
  expect(await tap()).toEqual({ bulletin: mockBulletins.jaipur, hashtag: "jaipur" });
});

it("opens the push's bulletin when the user is still there", async () => {
  mockHere = { hashtag: "ahmedabad", moved: false };
  expect(await tap()).toEqual({ bulletin: mockBulletins.ahmedabad, hashtag: "ahmedabad" });
});

it("opens the push's bulletin when the location can't be found", async () => {
  mockHere = null;
  expect(await tap()).toEqual({ bulletin: mockBulletins.ahmedabad, hashtag: "ahmedabad" });
});

it("opens the push's bulletin when the current locality has none yet", async () => {
  delete mockBulletins.jaipur;
  expect(await tap()).toEqual({ bulletin: mockBulletins.ahmedabad, hashtag: "ahmedabad" });
});
