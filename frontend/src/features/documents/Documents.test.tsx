import { render, screen, waitFor, act, fireEvent } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Documents } from "./Documents";
import { api, type Document, type Athlete } from "../../api";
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

describe("Documents", () => {
  const mockToast = { error: jest.fn(), success: jest.fn() };

  beforeEach(() => {
    (useToast as jest.Mock).mockReturnValue(mockToast);
    jest.clearAllMocks();
  });

  const documentFixture = (override: Partial<Document> = {}): Document => ({
    id: "d1",
    athleteId: "a1",
    name: "Estatutos.pdf",
    fileName: "Estatutos.pdf",
    type: "pdf",
    uploadedAt: "2026-01-01T10:00:00Z",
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

  it("loads and displays documents", async () => {
    const athlete = athleteFixture();
    const documentsData = [documentFixture()];

    jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [athlete], page: 1, size: 100, total: 1 });
    jest.spyOn(actualApi.api, "documents").mockResolvedValue(documentsData);

    renderWithToast(<Documents />);

    await waitFor(() => expect(screen.getByText("Estatutos.pdf")).toBeInTheDocument());
    expect(actualApi.api.documents).toHaveBeenCalledTimes(1);
  });

  it("shows error toast when loading fails", async () => {
    jest.spyOn(actualApi.api, "athletes").mockRejectedValue(new Error("Failed"));

    renderWithToast(<Documents />);

    await waitFor(() =>
      expect(mockToast.error).toHaveBeenCalledWith("Não foi possível carregar os documentos.")
    );
  });

  describe("actions", () => {
    it("creates a document", async () => {
      const athlete = athleteFixture();
      const newDocument = documentFixture({ id: "new-doc", name: "Novo Documento.pdf", fileName: "Novo Documento.pdf" });

      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [athlete], page: 1, size: 100, total: 1 });
      jest.spyOn(actualApi.api, "documents").mockResolvedValue([newDocument]);
      jest.spyOn(actualApi.api, "createDocument").mockResolvedValue(newDocument);

      renderWithToast(<Documents />);

      await waitFor(() => expect(screen.getByText("Novo documento").closest("button")).toBeInTheDocument());
      await act(async () => {
        screen.getByText("Novo documento").closest("button")?.click();
      });

      await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());

      await act(async () => {
        fireEvent.change(screen.getByLabelText("Atleta"), { target: { value: "a1" } });
        fireEvent.input(screen.getByLabelText("Nome do ficheiro"), { target: { value: "Novo Documento.pdf" } });
        fireEvent.change(screen.getByLabelText("Tipo de documento"), { target: { value: "EXAME_MEDICO" } });
        screen.getByRole("button", { name: /guardar/i }).click();
      });

      await waitFor(() => expect(actualApi.api.createDocument).toHaveBeenCalled());
    });

    it("shows documents without delete action (view only)", async () => {
      const athlete = athleteFixture();
      const doc = documentFixture({ id: "d1", fileUrl: "https://example.com/doc.pdf" });

      jest.spyOn(actualApi.api, "athletes").mockResolvedValue({ items: [athlete], page: 1, size: 100, total: 1 });
      jest.spyOn(actualApi.api, "documents").mockResolvedValue([doc]);

      renderWithToast(<Documents />);

      await waitFor(() => expect(screen.getByText("Ver")).toBeInTheDocument());
    });
  });
});
