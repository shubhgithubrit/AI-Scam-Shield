import { riskBadge } from "./riskDisplay";

test("safe maps to green badge", () => {
  expect(riskBadge("safe")).toEqual({ label: "Safe", colorClass: "bg-green-600" });
});

test("suspicious maps to amber badge", () => {
  expect(riskBadge("suspicious")).toEqual({ label: "Suspicious", colorClass: "bg-amber-500" });
});

test("dangerous maps to red badge", () => {
  expect(riskBadge("dangerous")).toEqual({ label: "Dangerous", colorClass: "bg-red-600" });
});
