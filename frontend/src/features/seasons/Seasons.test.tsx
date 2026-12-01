import { render, screen, waitFor } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Seasons } from "./Seasons";
import { api } from "../../api";
import { useToast } from "../../components";

jest.mock("../../components", () => ({
  ...jest.requireActual("../../components"),
  useToast: jest.fn(),
}));

describe("Seasons", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  it("loads and displays seasons", async () => {
    const data = [{ id: "s1", name: "2026/27", isActive: true }];
    jest.spyOn(api, "seasons").mockResolvedValue(data as any);
    jest.spyOn(api, "ageGroups").mockResolvedValue([]);

    render(<Seasons canManage={false} />);

    await waitFor(() => expect(screen.getByText("2026/27")).toBeInTheDocument());
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(api, "seasons").mockRejectedValue(new Error("Failed"));
    jest.spyOn(api, "ageGroups").mockResolvedValue([]);

    render(<Seasons canManage={false} />);

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar as épocas."));
  });
});
