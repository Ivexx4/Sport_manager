import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Billing } from "./Billing";
import { api, type Charge, type FeePlan, type LedgerEntry, type Athlete } from "../../api";
import { useToast, ToastProvider } from "../../components";

const actualApi = jest.requireActual<typeof import("../../api")>("../../api");

jest.mock("../../components", () => {
  const actual = jest.requireActual<typeof import("../../components")>("../../components");
  return {
    ...actual,
    useToast: jest.fn(),
  };
});

const renderWithToast = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

describe("Billing", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  const chargeFixture = (override: Partial<Charge> = {}): Charge => ({
    id: "b1",
    athleteId: "a1",
    feePlanId: "p1",
    amountCents: 10000,
    dueDate: "2026-01-01",
    status: "PAID",
    billingPeriod: "2026-01",
    ...override,
  });

  const feePlanFixture = (override: Partial<FeePlan> = {}): FeePlan => ({
    id: "p1",
    name: "Mensalidade",
    amountCents: 10000,
    periodicity: "MONTHLY",
    ...override,
  });

  const ledgerFixture = (override: Partial<LedgerEntry> = {}): LedgerEntry => ({
    id: "l1",
    type: "INCOME",
    category: "Quotas",
    amountCents: 10000,
    entryDate: "2026-01-15",
    ...override,
  });

  const athleteFixture = (override: Partial<Athlete> = {}): Athlete => ({
    id: "a1",
    fullName: "Atleta Teste",
    birthDate: "2010-01-01",
    gender: "M",
    status: "ACTIVE",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...override,
  });

  it("loads and displays billing information", async () => {
    const chargesData = [chargeFixture()];
    const ledgerData = [ledgerFixture()];
    const feePlansData = [feePlanFixture()];
    const athletesData = { items: [athleteFixture()], page: 1, size: 100, total: 1 };

    jest.spyOn(actualApi.api, "charges").mockResolvedValue(chargesData);
    jest.spyOn(actualApi.api, "ledgerEntries").mockResolvedValue(ledgerData);
    jest.spyOn(actualApi.api, "feePlans").mockResolvedValue(feePlansData);
    jest.spyOn(actualApi.api, "athletes").mockResolvedValue(athletesData);

    renderWithToast(<Billing canManage={true} />);

    await waitFor(() =>
      expect(screen.getAllByText((text) => text.includes("100,00") && text.includes("€")).length).toBeGreaterThan(0)
    );
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(actualApi.api, "charges").mockRejectedValue(new Error("Failed"));

    renderWithToast(<Billing canManage={false} />);

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar o financeiro.")
    );
  });

  describe("actions", () => {
    it("creates a fee plan", async () => {
      const newPlan = feePlanFixture({ id: "new-plan", name: "Novo Plano" });
      jest.spyOn(actualApi.api, "charges").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "ledgerEntries").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "feePlans").mockResolvedValue([newPlan]);
      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [], page: 1, size: 100, total: 0 });
      jest.spyOn(actualApi.api, "createFeePlan").mockResolvedValue(newPlan);

      renderWithToast(<Billing canManage={true} />);

      await waitFor(() => expect(screen.getByText("Novo plano").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Novo plano").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog", { name: "Novo plano ou taxa" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.input(screen.getByLabelText("Nome"), { target: { value: "Novo Plano" } });
        fireEvent.input(screen.getByLabelText("Valor (€)"), { target: { value: "50" } });
        fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "MONTHLY" } });
        screen.getByRole("button", { name: /guardar/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createFeePlan).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Plano de quotas criado."));
    });

    it("creates a charge", async () => {
      const plan = feePlanFixture({ id: "p1", periodicity: "ONE_TIME", amountCents: 5000 });
      const athlete = athleteFixture({ id: "a1" });
      const newCharge = chargeFixture({ id: "new-charge", amountCents: 5000, feePlanId: "p1", status: "PENDING", billingPeriod: "2026-02" });

      jest.spyOn(actualApi.api, "charges").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "ledgerEntries").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "feePlans").mockResolvedValue([plan]);
      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [athlete], page: 1, size: 100, total: 1 });
      jest.spyOn(actualApi.api, "createCharge").mockResolvedValue(newCharge);

      renderWithToast(<Billing canManage={true} />);

      await waitFor(() => expect(screen.getByText("Nova taxa").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Nova taxa").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog", { name: "Nova taxa única" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.change(screen.getByLabelText("Atleta"), { target: { value: "a1" } });
        fireEvent.change(screen.getByLabelText("Taxa"), { target: { value: "p1" } });
        fireEvent.input(screen.getByLabelText("Data de vencimento"), { target: { value: "2026-02-01" } });
        screen.getByRole("button", { name: /registar taxa/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createCharge).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Taxa registada."));
    });

    it("generates charges", async () => {
      const plan = feePlanFixture({ id: "p1", periodicity: "MONTHLY" });
      const result = { period: "2026-02", created: 5, skipped: 2 };

      jest.spyOn(actualApi.api, "charges").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "ledgerEntries").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "feePlans").mockResolvedValue([plan]);
      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [], page: 1, size: 100, total: 0 });
      jest.spyOn(actualApi.api, "generateCharges").mockResolvedValue(result);

      renderWithToast(<Billing canManage={true} />);

      await waitFor(() => expect(screen.getByText("Gerar quotas").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Gerar quotas").closest("button")?.click();
      });

      // Wait for all billing APIs to resolve so feePlans are loaded
      await waitFor(() => expect(actualApi.api.feePlans).toHaveBeenCalled());
      await waitFor(() => expect(screen.getByRole("dialog", { name: "Gerar cobranças" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.input(screen.getByLabelText(/^Período/i), { target: { value: "2026-02" } });
        screen.getByRole("button", { name: /^Gerar$/i }).click();
      });

      await waitFor(() => expect(actualApi.api.generateCharges).toHaveBeenCalledWith(
        expect.objectContaining({ period: "2026-02", feePlanId: undefined, dryRun: false })
      ));
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("5 cobranças criadas (2 já existentes)."));
    });

    it("creates a ledger entry", async () => {
      const newEntry = ledgerFixture({ id: "new-entry", type: "EXPENSE", category: "Material", amountCents: 5000 });

      jest.spyOn(actualApi.api, "charges").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "ledgerEntries").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "feePlans").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [], page: 1, size: 100, total: 0 });
      jest.spyOn(actualApi.api, "createLedgerEntry").mockResolvedValue(newEntry);

      renderWithToast(<Billing canManage={true} />);

      await waitFor(() => expect(screen.getByText("Lançamento").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Lançamento").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog", { name: "Novo lançamento" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "EXPENSE" } });
        fireEvent.input(screen.getByLabelText("Data"), { target: { value: "2026-02-01" } });
        fireEvent.input(screen.getByLabelText("Categoria"), { target: { value: "Material" } });
        fireEvent.input(screen.getByLabelText("Valor (€)"), { target: { value: "50" } });
        screen.getByRole("button", { name: /^Guardar$/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createLedgerEntry).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Lançamento registado."));
    });

    it("registers a payment", async () => {
      const charge = chargeFixture({ id: "c1", amountCents: 10000, status: "PENDING" });
      const payment = { id: "pay1", chargeId: "c1", method: "CASH", amountCents: 10000, paidAt: "2026-01-15T10:00:00Z" };

      jest.spyOn(actualApi.api, "charges").mockResolvedValue([charge]);
      jest.spyOn(actualApi.api, "ledgerEntries").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "feePlans").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [], page: 1, size: 100, total: 0 });
      jest.spyOn(actualApi.api, "createPayment").mockResolvedValue(payment);

      renderWithToast(<Billing canManage={true} />);

      await waitFor(() => expect(screen.getByText("Registar pagamento").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Registar pagamento").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog", { name: "Registar pagamento" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.input(screen.getByLabelText("Valor (€)"), { target: { value: "100" } });
        fireEvent.change(screen.getByLabelText("Método"), { target: { value: "CASH" } });
        screen.getByRole("button", { name: /^Registar$/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createPayment).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Pagamento registado."));
    });

    it("marks charge as paid", async () => {
      const charge = chargeFixture({ id: "c1", amountCents: 10000, status: "PENDING" });
      const updatedCharge = chargeFixture({ id: "c1", amountCents: 10000, status: "PAID" });

      jest.spyOn(actualApi.api, "charges").mockResolvedValueOnce([charge]).mockResolvedValueOnce([updatedCharge]);
      jest.spyOn(actualApi.api, "ledgerEntries").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "feePlans").mockResolvedValue([]);
      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [], page: 1, size: 100, total: 0 });
      jest.spyOn(actualApi.api, "updateChargeStatus").mockResolvedValue(undefined);

      renderWithToast(<Billing canManage={true} />);

      await waitFor(() => expect(screen.getByTitle("Marcar como paga")).toBeInTheDocument());
      await act(async () => {
        screen.getByTitle("Marcar como paga").click();
      });

      await waitFor(() => expect(actualApi.api.updateChargeStatus).toHaveBeenCalledWith("c1", "PAID"));
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Cobrança marcada como paga."));
    });
  });
});
