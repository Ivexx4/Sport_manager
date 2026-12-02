import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Teams } from "./Teams";
import { api, type Team, type Season, type AgeGroup, type Athlete } from "../../api";
import { useToast, ToastProvider } from "../../components";

const actualApi = jest.requireActual<typeof import("../../api")>("../../api");

jest.mock("../../components", () => {
  const actual = jest.requireActual<typeof import("../../components")>("../../components");
  return {
    ...actual,
    useToast: jest.fn(),
  };
});

describe("Teams", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  const renderWithToast = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

  const teamFixture = (override: Partial<Team> = {}): Team => ({
    id: "t1",
    name: "Equipa A",
    status: "ACTIVE",
    ...override,
  });

  const seasonFixture = (override: Partial<Season> = {}): Season => ({
    id: "s1",
    name: "2025/2026",
    isActive: true,
    ...override,
  });

  const ageGroupFixture = (override: Partial<AgeGroup> = {}): AgeGroup => ({
    id: "ag1",
    name: "Sub-19",
    minAge: 16,
    maxAge: 19,
    isActive: true,
    ...override,
  });

  it("loads and displays teams", async () => {
    const teamsData = [teamFixture()];
    const seasonsData = [seasonFixture()];
    const ageGroupsData = [ageGroupFixture()];

    jest.spyOn(actualApi.api, "teams").mockResolvedValue(teamsData);
    jest.spyOn(actualApi.api, "seasons").mockResolvedValue(seasonsData);
    jest.spyOn(actualApi.api, "ageGroups").mockResolvedValue(ageGroupsData);

    renderWithToast(<Teams canManage={false} />);

    await waitFor(() => expect(screen.getByText("Equipa A")).toBeInTheDocument());
    expect(actualApi.api.teams).toHaveBeenCalledTimes(1);
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(actualApi.api, "teams").mockRejectedValue(new Error("Failed"));
    jest.spyOn(actualApi.api, "seasons").mockResolvedValue([]);
    jest.spyOn(actualApi.api, "ageGroups").mockResolvedValue([]);

    renderWithToast(<Teams canManage={false} />);

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar as equipas.")
    );
  });

  describe("actions", () => {
    it("creates a team", async () => {
      const season = seasonFixture();
      const ageGroup = ageGroupFixture();
      const newTeam = teamFixture({ id: "new-team", name: "Nova Equipa", seasonId: "s1", ageGroupId: "ag1" });

      jest.spyOn(actualApi.api, "teams").mockResolvedValue([newTeam]);
      jest.spyOn(actualApi.api, "seasons").mockResolvedValue([season]);
      jest.spyOn(actualApi.api, "ageGroups").mockResolvedValue([ageGroup]);
      jest.spyOn(actualApi.api, "createTeam").mockResolvedValue(newTeam);

      renderWithToast(<Teams canManage={true} />);

      // Wait for all API calls to resolve so seasons and ageGroups are populated
      await waitFor(() => expect(actualApi.api.seasons).toHaveBeenCalled());
      await waitFor(() => expect(actualApi.api.ageGroups).toHaveBeenCalled());
      await waitFor(() => expect(screen.getByText("Nova equipa").closest("button")).toBeInTheDocument());

      await act(async () => {
        screen.getByText("Nova equipa").closest("button")?.click();
      });

      // Wait for the modal dialog with the form fields
      await waitFor(() => expect(screen.getByRole("dialog", { name: "Nova equipa" })).toBeInTheDocument());
      await waitFor(() => expect(screen.getByLabelText("Nome da equipa")).toBeInTheDocument());

      await act(async () => {
        fireEvent.input(screen.getByLabelText("Nome da equipa"), { target: { value: "Nova Equipa" } });
        fireEvent.change(screen.getByLabelText("Época"), { target: { value: "s1" } });
        // Label wraps both select and field-help text; use regex prefix match
        fireEvent.change(screen.getByLabelText(/^Escalão/i), { target: { value: "ag1" } });
        screen.getByRole("button", { name: /guardar/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createTeam).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Equipa criada com sucesso."));
    });

    it("shows teams without edit action (view only)", async () => {
      const teamsData = [teamFixture()];
      const seasonsData: Season[] = [];
      const ageGroupsData: AgeGroup[] = [];

      jest.spyOn(actualApi.api, "teams").mockResolvedValue(teamsData);
      jest.spyOn(actualApi.api, "seasons").mockResolvedValue(seasonsData);
      jest.spyOn(actualApi.api, "ageGroups").mockResolvedValue(ageGroupsData);

      renderWithToast(<Teams canManage={false} />);

      await waitFor(() => expect(screen.getByText("Equipa A")).toBeInTheDocument());
      expect(screen.queryByRole("button", { name: /guardar/i })).not.toBeInTheDocument();
    });
  });
});
