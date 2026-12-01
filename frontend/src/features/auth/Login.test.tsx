import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { jest } from "@jest/globals";
import { Login } from "./Login";
import { api, authStore, type EnrollmentResult, type MfaSetup, type Membership, type TokenResponse } from "../../api";

const TOKENS: TokenResponse = { accessToken: "acc", refreshToken: "ref", tokenType: "Bearer", expiresIn: 900 };
const UM_CLUBE: Membership = { tenantId: "t-1", slug: "club", name: "Clube Alfa", roles: ["ADMIN"] };
const DOIS_CLUBES: Membership[] = [
  UM_CLUBE,
  { tenantId: "t-2", slug: "bravo", name: "Clube Bravo", roles: ["TREINADOR", "ATLETA"] },
];
const SETUP: MfaSetup = { secret: "JBSWY3DPEHPK3PXP", otpauthUri: "otpauth://totp/Clube" };
const INSCRICAO: EnrollmentResult = { ...TOKENS, recoveryCodes: ["rc-1", "rc-2"] };

/** Preenche o formulário de login e submete. */
function entrarCom() {
  fireEvent.change(screen.getByPlaceholderText("nome@clube.pt"), { target: { value: "ana@club.pt" } });
  fireEvent.change(screen.getByPlaceholderText("••••••••"), { target: { value: "segredo" } });
  fireEvent.click(screen.getByRole("button", { name: /entrar/i }));
}

