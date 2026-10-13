import { describe, expect, it } from "vitest";
import { formatCurrency, formatDate } from "../utils/format";

describe("formatCurrency", () => {
  it("formats rupees with Indian digit grouping", () => {
    expect(formatCurrency(100000)).toBe("₹1,00,000.00");
    expect(formatCurrency(1234567.5)).toBe("₹12,34,567.50");
  });

  it("keeps at most two decimals", () => {
    expect(formatCurrency(10.256)).toBe("₹10.26");
  });

  it("treats empty and invalid values as zero", () => {
    expect(formatCurrency(undefined)).toBe("₹0.00");
    expect(formatCurrency(null)).toBe("₹0.00");
    expect(formatCurrency("")).toBe("₹0.00");
  });

  it("accepts numeric strings", () => {
    expect(formatCurrency("2500")).toBe("₹2,500.00");
  });

  it("formats negative balances", () => {
    expect(formatCurrency(-50)).toMatch(/-₹50\.00/);
  });
});

describe("formatDate", () => {
  it("shows a placeholder when there is no date", () => {
    expect(formatDate("")).toBe("Not scheduled");
    expect(formatDate(null)).toBe("Not scheduled");
    expect(formatDate(undefined)).toBe("Not scheduled");
  });

  it("formats an ISO date with day, month and year", () => {
    const text = formatDate("2026-03-05T10:30:00");
    expect(text).toMatch(/5/);
    expect(text).toMatch(/Mar/);
    expect(text).toMatch(/2026/);
  });
});
