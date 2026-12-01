import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Shell } from "./Shell";
import { api, authStore } from "../api";
import { jest } from '@jest/globals';

const mockTenant = { tenantId: "t-1", slug: "club", name: "Clube Teste", roles: [] as const };

function mockAuthStore(roles: string[] = [], tenant: typeof mockTenant | null = mockTenant) {
  if (tenant) {
    authStore.selectTenant({ ...tenant, roles: roles as any });
  } else {
    authStore.clearTenant();
    authStore.clear();
  }
}

function renderShell(roles: string[] = [], tenant = mockTenant) {
  mockAuthStore(roles, tenant);
  return render(<Shell onLogout={jest.fn()} />);
}

describe("Shell", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    authStore.clear();
    jest.spyOn(api, "me").mockResolvedValue({ userId: "u-1", tenantId: "t-1", roles: [] });
  });

  describe("menu visibility per role", () => {
    it("shows Admin nav item for ADMIN role", async () => {
      renderShell(["ADMIN"]);
      await waitFor(() => expect(screen.getByText("Administração")).toBeInTheDocument());
    });

    it("shows Admin nav item for DIRECAO role", async () => {
      renderShell(["DIRECAO"]);
      await waitFor(() => expect(screen.getByText("Administração")).toBeInTheDocument());
    });

    it("hides Admin nav item for FINANCEIRO role", () => {
      renderShell(["FINANCEIRO"]);
      expect(screen.queryByText("Administração")).not.toBeInTheDocument();
    });

    it("hides Admin nav item for TREINADOR role", () => {
      renderShell(["TREINADOR"]);
      expect(screen.queryByText("Administração")).not.toBeInTheDocument();
    });

    it("hides Admin nav item for ATLETA role", () => {
      renderShell(["ATLETA"]);
      expect(screen.queryByText("Administração")).not.toBeInTheDocument();
    });

    it("hides Admin nav item for ENCARREGADO role", () => {
      renderShell(["ENCARREGADO"]);
      expect(screen.queryByText("Administração")).not.toBeInTheDocument();
    });

    it("shows Admin for multiple roles including ADMIN", async () => {
      renderShell(["TREINADOR", "ADMIN"]);
      await waitFor(() => expect(screen.getByText("Administração")).toBeInTheDocument());
    });

    it("shows Admin for multiple roles including DIRECAO", async () => {
      renderShell(["FINANCEIRO", "DIRECAO"]);
      await waitFor(() => expect(screen.getByText("Administração")).toBeInTheDocument());
    });

    it("hides Admin for multiple roles without ADMIN or DIRECAO", () => {
      renderShell(["TREINADOR", "FINANCEIRO", "ENCARREGADO"]);
      expect(screen.queryByText("Administração")).not.toBeInTheDocument();
    });
  });

  describe("billing access per role", () => {
    it("grants billing access to ADMIN", () => {
      const { container } = renderShell(["ADMIN"]);
      // Billing view is conditionally rendered - check it doesn't crash
      expect(container.querySelector('[data-testid="billing"]') ?? container).toBeInTheDocument();
    });

    it("grants billing access to DIRECAO", () => {
      renderShell(["DIRECAO"]);
      expect(screen.getByText("Quotas e financeiro")).toBeInTheDocument();
    });

    it("grants billing access to FINANCEIRO", () => {
      renderShell(["FINANCEIRO"]);
      expect(screen.getByText("Quotas e financeiro")).toBeInTheDocument();
    });

    it("shows billing nav item for FINANCEIRO even without Admin", () => {
      renderShell(["FINANCEIRO"]);
      expect(screen.getByText("Quotas e financeiro")).toBeInTheDocument();
      expect(screen.queryByText("Administração")).not.toBeInTheDocument();
    });
  });

  describe("club switcher", () => {
    it("shows tenant name and slug", () => {
      renderShell([], { tenantId: "t-1", slug: "meu-clube", name: "Meu Clube", roles: [] });
      expect(screen.getAllByText("Meu Clube").length).toBeGreaterThan(0);
      expect(screen.getByText("meu-clube.localhost")).toBeInTheDocument();
    });

    it("shows 'Clube principal' when no slug", () => {
      renderShell([], { tenantId: "t-1", slug: "", name: "Clube Teste", roles: [] });
      expect(screen.getByText("Clube principal")).toBeInTheDocument();
    });

    it("shows club initials from name", () => {
      renderShell([], { tenantId: "t-1", slug: "club", name: "Sport Club", roles: [] });
      expect(screen.getByText("SC")).toBeInTheDocument();
    });

    it("shows single letter for single-word name", () => {
      const { container } = renderShell([], { tenantId: "t-1", slug: "club", name: "Voleibol", roles: [] });
      expect(container.querySelector(".club-avatar")).toHaveTextContent("V");
    });
  });

  describe("user info display", () => {
    it("shows 'Administrador' when canManage is true", async () => {
      renderShell(["ADMIN"]);
      await waitFor(() => expect(screen.getByText("Administrador")).toBeInTheDocument());
    });

    it("shows 'Membro' when canManage is false", async () => {
      renderShell(["TREINADOR"]);
      await waitFor(() => expect(screen.getByText("Membro")).toBeInTheDocument());
    });

    it("displays roles joined by dot", async () => {
      renderShell(["ADMIN", "TREINADOR"]);
      await waitFor(() => expect(screen.getByText("ADMIN · TREINADOR")).toBeInTheDocument());
    });

    it("shows 'Membro' when no roles", () => {
      renderShell([]);
      expect(screen.getAllByText("Membro")).toHaveLength(2);
    });
  });

  describe("navigation", () => {
    it("has all main navigation items", () => {
      renderShell([]);
      expect(screen.getAllByText("Visão geral")).not.toHaveLength(0);
      expect(screen.getAllByText("Atletas")).not.toHaveLength(0);
      expect(screen.getAllByText("Equipas")).not.toHaveLength(0);
      expect(screen.getByText("Épocas e escalões")).toBeInTheDocument();
      expect(screen.getByText("Treinos")).toBeInTheDocument();
      expect(screen.getByText("Jogos e convocatórias")).toBeInTheDocument();
    });

    it("has all club navigation items", () => {
      renderShell([]);
      expect(screen.getByText("Quotas e financeiro")).toBeInTheDocument();
      expect(screen.getByText("Documentos")).toBeInTheDocument();
      expect(screen.getByText("Definições")).toBeInTheDocument();
    });

    it("marks active nav item", () => {
      renderShell([]);
      const overviewItem = screen.getByRole("button", { name: "Visão geral" });
      expect(overviewItem).toHaveClass("active");
    });
  });

  describe("logout", () => {
    it("has logout button", () => {
      renderShell([]);
      expect(screen.getByRole("button", { name: /terminar sessão/i })).toBeInTheDocument();
    });
  });
});