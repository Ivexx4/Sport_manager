import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Athletes } from "./Athletes";
import { api, type Athlete } from "../../api";
import { ToastProvider } from "../../components";
import { jest } from '@jest/globals';

const mockAthletes: Athlete[] = [
  { id: "a-1", fullName: "João Silva", birthDate: "2000-05-15", gender: "M", email: "joao@test.com", phone: "912345678", licenseNumber: "L12345", status: "ACTIVE", userId: "u-1", createdAt: "2024-01-01", updatedAt: "2024-01-01" },
  { id: "a-2", fullName: "Maria Santos", birthDate: "2001-08-22", gender: "F", email: "maria@test.com", phone: "923456789", licenseNumber: "L12346", status: "ACTIVE", userId: "u-2", createdAt: "2024-01-02", updatedAt: "2024-01-02" },
  { id: "a-3", fullName: "Pedro Costa", birthDate: "1999-11-30", gender: "M", email: "", phone: "", licenseNumber: "", status: "INACTIVE", createdAt: "2024-01-03", updatedAt: "2024-01-03" },
];

function setupMockApi(athletes = mockAthletes, total = athletes.length) {
  jest.spyOn(api, "athletes").mockResolvedValue({ items: athletes, page: 0, size: 100, total });
  jest.spyOn(api, "createAthlete").mockResolvedValue({ ...mockAthletes[0], id: "new-id" });
  jest.spyOn(api, "updateAthlete").mockResolvedValue(mockAthletes[0]);
  jest.spyOn(api, "deleteAthlete").mockResolvedValue(undefined);
  jest.spyOn(api, "importAthletes").mockResolvedValue({ imported: 5 });
}

function renderAthletes() {
  return render(<ToastProvider><Athletes /></ToastProvider>);
}

