import { render, screen, waitFor } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Billing } from "./Billing";
import { api } from "../../api";
import { useToast } from "../../components";

jest.mock("../../components", () => ({
  ...jest.requireActual("../../components"),
  useToast: jest.fn(),
}));

describe("Billing", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  it("loads and displays billing information", async () => {
    const chargesData = [{ id: "b1", amountCents: 10000, status: "PAID", billingPeriod: "2026-01", dueDate: "2026-01-01" }];
    const ledgerData = [{ id: "l1", type: "INCOME", category: "Quotas", amountCents: 10000, entryDate: "2026-01-15" }];
    const feePlansData = [{ id: "p1", name: "Mensalidade", amountCents: 10000, periodicity: "MONTHLY" }];
    const athletesData = { items: [{ id: "a1", fullName: "Atleta Teste", status: "ACTIVE" }] };

    jest.spyOn(api, "charges").mockResolvedValue(chargesData as any);
    jest.spyOn(api, "ledgerEntries").mockResolvedValue(ledgerData as any);
    jest.spyOn(api, "feePlans").mockResolvedValue(feePlansData as any);
    jest.spyOn(api, "athletes").mockResolvedValue(athletesData as any);

    render(<Billing canManage={true} />);

    await waitFor(() => expect(screen.getAllByText(text => text.includes("100,00") && text.includes("€")).length).toBeGreaterThan(0));
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(api, "charges").mockRejectedValue(new Error("Failed"));

    render(<Billing canManage={false} />);

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar o financeiro."));
  });
});
