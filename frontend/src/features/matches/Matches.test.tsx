import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Matches } from "./Matches";
import { api, type Match, type Team, type CallUpView, type Athlete } from "../../api";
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

describe("Matches", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  const teamFixture = (override: Partial<Team> = {}): Team => ({
    id: "t1",
    name: "Equipa A",
    category: "Senior",
    gender: "M",
    seasonId: "s1",
    ...override,
  });

  const matchFixture = (override: Partial<Match> = {}): Match => ({
    id: "m1",
    matchDate: "2026-01-01T10:00:00Z",
    teamId: "t1",
    opponent: "Opponent",
    isHome: true,
    status: "SCHEDULED",
    ...override,
  });

  const callUpFixture = (override: Partial<CallUpView> = {}): CallUpView => ({
    id: "cu1",
    matchId: "m1",
    athleteId: "a1",
    fullName: "Atleta Teste",
    status: "CONVOKED",
    position: "GK",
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

  it("loads and displays matches", async () => {
    const teamsData = [teamFixture()];
    const matchesData = [matchFixture()];

    jest.spyOn(actualApi.api, "teams").mockResolvedValue(teamsData);
    jest.spyOn(actualApi.api, "matches").mockResolvedValue(matchesData);

    renderWithToast(<Matches canManage={false} />);

    // Team name appears inside a <p> alongside location; use a partial/text match
    await waitFor(() =>
      expect(screen.getByText((text) => text.includes("Equipa A"))).toBeInTheDocument()
    );
    expect(actualApi.api.matches).toHaveBeenCalledTimes(1);
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(actualApi.api, "teams").mockResolvedValue([]);
    jest.spyOn(actualApi.api, "matches").mockRejectedValue(new Error("Failed"));

    renderWithToast(<Matches canManage={false} />);

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar os jogos.")
    );
  });

  describe("actions", () => {
    it("creates a match", async () => {
      const team = teamFixture();
      const newMatch = matchFixture({ id: "new-match", opponent: "New Opponent", matchDate: "2026-02-01T10:00:00Z" });

      jest.spyOn(actualApi.api, "teams").mockResolvedValue([team]);
      jest.spyOn(actualApi.api, "matches").mockResolvedValue([newMatch]);
      jest.spyOn(actualApi.api, "createMatch").mockResolvedValue(newMatch);

      renderWithToast(<Matches canManage={true} />);

      await waitFor(() => expect(screen.getByText("Novo jogo").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Novo jogo").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog", { name: "Novo jogo" })).toBeInTheDocument());

      await act(async () => {
        fireEvent.change(screen.getByLabelText("Equipa"), { target: { value: "t1" } });
        fireEvent.input(screen.getByLabelText("Adversário"), { target: { value: "New Opponent" } });
        fireEvent.input(screen.getByLabelText("Data e hora"), { target: { value: "2026-02-01T10:00" } });
        fireEvent.change(screen.getByLabelText("Jogo"), { target: { value: "true" } });
        screen.getByRole("button", { name: /guardar/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createMatch).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Jogo criado com sucesso."));
    });

    it("views call-ups for a match", async () => {
      const team = teamFixture();
      const match = matchFixture({ id: "m1" });
      const callUps = [callUpFixture()];

      jest.spyOn(actualApi.api, "teams").mockResolvedValue([team]);
      jest.spyOn(actualApi.api, "matches").mockResolvedValue([match]);
      jest.spyOn(actualApi.api, "callUps").mockResolvedValue(callUps);

      renderWithToast(<Matches canManage={true} />);

      await waitFor(() => expect(screen.getByTitle("Ver convocatória")).toBeInTheDocument());
      await act(async () => {
        screen.getByTitle("Ver convocatória").click();
      });

      await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
      await waitFor(() => expect(screen.getByText("Atleta Teste")).toBeInTheDocument());
    });
  });
});
