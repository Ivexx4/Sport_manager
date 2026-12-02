import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Seasons } from "./Seasons";
import { api, type Season, type Athlete } from "../../api";
import { useToast, ToastProvider } from "../../components";

const actualApi = jest.requireActual<typeof import("../../api")>("../../api");

jest.mock("../../components", () => {
  const actual = jest.requireActual<typeof import("../../components")>("../../components");
  return {
    ...actual,
    useToast: jest.fn(),
  };
});

describe("Seasons", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  const renderWithToast = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

  const seasonFixture = (override: Partial<Season> = {}): Season => ({
    id: "s1",
    name: "2025/2026",
    startDate: "2025-09-01",
    endDate: "2026-08-31",
    isActive: true,
    createdAt: "2025-01-01T10:00:00Z",
    updatedAt: "2025-01-01T10:00:00Z",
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

  it("loads and displays seasons", async () => {
    jest.spyOn(actualApi.api, "seasons").mockResolvedValue([seasonFixture()]);
    jest.spyOn(actualApi.api, "ageGroups").mockResolvedValue([]);

    renderWithToast(<Seasons canManage={false} />);

    // Season name appears in the select dropdown - find by the option text
    await waitFor(() => expect(screen.getByRole("option", { name: "2025/2026 · ativa" })).toBeInTheDocument());
    expect(actualApi.api.seasons).toHaveBeenCalledTimes(1);
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(actualApi.api, "seasons").mockRejectedValue(new Error("Failed"));

    renderWithToast(<Seasons canManage={false} />);

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar as épocas.")
    );
  });

  describe("actions", () => {
    it("creates a season", async () => {
      const newSeason = seasonFixture({ id: "new-season" });

      jest.spyOn(actualApi.api, "seasons").mockResolvedValue([newSeason]);
      jest.spyOn(actualApi.api, "createSeason").mockResolvedValue(newSeason);

      renderWithToast(<Seasons canManage={true} />);

      await waitFor(() => expect(screen.getByText("Nova época").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Nova época").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog", { name: "Nova época" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.input(screen.getByLabelText("Nome da época"), { target: { value: "2026/2027" } });
        fireEvent.input(screen.getByLabelText("Data de início"), { target: { value: "2026-09-01" } });
        fireEvent.input(screen.getByLabelText("Data de fim"), { target: { value: "2027-08-31" } });
        fireEvent.input(screen.getByLabelText("Data de referência"), { target: { value: "2027-01-01" } });
        screen.getByRole("button", { name: /guardar/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createSeason).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Época criada com sucesso."));
    });

    it("creates a promotion", async () => {
      const athletesResponse = { items: [athleteFixture()], page: 1, size: 100, total: 1 };

      // Set up all mocks BEFORE render so component's load() effect gets them
      jest.spyOn(actualApi.api, "seasons").mockResolvedValue([
        seasonFixture({ id: "s1", name: "2025/2026", isActive: true }),
        seasonFixture({ id: "s2", name: "2026/2027", isActive: false }),
      ]);
      jest.spyOn(actualApi.api, "ageGroups").mockResolvedValue([{ id: "ag1", name: "Sub-19", minAge: 16, maxAge: 19, isActive: true }]);
      jest.spyOn(actualApi.api, "athletes").mockResolvedValue(athletesResponse);
      jest
        .spyOn(actualApi.api, "promotions")
        .mockResolvedValue([{ id: "p1", seasonFromId: "s1", seasonToId: "s2", ageGroupId: "ag1", athleteName: "Atleta Teste", ageGroupName: "Sub-19", ageGroupCode: "Sub-19", status: "ACTIVE", reason: "" }]);
      jest.spyOn(actualApi.api, "grantPromotion").mockResolvedValue({ id: "p1" } as any);

      renderWithToast(<Seasons canManage={true} />);

      await waitFor(() => expect(screen.getByText("Nova autorização").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Nova autorização").closest("button")?.click();
      });

      // Wait for athletes to be loaded asynchronously before querying by name
      await waitFor(() => expect(screen.getByRole("dialog", { name: /nova autorizaç[ãa]o de escal[ãa]o/i })).toBeInTheDocument());
      // Athletes are loaded asynchronously into the select - wait for the option to appear
      await waitFor(() => expect(screen.getByRole("option", { name: "Atleta Teste" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.change(screen.getByLabelText("Atleta"), { target: { value: "a1" } });
        fireEvent.change(screen.getByRole("combobox", { name: /^Escalão autorizado/i }), { target: { value: "ag1" } });
        screen.getByRole("button", { name: /autorizar/i }).click();
      });

      await waitFor(() => expect(actualApi.api.grantPromotion).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Autorização concedida."));
    });
  });
});
