import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Training } from "./Training";
import { api, type TrainingSession, type Team, type Athlete } from "../../api";
import { useToast, ToastProvider } from "../../components";

const actualApi = jest.requireActual<typeof import("../../api")>("../../api");

jest.mock("../../components", () => {
  const actual = jest.requireActual<typeof import("../../components")>("../../components");
  return {
    ...actual,
    useToast: jest.fn(),
  };
});

describe("Training", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  const renderWithToast = (ui: React.ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);

  const teamFixture = (override: Partial<Team> = {}): Team => ({
    id: "t1",
    name: "Equipa A",
    category: "Senior",
    gender: "M",
    status: "ACTIVE",
    ...override,
  });

  const trainingFixture = (override: Partial<TrainingSession> = {}): TrainingSession => ({
    id: "tr1",
    teamId: "t1",
    startTime: "2026-01-01T10:00:00Z",
    endTime: "2026-01-01T11:30:00Z",
    notes: "Treino padrão",
    ...override,
  });

  it("loads and displays training sessions", async () => {
    const teamsData = [teamFixture()];
    const trainingsData = [trainingFixture()];

    jest.spyOn(actualApi.api, "teams").mockResolvedValue(teamsData);
    jest.spyOn(actualApi.api, "trainingSessions").mockResolvedValue(trainingsData);

    renderWithToast(<Training canManage={false} />);

    await waitFor(() => expect(screen.getByText("Equipa A")).toBeInTheDocument());
    expect(actualApi.api.trainingSessions).toHaveBeenCalledTimes(1);
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(actualApi.api, "teams").mockResolvedValue([]);
    jest.spyOn(actualApi.api, "trainingSessions").mockRejectedValue(new Error("Failed"));

    renderWithToast(<Training canManage={false} />);

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar o calendário de treinos.")
    );
  });

  describe("actions", () => {
    it("creates a training session", async () => {
      const team = teamFixture();
      const newTraining = trainingFixture({ id: "new-tr", startTime: "2026-02-01T10:00:00Z", endTime: "2026-02-01T12:00:00Z" });

      jest.spyOn(actualApi.api, "teams").mockResolvedValue([team]);
      jest.spyOn(actualApi.api, "trainingSessions").mockResolvedValue([newTraining]);
      jest.spyOn(actualApi.api, "createTrainingSession").mockResolvedValue(newTraining);

      renderWithToast(<Training canManage={true} />);

      await waitFor(() => expect(screen.getByText("Novo treino").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Novo treino").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());

      await act(async () => {
        fireEvent.change(screen.getByLabelText("Equipa"), { target: { value: "t1" } });
        fireEvent.change(screen.getByLabelText("Início"), { target: { value: "2026-02-01T10:00" } });
        fireEvent.change(screen.getByLabelText("Fim"), { target: { value: "2026-02-01T12:00" } });
        screen.getByRole("button", { name: /guardar/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createTrainingSession).toHaveBeenCalled());
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Treino agendado com sucesso."));
    });

    it("marks attendance", async () => {
      const team = teamFixture();
      const training = trainingFixture({ id: "tr1" });

      jest.spyOn(actualApi.api, "teams").mockResolvedValue([team]);
      jest.spyOn(actualApi.api, "trainingSessions").mockResolvedValue([training]);
      jest.spyOn(actualApi.api, "attendance").mockResolvedValue([{ athleteId: "a1", fullName: "Atleta Teste", status: "ABSENT" }]);
      jest.spyOn(actualApi.api, "setAttendance").mockResolvedValue(undefined);

      renderWithToast(<Training canManage={true} />);

      await waitFor(() => expect(screen.getByTitle("Ver presenças")).toBeInTheDocument());
      await act(async () => {
        screen.getByTitle("Ver presenças").click();
      });

      await waitFor(() => expect(screen.getByText("Atleta Teste")).toBeInTheDocument());

      await act(async () => {
        fireEvent.change(screen.getByRole("combobox"), { target: { value: "PRESENT" } });
      });

      await waitFor(() => expect(actualApi.api.setAttendance).toHaveBeenCalledWith("tr1", "a1", "PRESENT"));
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Presença atualizada."));
    });

    it("deletes a training session", async () => {
      const team = teamFixture();
      const training = trainingFixture({ id: "tr1" });

      jest.spyOn(actualApi.api, "teams").mockResolvedValue([team]);
      jest.spyOn(actualApi.api, "trainingSessions").mockResolvedValueOnce([training]).mockResolvedValueOnce([]);
      jest.spyOn(actualApi.api, "removeAttendance").mockResolvedValue(undefined);
      window.confirm = jest.fn(() => true);

      renderWithToast(<Training canManage={true} />);

      await waitFor(() => expect(screen.getByTitle("Ver presenças")).toBeInTheDocument());
      await act(async () => {
        screen.getByTitle("Ver presenças").click();
      });

      await waitFor(() => expect(screen.getByRole("button", { name: /remover/i })).toBeInTheDocument());
      await act(async () => {
        screen.getByRole("button", { name: /remover/i }).click();
      });

      await waitFor(() => expect(actualApi.api.removeAttendance).toHaveBeenCalledWith("tr1", expect.any(String)));
      await waitFor(() => expect(mockToast.success).toHaveBeenCalledWith("Registo de presença removido."));
    });
  });
});