describe("Athletes", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupMockApi();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe("loading state", () => {
    it("shows loading indicator initially", () => {
      renderAthletes();
      expect(screen.getByText("A carregar...")).toBeInTheDocument();
    });

    it("shows table after loading", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("Atletas")).toBeInTheDocument();
      });
    });
  });

  describe("empty state", () => {
    it("shows empty message when no athletes", async () => {
      setupMockApi([], 0);
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("Ainda não há atletas")).toBeInTheDocument();
      });
    });
  });

  describe("athlete list", () => {
    it("renders all athletes", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("João Silva")).toBeInTheDocument();
        expect(screen.getByText("Maria Santos")).toBeInTheDocument();
        expect(screen.getByText("Pedro Costa")).toBeInTheDocument();
      });
    });

    it("shows formatted birth dates", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("15 de maio de 2000")).toBeInTheDocument();
        expect(screen.getByText("22 de agosto de 2001")).toBeInTheDocument();
        expect(screen.getByText("30 de novembro de 1999")).toBeInTheDocument();
      });
    });

    it("shows license numbers", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("L12345")).toBeInTheDocument();
        expect(screen.getByText("L12346")).toBeInTheDocument();
        expect(screen.getByText("—")).toBeInTheDocument(); // empty license for Pedro
      });
    });

    it("shows active status as green tag", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getAllByText("Ativo")).toHaveLength(2);
      });
    });

    it("shows inactive status as gray tag", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("Inativo")).toBeInTheDocument();
      });
    });

    it("shows email or 'Sem email'", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("joao@test.com")).toBeInTheDocument();
        expect(screen.getByText("maria@test.com")).toBeInTheDocument();
        expect(screen.getByText("Sem email")).toBeInTheDocument();
      });
    });

    it("shows initials avatar", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("JS")).toBeInTheDocument(); // João Silva
        expect(screen.getByText("MS")).toBeInTheDocument(); // Maria Santos
        expect(screen.getByText("PC")).toBeInTheDocument(); // Pedro Costa
      });
    });

    it("shows edit button for each athlete", async () => {
      renderAthletes();
      await waitFor(() => {
        expect(screen.getAllByRole("button", { name: /editar/i })).toHaveLength(3);
      });
    });
  });

  describe("search", () => {
    it("filters athletes by name", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.change(screen.getByPlaceholderText(/pesquisar por nome/i), { target: { value: "João" } });
      });
      await waitFor(() => {
        expect(api.athletes).toHaveBeenCalledWith(expect.objectContaining({ q: "João" }));
      });
    });

    it("debounces search", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.change(screen.getByPlaceholderText(/pesquisar por nome/i), { target: { value: "Jo" } });
        fireEvent.change(screen.getByPlaceholderText(/pesquisar por nome/i), { target: { value: "Joa" } });
        fireEvent.change(screen.getByPlaceholderText(/pesquisar por nome/i), { target: { value: "João" } });
      });
      // Wait for debounce
      await jest.advanceTimersByTimeAsync(300);
      // Should only call once with final value
      expect(api.athletes).toHaveBeenCalledTimes(1);
      expect(api.athletes).toHaveBeenCalledWith(expect.objectContaining({ q: "João" }));
    });
  });

  describe("create athlete modal", () => {
    it("opens create modal on button click", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo atleta/i }));
      });
      expect(screen.getByRole("heading", { name: "Novo atleta" })).toBeInTheDocument();
    });

    it("shows all required fields", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo atleta/i }));
      });
      await waitFor(() => {
        expect(screen.getByLabelText(/nome completo/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/data de nascimento/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/género/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/nº de licença/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
        expect(screen.getByLabelText(/telefone/i)).toBeInTheDocument();
      });
    });

    it("defaults gender to Feminino", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo atleta/i }));
      });
      await waitFor(() => {
        expect(screen.getByLabelText(/género/i)).toHaveValue("F");
      });
    });

    it("submits form with status ACTIVE", async () => {
      window.confirm = jest.fn(() => true);
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo atleta/i }));
      });
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/nome completo/i), { target: { value: "Novo Atleta" } });
        fireEvent.change(screen.getByLabelText(/data de nascimento/i), { target: { value: "2005-01-01" } });
        fireEvent.click(screen.getByRole("button", { name: /guardar/i }));
      });
      expect(api.createAthlete).toHaveBeenCalledWith(expect.objectContaining({
        fullName: "Novo Atleta",
        status: "ACTIVE"
      }));
    });
  });

  describe("edit athlete modal", () => {
    it("opens edit modal on edit button click", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getAllByRole("button", { name: /editar/i })[0]);
      });
      expect(screen.getByText(/editar atleta: joão silva/i)).toBeInTheDocument();
    });

    it("pre-fills form with athlete data", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getAllByRole("button", { name: /editar/i })[0]);
      });
      await waitFor(() => {
        expect(screen.getByLabelText(/nome completo/i)).toHaveValue("João Silva");
        expect(screen.getByLabelText(/data de nascimento/i)).toHaveValue("2000-05-15");
        expect(screen.getByLabelText(/género/i)).toHaveValue("M");
        expect(screen.getByLabelText(/nº de licença/i)).toHaveValue("L12345");
        expect(screen.getByLabelText(/email/i)).toHaveValue("joao@test.com");
        expect(screen.getByLabelText(/telefone/i)).toHaveValue("912345678");
      });
    });

    it("submits updated data", async () => {
      window.confirm = jest.fn(() => true);
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getAllByRole("button", { name: /editar/i })[0]);
      });
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText(/nome completo/i), { target: { value: "João Silva Atualizado" } });
        fireEvent.click(screen.getByRole("button", { name: /guardar alterações/i }));
      });
      expect(api.updateAthlete).toHaveBeenCalledWith("a-1", expect.objectContaining({
        fullName: "João Silva Atualizado",
        status: "ACTIVE"
      }));
    });
  });

  describe("delete athlete", () => {
    it("opens details modal on row click", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByText("João Silva").closest("tr")!);
      });
      expect(screen.getByRole("heading", { name: "João Silva" })).toBeInTheDocument(); // modal title
    });

    it("confirms before deleting", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByText("João Silva").closest("tr")!);
      });
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /remover atleta/i }));
      });
      expect(window.confirm).toHaveBeenCalledWith("Remover João Silva? Esta ação anonimiza os dados do atleta.");
    });

    it("calls api.deleteAthlete on confirm", async () => {
      window.confirm = jest.fn(() => true);
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByText("João Silva").closest("tr")!);
      });
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /remover atleta/i }));
      });
      expect(api.deleteAthlete).toHaveBeenCalledWith("a-1");
    });
  });

  describe("import modal", () => {
    it("opens import modal on button click", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /importar csv/i }));
      });
      expect(screen.getByText("Importar atletas")).toBeInTheDocument();
    });

    it("shows file input", async () => {
      const { container } = renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /importar csv/i }));
      });
      await waitFor(() => {
        expect(container.querySelector('input[type="file"]')).toBeInTheDocument();
      });
    });

    it("disables import button without file", async () => {
      renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /importar csv/i }));
      });
      await waitFor(() => {
        expect(screen.getByRole("button", { name: "Importar" })).toBeDisabled();
      });
    });

    it("enables import button with file", async () => {
      const { container } = renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /importar csv/i }));
      });
      await waitFor(() => {
        const file = new File(["name,birthDate"], "test.csv", { type: "text/csv" });
        fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
        expect(screen.getByRole("button", { name: "Importar" })).not.toBeDisabled();
      });
    });

    it("calls api.importAthletes on submit", async () => {
      window.confirm = jest.fn(() => true);
      const file = new File(["name,birthDate"], "test.csv", { type: "text/csv" });
      const { container } = renderAthletes();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /importar csv/i }));
      });
      await waitFor(() => {
        fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
        fireEvent.click(screen.getByRole("button", { name: "Importar" }));
      });
      expect(api.importAthletes).toHaveBeenCalledWith(file);
    });
  });

  describe("error handling", () => {
    it("shows error toast when loading fails", async () => {
      jest.spyOn(api, "athletes").mockRejectedValue(new Error("Falha na rede"));
      renderAthletes();
      await waitFor(() => {
        expect(screen.getByText("Não foi possível carregar os atletas.")).toBeInTheDocument();
      });
    });
  });
});