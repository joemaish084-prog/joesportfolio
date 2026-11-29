import { describe, expect, it } from "vitest";
import { calculateSalesTargets } from "./adCalculator";

describe("calculateSalesTargets", () => {
  it("shows a revenue target when the cost to deliver a sale is unknown", () => {
    expect(calculateSalesTargets(20_000, 1_500, null)).toEqual({
      salesToMatchSpend: 14,
      revenueFromTarget: 21_000,
      breakEven: null,
    });
  });

  it("uses the amount left after delivery to find the break-even target", () => {
    expect(calculateSalesTargets(20_000, 1_500, 400).breakEven).toEqual({
      sales: 19,
      maxAdCostPerSale: 1_100,
    });
  });

  it("accepts zero delivery cost and counts whole sales accurately with cents", () => {
    expect(calculateSalesTargets(3.3, 1.1, 0).breakEven).toEqual({
      sales: 3,
      maxAdCostPerSale: 1.1,
    });
  });

  it.each([1_500, 1_600])("shows no break-even target when delivery costs KES %s", (cost) => {
    expect(calculateSalesTargets(20_000, 1_500, cost).breakEven).toBeNull();
  });
});
