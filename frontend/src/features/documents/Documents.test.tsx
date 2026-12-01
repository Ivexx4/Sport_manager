import { render, screen, waitFor } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Documents } from "./Documents";
import { api } from "../../api";
import { useToast } from "../../components";

jest.mock("../../components", () => ({
  ...jest.requireActual("../../components"),
  useToast: jest.fn(),
}));

describe("Documents", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  it("loads and displays documents", async () => {
    const athlete = { id: "a1", fullName: "Atleta Teste", status: "ACTIVE" };
    const data = [{ id: "d1", athleteId: "a1", name: "Estatutos.pdf", fileName: "Estatutos.pdf", type: "pdf" }];

    jest.spyOn(api, "athletes").mockResolvedValue({ items: [athlete] } as any);
    const spy = jest.spyOn(api, "documents").mockResolvedValue(data as any);

    render(<Documents />);

    await waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    expect(screen.getByText("Estatutos.pdf")).toBeInTheDocument();
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(api, "athletes").mockRejectedValue(new Error("Failed"));

    render(<Documents />);

    await waitFor(() => expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar os documentos."));
  });
});
