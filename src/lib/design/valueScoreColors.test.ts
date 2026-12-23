import { describe, expect, it } from "vitest";
import { getProjectedValueColorClasses } from "@/lib/design/valueScoreColors";

// Colored by projected points per week rather than the rest-of-season total, because the total
// shrinks as the season runs out (a stud is worth ~85 with 3 weeks left and ~400 in September)
// while points per week means the same thing in any week.
describe("getProjectedValueColorClasses", () => {
  it("returns green classes for a starter-level weekly projection", () => {
    expect(getProjectedValueColorClasses(22).text).toContain("green");
  });

  it("returns yellow classes for a middling weekly projection", () => {
    expect(getProjectedValueColorClasses(11).text).toContain("yellow");
  });

  it("returns red classes for a low weekly projection", () => {
    expect(getProjectedValueColorClasses(4).text).toContain("red");
  });

  it("treats the high/medium boundary (15 points per week) as high", () => {
    expect(getProjectedValueColorClasses(15).text).toContain("green");
  });

  it("treats the medium/low boundary (8 points per week) as medium", () => {
    expect(getProjectedValueColorClasses(8).text).toContain("yellow");
  });
});
