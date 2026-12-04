import { campaignCount } from "@/pages/project/campaignCount.js";

describe("the number of campaigns in the total row", () => {
  it.each([
    [1, "1 кампания"],
    [3, "3 кампании"],
    [5, "5 кампаний"],
    [21, "21 кампания"],
  ])("reads %i as «%s»", (count, words) => {
    expect(campaignCount(count)).toBe(words);
  });
});
