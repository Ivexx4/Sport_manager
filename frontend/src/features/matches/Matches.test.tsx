import { render, screen, waitFor } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Matches } from "./Matches";
import { api } from "../../api";
import { useToast } from "../../components";

jest.mock("../../components", () => ({
  ...jest.requireActual("../../components"),
  useToast: jest.fn(),
}));

describe("Matches", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  it("loads and displays matches", async () => {
    const data = [{ id: "m1", matchDate: "2026-01-01T10:00:00Z", teamId: "t1", opponent: "Op", isHome: true }];
    const teams = [{ id: "t1", name: "Equipa A" }];
    jest.spyOn(api, "matches").mockResolvedValue(data as any);
    jest.spyOn(api, "teams").mockResolvedValue(teams as any);

    render(<Matches canManage={false} />);

    await waitFor(() => expect(screen.getByText(text => text.includes("Equipa A"))).toBeInTheDocument());
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(api, "matches").mockRejectedValue(new Error("Failed"));
    jest.spyOn(api, "teams").mockResolvedValue([]);

    render(<Matches canManage={false} />);

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar os jogos."));
  });
});
