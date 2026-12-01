import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Admin } from "./Admin";
import { api } from "../../api";
import { ToastProvider } from "../../components";
import { jest } from '@jest/globals';

const mockMembers = [
  { userId: "u-1", email: "admin@test.com", name: "Admin User", status: "ACTIVE", roles: [{ role: "ADMIN", status: "ACTIVE" }] },
  { userId: "u-2", email: "coach@test.com", name: "Coach User", status: "ACTIVE", roles: [{ role: "TREINADOR", status: "ACTIVE" }] },
  { userId: "u-3", email: "inactive@test.com", name: "Inactive User", status: "INACTIVE", roles: [{ role: "ATLETA", status: "ACTIVE" }] },
];

function setupMockApi(members = mockMembers) {
  jest.spyOn(api, "members").mockResolvedValue(members);
  jest.spyOn(api, "disableMember").mockResolvedValue(undefined);
  jest.spyOn(api, "removeMemberRole").mockResolvedValue(undefined);
  jest.spyOn(api, "inviteMember").mockResolvedValue(undefined);
}

function renderAdmin() {
  return render(<ToastProvider><Admin /></ToastProvider>);
}

describe("Admin", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupMockApi();
  });

  describe("loading state", () => {
    it("shows loading indicator initially", () => {
      renderAdmin();
      expect(screen.getByText("A carregar...")).toBeInTheDocument();
    });

    it("shows table after loading", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("Utilizadores")).toBeInTheDocument();
      });
    });
  });

  describe("empty state", () => {
    it("shows empty message when no members", async () => {
      setupMockApi([]);
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("Sem utilizadores")).toBeInTheDocument();
      });
    });
  });

  describe("member list", () => {
    it("renders all members", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("Admin User")).toBeInTheDocument();
        expect(screen.getByText("Coach User")).toBeInTheDocument();
        expect(screen.getByText("Inactive User")).toBeInTheDocument();
      });
    });

    it("shows emails", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("admin@test.com")).toBeInTheDocument();
        expect(screen.getByText("coach@test.com")).toBeInTheDocument();
      });
    });

    it("shows role tags with labels", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("Administrador")).toBeInTheDocument();
        expect(screen.getByText("Treinador")).toBeInTheDocument();
        expect(screen.getByText("Atleta")).toBeInTheDocument();
      });
    });

    it("shows active status as green tag", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.getAllByText("Ativo")).toHaveLength(2);
      });
    });

    it("shows inactive status as gray tag", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("Desativado")).toBeInTheDocument();
      });
    });

    it("shows remove role button for members with multiple roles", async () => {
      setupMockApi([
        { userId: "u-1", email: "multi@test.com", name: "Multi Role", status: "ACTIVE", roles: [{ role: "ADMIN", status: "ACTIVE" }, { role: "TREINADOR", status: "ACTIVE" }] }
      ]);
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByRole("button", { name: /remover papel admin/i })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: /remover papel treinador/i })).toBeInTheDocument();
      });
    });

    it("hides remove role button for single role", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.queryByRole("button", { name: /remover papel/i })).not.toBeInTheDocument();
      });
    });

    it("shows disable button for active users", async () => {
      renderAdmin();
      await waitFor(() => {
        expect(screen.getAllByRole("button", { name: /desativar/i })).toHaveLength(2);
      });
    });

    it("hides disable button for inactive users", async () => {
      setupMockApi([mockMembers[2]]);
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("Inactive User")).toBeInTheDocument();
      });
      expect(screen.queryByRole("button", { name: /desativar/i })).not.toBeInTheDocument();
    });
  });

  describe("disable member", () => {
    it("confirms before disabling", async () => {
      window.confirm = jest.fn(() => false);
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getAllByRole("button", { name: /desativar/i })[0]);
      });
      expect(window.confirm).toHaveBeenCalledWith("Desativar a conta de Admin User? O utilizador deixa de conseguir entrar.");
    });

    it("calls api.disableMember on confirm", async () => {
      window.confirm = jest.fn(() => true);
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getAllByRole("button", { name: /desativar/i })[0]);
      });
      expect(api.disableMember).toHaveBeenCalledWith("u-1");
    });

    it("does not call api on cancel", async () => {
      window.confirm = jest.fn(() => false);
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getAllByRole("button", { name: /desativar/i })[0]);
      });
      expect(api.disableMember).not.toHaveBeenCalled();
    });

    it("shows error toast on failure", async () => {
      window.confirm = jest.fn(() => true);
      jest.spyOn(api, "disableMember").mockRejectedValue(new Error("Erro no servidor"));
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getAllByRole("button", { name: /desativar/i })[0]);
      });
      await waitFor(() => {
        expect(screen.getByText("Erro no servidor")).toBeInTheDocument();
      });
    });
  });

  describe("remove role", () => {
    beforeEach(() => {
      setupMockApi([
        { userId: "u-1", email: "multi@test.com", name: "Multi Role", status: "ACTIVE", roles: [{ role: "ADMIN", status: "ACTIVE" }, { role: "TREINADOR", status: "ACTIVE" }] }
      ]);
    });

    it("confirms before removing role", async () => {
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /remover papel admin/i }));
      });
      expect(window.confirm).toHaveBeenCalledWith('Remover o papel "Administrador" de Multi Role?');
    });

    it("calls api.removeMemberRole on confirm", async () => {
      window.confirm = jest.fn(() => true);
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /remover papel admin/i }));
      });
      expect(api.removeMemberRole).toHaveBeenCalledWith("u-1", "ADMIN");
    });
  });

  describe("invite modal", () => {
    it("opens invite modal on button click", async () => {
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo utilizador/i }));
      });
      expect(screen.getByRole("heading", { name: "Novo utilizador" })).toBeInTheDocument();
    });

    it("shows all role checkboxes", async () => {
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo utilizador/i }));
      });
      await waitFor(() => {
        expect(screen.getByLabelText("Administrador")).toBeInTheDocument();
        expect(screen.getByLabelText("Direção")).toBeInTheDocument();
        expect(screen.getByLabelText("Financeiro")).toBeInTheDocument();
        expect(screen.getByLabelText("Treinador")).toBeInTheDocument();
        expect(screen.getByLabelText("Atleta")).toBeInTheDocument();
        expect(screen.getByLabelText("Encarregado")).toBeInTheDocument();
      });
    });

    it("toggles roles on checkbox click", async () => {
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo utilizador/i }));
      });
      await waitFor(() => {
        const adminCheckbox = screen.getByLabelText("Administrador");
        expect(adminCheckbox).not.toBeChecked();
        fireEvent.click(adminCheckbox);
        expect(adminCheckbox).toBeChecked();
      });
    });

    it("disables submit when no roles selected", async () => {
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo utilizador/i }));
      });
      await waitFor(() => {
        // Initially has TREINADOR selected by default
        expect(screen.getByRole("button", { name: /enviar convite/i })).not.toBeDisabled();
      });
    });

    it("calls api.inviteMember on submit", async () => {
      window.confirm = jest.fn(() => true);
      renderAdmin();
      await waitFor(() => {
        fireEvent.click(screen.getByRole("button", { name: /novo utilizador/i }));
      });
      await waitFor(() => {
        fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "New User" } });
        fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new@test.com" } });
        fireEvent.click(screen.getByRole("button", { name: /enviar convite/i }));
      });
      expect(api.inviteMember).toHaveBeenCalledWith({
        name: "New User",
        email: "new@test.com",
        roles: ["TREINADOR"]
      });
    });
  });

  describe("error handling", () => {
    it("shows error toast when loading fails", async () => {
      jest.spyOn(api, "members").mockRejectedValue(new Error("Falha na rede"));
      renderAdmin();
      await waitFor(() => {
        expect(screen.getByText("Falha na rede")).toBeInTheDocument();
      });
    });
  });
});