import { render, screen, waitFor } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Teams } from "./Teams";
import { api } from "../../api";
import { useToast } from "../../components";

jest.mock("../../components", () => ({
  ...jest.requireActual("../../components"),
  useToast: jest.fn(),
}));

describe("Teams", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  it("loads and displays teams", async () => {
    const data = [{ id: "t1", name: "Equipa A", status: "ACTIVE" }];
    jest.spyOn(api, "teams").mockResolvedValue(data as any);
    jest.spyOn(api, "seasons").mockResolvedValue([]);
    jest.spyOn(api, "ageGroups").mockResolvedValue([]);

    render(<Teams canManage={false} />);

    await waitFor(() => expect(screen.getByText("Equipa A")).toBeInTheDocument());
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(api, "teams").mockRejectedValue(new Error("Failed"));
    jest.spyOn(api, "seasons").mockResolvedValue([]);
    jest.spyOn(api, "ageGroups").mockResolvedValue([]);

    render(<Teams canManage={false} />);

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar as equipas."));
  });
});
