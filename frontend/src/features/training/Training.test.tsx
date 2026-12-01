import { render, screen, waitFor } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Training } from "./Training";
import { api } from "../../api";
import { useToast } from "../../components";

jest.mock("../../components", () => ({
  ...jest.requireActual("../../components"),
  useToast: jest.fn(),
}));

describe("Training", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  it("loads and displays training sessions", async () => {
    const data = [{ id: "tr1", startTime: "2026-01-01T10:00:00Z", endTime: "2026-01-01T12:00:00Z", teamId: "t1" }];
    const teams = [{ id: "t1", name: "Equipa A" }];
    jest.spyOn(api, "trainingSessions").mockResolvedValue(data as any);
    jest.spyOn(api, "teams").mockResolvedValue(teams as any);

    render(<Training canManage={false} />);

    await waitFor(() => expect(screen.getByText("Equipa A")).toBeInTheDocument());
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(api, "trainingSessions").mockRejectedValue(new Error("Failed"));
    jest.spyOn(api, "teams").mockResolvedValue([]);

    render(<Training canManage={false} />);

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar o calendário de treinos."));
  });
});
