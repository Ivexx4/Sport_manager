import { api, authStore, type LoginResult, type SelectedTenant, isMfaChallenge } from "./api";

const ORIGINAL_API_URL = import.meta.env.VITE_API_URL;
const ORIGINAL_WINDOW_FETCH = window.fetch;
const ORIGINAL_LOCAL_STORAGE = global.localStorage;

function mockLocalStorage() {
  const store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); }
  };
}

function setupTestEnvironment() {
  // Mock localStorage
  const mockStore = mockLocalStorage();
  Object.defineProperty(global, "localStorage", {
    value: mockStore,
    writable: true,
    configurable: true
  });

  // Reset authStore state
  authStore.clear();

  // Mock fetch
  window.fetch = jest.fn();

  // Set API base
  (import.meta.env as any).VITE_API_URL = "http://localhost:8080";
}

function teardownTestEnvironment() {
  (import.meta.env as any).VITE_API_URL = ORIGINAL_API_URL;
  window.fetch = ORIGINAL_WINDOW_FETCH;
  global.localStorage = ORIGINAL_LOCAL_STORAGE;
}

describe("api", () => {
  beforeEach(() => {
    setupTestEnvironment();
    jest.clearAllMocks();
  });

  afterAll(() => {
    teardownTestEnvironment();
  });

  describe("authStore", () => {
    it("saves and retrieves tokens", () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      expect(authStore.access).toBe("access-123");
      expect(authStore.refresh).toBe("refresh-123");
    });

    it("clears tokens", () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      authStore.clear();
      expect(authStore.access).toBeNull();
      expect(authStore.refresh).toBeNull();
    });

    it("manages selected tenant", () => {
      const tenant: SelectedTenant = { tenantId: "t-1", slug: "club", name: "Club", roles: ["ADMIN"] };
      authStore.selectTenant(tenant);
      expect(authStore.selectedTenant).toEqual(tenant);
    });

    it("clears tenant", () => {
      authStore.selectTenant({ tenantId: "t-1", slug: "club", name: "Club", roles: ["ADMIN"] });
      authStore.clearTenant();
      expect(authStore.selectedTenant).toBeNull();
    });

    it("handles malformed tenant roles JSON gracefully", () => {
      const mockStore = mockLocalStorage();
      mockStore.setItem("gestao.tenant.id", "t-1");
      mockStore.setItem("gestao.tenant.slug", "club");
      mockStore.setItem("gestao.tenant.name", "Club");
      mockStore.setItem("gestao.tenant.roles", "not-valid-json");
      Object.defineProperty(global, "localStorage", { value: mockStore, writable: true, configurable: true });
      expect(authStore.selectedTenant?.roles).toEqual([]);
    });
  });

  describe("isMfaChallenge", () => {
    it("returns true for MfaChallenge object", () => {
      const challenge: LoginResult = { mfaRequired: true, mfaEnrollmentRequired: false, challengeToken: "tok", expiresIn: 300 };
      expect(isMfaChallenge(challenge)).toBe(true);
    });

    it("returns false for TokenResponse object", () => {
      const tokens: LoginResult = { accessToken: "a", refreshToken: "r", tokenType: "Bearer", expiresIn: 900 };
      expect(isMfaChallenge(tokens)).toBe(false);
    });
  });

  describe("login", () => {
    it("sends credentials and returns tokens on success", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ accessToken: "acc", refreshToken: "ref", tokenType: "Bearer", expiresIn: 900 })
      });

      const result = await api.login("user@test.com", "password123");
      expect(isMfaChallenge(result)).toBe(false);
      if (!isMfaChallenge(result)) {
        expect(result.accessToken).toBe("acc");
      }
      expect(window.fetch).toHaveBeenCalledWith(
        "http://localhost:8080/api/v1/auth/login",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ email: "user@test.com", password: "password123" })
        })
      );
    });

    it("returns MfaChallenge when MFA is required", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ mfaRequired: true, mfaEnrollmentRequired: false, challengeToken: "challenge-123", expiresIn: 300 })
      });

      const result = await api.login("user@test.com", "password123");
      expect(isMfaChallenge(result)).toBe(true);
    });

    it("throws error on 400/409 with server message", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => JSON.stringify({ detail: "Credenciais inválidas", errors: { email: "Email obrigatório" } })
      });

      await expect(api.login("user@test.com", "password123")).rejects.toThrow("Credenciais inválidas: email — Email obrigatório");
    });

    it("throws error on 400 with non-JSON body", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => "Erro genérico"
      });

      await expect(api.login("user@test.com", "password123")).rejects.toThrow("Erro genérico");
    });

    it("throws error on network failure", async () => {
      (window.fetch as jest.Mock).mockRejectedValue(new Error("Network error"));
      await expect(api.login("user@test.com", "password123")).rejects.toThrow("Network error");
    });
  });

  describe("mfaVerify", () => {
    it("sends challengeToken and code, returns tokens on success", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ accessToken: "acc", refreshToken: "ref", tokenType: "Bearer", expiresIn: 900 })
      });

      const result = await api.mfaVerify("challenge-123", "123456");
      expect(result.accessToken).toBe("acc");
      expect(window.fetch).toHaveBeenCalledWith(
        "http://localhost:8080/api/v1/auth/mfa/verify",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ challengeToken: "challenge-123", code: "123456" })
        })
      );
    });

    it("throws on 401 with specific message", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => "Invalid code"
      });

      await expect(api.mfaVerify("challenge-123", "wrong")).rejects.toThrow("Código inválido ou expirado. Tenta novamente.");
    });
  });

  describe("mfaEnrollmentSetup", () => {
    it("returns secret and otpauthUri", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ secret: "JBSWY3DPEHPK3PXP", otpauthUri: "otpauth://totp/..." })
      });

      const result = await api.mfaEnrollmentSetup("challenge-123");
      expect(result.secret).toBe("JBSWY3DPEHPK3PXP");
      expect(result.otpauthUri).toContain("otpauth://");
    });
  });

  describe("mfaEnrollmentConfirm", () => {
    it("returns tokens and recovery codes", async () => {
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ accessToken: "acc", refreshToken: "ref", tokenType: "Bearer", expiresIn: 900, recoveryCodes: ["code1", "code2"] })
      });

      const result = await api.mfaEnrollmentConfirm("challenge-123", "123456");
      expect(result.accessToken).toBe("acc");
      expect(result.recoveryCodes).toEqual(["code1", "code2"]);
    });
  });

  describe("request with Authorization header", () => {
    it("adds Authorization header when access token exists", async () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ userId: "u-1", tenantId: "t-1", roles: ["ADMIN"] })
      });

      await api.me();
      const call = (window.fetch as jest.Mock).mock.calls[0];
      const headers = call[1]?.headers as Headers;
      expect(headers.get("Authorization")).toBe("Bearer access-123");
    });

    it("does not add Authorization header when no access token", async () => {
      authStore.clear();
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ userId: "u-1", tenantId: "t-1", roles: ["ADMIN"] })
      });

      await api.me();
      const call = (window.fetch as jest.Mock).mock.calls[0];
      const headers = call[1]?.headers as Headers;
      expect(headers.has("Authorization")).toBe(false);
    });
  });

  describe("request with 401 and refresh token", () => {
    it("refreshes token and retries on 401 with valid refresh", async () => {
      authStore.save({ accessToken: "old-access", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });

      // First call returns 401
      // Second call (refresh) returns new tokens
      // Third call (retry) succeeds
      (window.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: false, status: 401, text: async () => "Unauthorized" })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ accessToken: "new-access", refreshToken: "new-refresh", tokenType: "Bearer", expiresIn: 900 })
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ userId: "u-1", tenantId: "t-1", roles: ["ADMIN"] })
        });

      await api.me();
      expect(window.fetch).toHaveBeenCalledTimes(3);
      expect(authStore.access).toBe("new-access");
    });

    it("clears session and throws when refresh fails", async () => {
      authStore.save({ accessToken: "old-access", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: false, status: 401, text: async () => "Unauthorized" })
        .mockResolvedValueOnce({ ok: false, status: 401, text: async () => "Invalid refresh" });

      await expect(api.me()).rejects.toThrow("Unauthorized");
      expect(authStore.access).toBeNull();
      expect(authStore.refresh).toBeNull();
    });

    it("clears session on 401 without refresh token", async () => {
      authStore.clear();
      (window.fetch as jest.Mock).mockResolvedValue({ ok: false, status: 401, text: async () => "Unauthorized" });
      await expect(api.me()).rejects.toThrow("Unauthorized");
    });
  });

  describe("request with 400/409 error message", () => {
    it("extracts detail and field errors from ProblemDetail", async () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 409,
        text: async () => JSON.stringify({ detail: "Conflito", errors: { email: "Email já existe", name: "Nome obrigatório" } })
      });

      await expect(api.members()).rejects.toThrow("Conflito: email — Email já existe; name — Nome obrigatório");
    });

    it("handles 400 with just detail", async () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 400,
        text: async () => JSON.stringify({ detail: "Dados inválidos" })
      });

      await expect(api.members()).rejects.toThrow("Dados inválidos");
    });
  });

  describe("provisionTenant", () => {
    it("includes X-Bootstrap-Key header", async () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ tenantId: "t-1", slug: "club", name: "Club", adminUserId: "u-1", adminEmail: "admin@test.com" })
      });

      await api.provisionTenant("bootstrap-key-123", { name: "Club" });
      const call = (window.fetch as jest.Mock).mock.calls[0];
      const headers = call[1]?.headers as Headers;
      expect(headers.get("X-Bootstrap-Key")).toBe("bootstrap-key-123");
    });
  });

  describe("athletes", () => {
    it("builds query params correctly", async () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ items: [], page: 0, size: 100, total: 0 })
      });

      await api.athletes({ q: "João", status: "ACTIVE", page: 1, size: 50 });
      const call = (window.fetch as jest.Mock).mock.calls[0];
      const url = call[0] as string;
      expect(url).toContain("q=Jo%C3%A3o");
      expect(url).toContain("status=ACTIVE");
      expect(url).toContain("page=1");
      expect(url).toContain("size=50");
    });

    it("omits undefined params", async () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ items: [], page: 0, size: 100, total: 0 })
      });

      await api.athletes({ q: "João", size: undefined as any });
      const url = (window.fetch as jest.Mock).mock.calls[0][0] as string;
      expect(url).toContain("q=Jo%C3%A3o");
      expect(url).not.toContain("size=");
    });
  });

  describe("importAthletes", () => {
    it("sends FormData with file", async () => {
      authStore.save({ accessToken: "access-123", refreshToken: "refresh-123", tokenType: "Bearer", expiresIn: 900 });
      (window.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ imported: 5 })
      });

      const file = new File(["csv content"], "athletes.csv", { type: "text/csv" });
      const result = await api.importAthletes(file);
      expect(result.imported).toBe(5);
      const call = (window.fetch as jest.Mock).mock.calls[0];
      expect(call[1]?.body).toBeInstanceOf(FormData);
    });
  });
});