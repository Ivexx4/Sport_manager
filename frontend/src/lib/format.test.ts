import { formatDate, formatDateTime, formatTime, formatMoney } from "./format";

describe("format", () => {
  describe("formatDate", () => {
    it("formats ISO date string to Portuguese format", () => {
      expect(formatDate("2024-01-15")).toBe("15 de janeiro de 2024");
    });

    it("formats date with time component", () => {
      expect(formatDate("2024-12-25T10:30:00")).toBe("25 de dezembro de 2024");
    });

    it("returns em dash for undefined", () => {
      expect(formatDate(undefined)).toBe("—");
    });

    it("returns em dash for null", () => {
      expect(formatDate(null as unknown as string)).toBe("—");
    });

    it("returns em dash for empty string", () => {
      expect(formatDate("")).toBe("—");
    });

    it("handles leap year", () => {
      expect(formatDate("2024-02-29")).toBe("29 de fevereiro de 2024");
    });

    it("handles end of year", () => {
      expect(formatDate("2024-12-31")).toBe("31 de dezembro de 2024");
    });
  });

  describe("formatDateTime", () => {
    it("formats ISO datetime string to Portuguese format with time", () => {
      expect(formatDateTime("2024-01-15T14:30:00")).toBe("15 de janeiro de 2024, 14:30");
    });

    it("handles midnight", () => {
      expect(formatDateTime("2024-06-10T00:00:00")).toBe("10 de junho de 2024, 00:00");
    });

    it("handles noon", () => {
      expect(formatDateTime("2024-06-10T12:00:00")).toBe("10 de junho de 2024, 12:00");
    });

    it("returns em dash for undefined", () => {
      expect(formatDateTime(undefined)).toBe("—");
    });

    it("returns em dash for empty string", () => {
      expect(formatDateTime("")).toBe("—");
    });
  });

  describe("formatTime", () => {
    it("formats time string to Portuguese 24h format", () => {
      expect(formatTime("14:30:00")).toBe("14:30");
    });

    it("handles midnight", () => {
      expect(formatTime("00:00:00")).toBe("00:00");
    });

    it("handles ISO datetime", () => {
      expect(formatTime("2024-01-15T09:15:00")).toBe("09:15");
    });

    it("returns em dash for undefined", () => {
      expect(formatTime(undefined)).toBe("—");
    });

    it("returns em dash for empty string", () => {
      expect(formatTime("")).toBe("—");
    });
  });

  describe("formatMoney", () => {
    it("formats cents to Euro currency in Portuguese format", () => {
      expect(formatMoney(1250)).toBe("12,50 €");
    });

    it("formats zero", () => {
      expect(formatMoney(0)).toBe("0,00 €");
    });

    it("formats large amounts", () => {
      expect(formatMoney(1234567)).toBe("12 345,67 €");
    });

    it("handles negative values", () => {
      expect(formatMoney(-500)).toBe("-5,00 €");
    });

    it("formats single cent", () => {
      expect(formatMoney(1)).toBe("0,01 €");
    });

    it("formats exact euros", () => {
      expect(formatMoney(1000)).toBe("10,00 €");
    });

    it("formats values with rounding", () => {
      expect(formatMoney(123)).toBe("1,23 €");
      expect(formatMoney(199)).toBe("1,99 €");
    });
  });
});