describe("Login", () => {
  const onLogin = jest.fn();

  beforeEach(() => {
    onLogin.mockClear();
    localStorage.clear();
    jest.spyOn(api, "memberships").mockResolvedValue([UM_CLUBE]);
    jest.spyOn(api, "mfaVerify").mockResolvedValue(TOKENS);
    jest.spyOn(api, "mfaEnrollmentSetup").mockResolvedValue(SETUP);
    jest.spyOn(api, "mfaEnrollmentConfirm").mockResolvedValue(INSCRICAO);
  });

  describe("login simples", () => {
    it("seleciona o único clube e entra", async () => {
      jest.spyOn(api, "login").mockResolvedValue(TOKENS);
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
      expect(authStore.access).toBe("acc");
      expect(authStore.selectedTenant).toEqual({
        tenantId: "t-1",
        slug: "club",
        name: "Clube Alfa",
        roles: ["ADMIN"]
      });
    });

    it("mostra o erro quando as credenciais falham", async () => {
      jest.spyOn(api, "login").mockRejectedValue(new Error("Credenciais inválidas"));
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() =>
        expect(
          screen.getByText("Não foi possível iniciar sessão. Confirma o clube, email e password.")
        ).toBeInTheDocument()
      );
      expect(onLogin).not.toHaveBeenCalled();
    });

    it("pede para escolher o clube quando há vários", async () => {
      jest.spyOn(api, "login").mockResolvedValue(TOKENS);
      jest.spyOn(api, "memberships").mockResolvedValue(DOIS_CLUBES);
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(screen.getByText("Escolhe o clube")).toBeInTheDocument());
      fireEvent.click(screen.getByText("Clube Bravo"));
      await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
      expect(authStore.selectedTenant?.slug).toBe("bravo");
    });

    it("mostra o erro quando não há associações ativas e limpa a sessão", async () => {
      jest.spyOn(api, "login").mockResolvedValue(TOKENS);
      jest.spyOn(api, "memberships").mockResolvedValue([]);
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() =>
        expect(screen.getByText("Não tens associação ativa a nenhum clube.")).toBeInTheDocument()
      );
      expect(onLogin).not.toHaveBeenCalled();
      expect(authStore.access).toBeNull();
    });
  });

  describe("MFA", () => {
    it("pede o código TOTP e entra após confirmação", async () => {
      jest.spyOn(api, "login").mockResolvedValue({
        mfaRequired: true,
        mfaEnrollmentRequired: false,
        challengeToken: "c-1",
        expiresIn: 300
      });
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(screen.getByText("Confirma que és tu")).toBeInTheDocument());
      fireEvent.change(screen.getByPlaceholderText("123456"), { target: { value: "123456" } });
      fireEvent.click(screen.getByRole("button", { name: /confirmar e entrar/i }));

      await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
      expect(api.mfaVerify).toHaveBeenCalledWith("c-1", "123456");
    });

    it("mostra a mensagem do erro quando o código é rejeitado", async () => {
      jest.spyOn(api, "login").mockResolvedValue({
        mfaRequired: true,
        mfaEnrollmentRequired: false,
        challengeToken: "c-1",
        expiresIn: 300
      });
      jest.spyOn(api, "mfaVerify").mockRejectedValue(new Error("Código inválido ou expirado. Tenta novamente."));
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(screen.getByText("Confirma que és tu")).toBeInTheDocument());
      fireEvent.change(screen.getByPlaceholderText("123456"), { target: { value: "000000" } });
      fireEvent.click(screen.getByRole("button", { name: /confirmar e entrar/i }));

      await waitFor(() =>
        expect(screen.getByText("Código inválido ou expirado. Tenta novamente.")).toBeInTheDocument()
      );
      expect(onLogin).not.toHaveBeenCalled();
    });

    it("guia a inscrição obrigatória e mostra os códigos de recuperação", async () => {
      jest.spyOn(api, "login").mockResolvedValue({
        mfaRequired: false,
        mfaEnrollmentRequired: true,
        challengeToken: "c-2",
        expiresIn: 300
      });
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(screen.getByText("Ativa a autenticação em dois passos")).toBeInTheDocument());
      expect(screen.getByText("JBSWY3DPEHPK3PXP")).toBeInTheDocument();
      expect(api.mfaEnrollmentSetup).toHaveBeenCalledWith("c-2");

      fireEvent.change(screen.getByPlaceholderText("123456"), { target: { value: "654321" } });
      fireEvent.click(screen.getByRole("button", { name: /ativar e entrar/i }));

      await waitFor(() => expect(screen.getByText("Guarda estes códigos")).toBeInTheDocument());
      expect(screen.getByText("rc-1")).toBeInTheDocument();
      expect(screen.getByText("rc-2")).toBeInTheDocument();
      expect(api.mfaEnrollmentConfirm).toHaveBeenCalledWith("c-2", "654321");

      fireEvent.click(screen.getByRole("button", { name: /já guardei os códigos/i }));
      await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
    });

    it("aceita um código de recuperação válido e entra", async () => {
      jest.spyOn(api, "login").mockResolvedValue({
        mfaRequired: true,
        mfaEnrollmentRequired: false,
        challengeToken: "c-1",
        expiresIn: 300
      });
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(screen.getByText("Confirma que és tu")).toBeInTheDocument());
      fireEvent.change(screen.getByPlaceholderText("123456"), { target: { value: "rec-code-123" } });
      fireEvent.click(screen.getByRole("button", { name: /confirmar e entrar/i }));

      await waitFor(() => expect(onLogin).toHaveBeenCalledTimes(1));
      expect(api.mfaVerify).toHaveBeenCalledWith("c-1", "rec-code-123");
    });

    it("mostra erro quando o código de recuperação é inválido", async () => {
      jest.spyOn(api, "login").mockResolvedValue({
        mfaRequired: true,
        mfaEnrollmentRequired: false,
        challengeToken: "c-1",
        expiresIn: 300
      });
      jest.spyOn(api, "mfaVerify").mockRejectedValue(new Error("Código de recuperação inválido ou já utilizado."));
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(screen.getByText("Confirma que és tu")).toBeInTheDocument());
      fireEvent.change(screen.getByPlaceholderText("123456"), { target: { value: "bad-rec-code" } });
      fireEvent.click(screen.getByRole("button", { name: /confirmar e entrar/i }));

      await waitFor(() =>
        expect(screen.getByText("Código de recuperação inválido ou já utilizado.")).toBeInTheDocument()
      );
      expect(onLogin).not.toHaveBeenCalled();
    });

    it("permite voltar ao login a partir do segundo passo", async () => {
      jest.spyOn(api, "login").mockResolvedValue({
        mfaRequired: true,
        mfaEnrollmentRequired: false,
        challengeToken: "c-1",
        expiresIn: 300
      });
      render(<Login onLogin={onLogin} />);
      entrarCom();

      await waitFor(() => expect(screen.getByText("Confirma que és tu")).toBeInTheDocument());
      fireEvent.click(screen.getByRole("button", { name: "Voltar" }));

      expect(screen.getByRole("button", { name: /entrar/i })).toBeInTheDocument();
      expect(screen.queryByText("Confirma que és tu")).toBeNull();
    });
  });
});
