import { useCallback, useEffect, useState } from "react";
import { Plus, ShieldCheck, Users, X } from "lucide-react";
import { api, type Member, type Role } from "../../api";
import { Empty, Loading, Modal, ModalActions, PageHeader, useToast } from "../../components";
import { useSubmit } from "../../hooks/useSubmit";

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrador",
  DIRECAO: "Direção",
  FINANCEIRO: "Financeiro",
  TREINADOR: "Treinador",
  ATLETA: "Atleta",
  ENCARREGADO: "Encarregado"
};

const ALL_ROLES = Object.keys(ROLE_LABELS) as Role[];

/** Ecrã de administração: lista de utilizadores e criação de contas por convite. */
export function Admin() {
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMembers(await api.members());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar os utilizadores.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function disable(member: Member) {
    if (!window.confirm(`Desativar a conta de ${member.name}? O utilizador deixa de conseguir entrar.`)) return;
    try {
      await api.disableMember(member.userId);
      await load();
      toast.success("Utilizador desativado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível desativar o utilizador.");
    }
  }

  async function removeRole(member: Member, role: string) {
    if (!window.confirm(`Remover o papel "${ROLE_LABELS[role as Role] ?? role}" de ${member.name}?`)) return;
    try {
      await api.removeMemberRole(member.userId, role);
      await load();
      toast.success("Papel removido.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover o papel.");
    }
  }

  return (
    <section>
      <PageHeader
        eyebrow="ADMINISTRAÇÃO"
        title="Utilizadores"
        description="Gere as contas dos utilizadores do clube: staff, atletas e encarregados."
        action={
          <button className="button button-primary" onClick={() => setShowInvite(true)}>
            <Plus size={16} /> Novo utilizador
          </button>
        }
      />
      <div className="panel table-panel">
        {loading ? (
          <Loading />
        ) : members.length === 0 ? (
          <Empty icon={<Users />} title="Sem utilizadores" text="Convida o primeiro utilizador para o clube." />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Utilizador</th>
                <th>Papéis</th>
                <th>Estado</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {members.map(member => (
                <tr key={member.userId}>
                  <td>
                    <div className="person-cell">
                      <span className="person-avatar">
                        {member.name
                          .split(" ")
                          .map(part => part[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <span>
                        <strong>{member.name}</strong>
                        <small>{member.email}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="stack" style={{ gap: "4px" }}>
                      {member.roles.map(memberRole => (
                        <span key={memberRole.role} className={`tag ${memberRole.status === "ACTIVE" ? "tag-green" : "tag-gray"}`}>
                          {ROLE_LABELS[memberRole.role as Role] ?? memberRole.role}
                          {memberRole.status === "ACTIVE" && member.roles.length > 1 && (
                            <button
                              type="button"
                              className="tag-dismiss"
                              title="Remover papel"
                              aria-label={`Remover papel ${memberRole.role}`}
                              onClick={() => void removeRole(member, memberRole.role)}
                            >
                              <X size={11} />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td>
                    <span className={`tag ${member.status === "ACTIVE" ? "tag-green" : "tag-gray"}`}>
                      {member.status === "ACTIVE" ? "Ativo" : "Desativado"}
                    </span>
                  </td>
                  <td>
                    {member.status === "ACTIVE" && (
                      <button type="button" className="button button-light" onClick={() => void disable(member)}>
                        Desativar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {showInvite && (
        <InviteModal
          onClose={() => setShowInvite(false)}
          onInvited={() => {
            setShowInvite(false);
            void load();
            toast.success("Convite enviado. O utilizador define a palavra-passe no email recebido.");
          }}
        />
      )}
    </section>
  );
}

function InviteModal({ onClose, onInvited }: { onClose: () => void; onInvited: () => void }) {
  const { saving, submit } = useSubmit();
  const [data, setData] = useState({ name: "", email: "", roles: ["TREINADOR"] as Role[] });

  function toggleRole(role: Role) {
    setData(previous => ({
      ...previous,
      roles: previous.roles.includes(role)
        ? previous.roles.filter(current => current !== role)
        : [...previous.roles, role]
    }));
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    void submit(() => api.inviteMember({ name: data.name, email: data.email, roles: data.roles }), {
      onSuccess: onInvited,
      errorMessage: "Não foi possível enviar o convite."
    });
  }

  const blocked = data.roles.length === 0;

  return (
    <Modal title="Novo utilizador" onClose={onClose}>
      <form className="stack" onSubmit={onSubmit}>
        <p className="muted">
          <ShieldCheck size={15} /> É enviado um email de convite; o utilizador define a própria palavra-passe na primeira
          entrada.
        </p>
        <label>
          Nome
          <input required value={data.name} onChange={event => setData({ ...data, name: event.target.value })} />
        </label>
        <label>
          Email
          <input
            required
            type="email"
            value={data.email}
            onChange={event => setData({ ...data, email: event.target.value })}
          />
        </label>
        <fieldset>
          <legend>Papéis</legend>
          <div className="stack">
            {ALL_ROLES.map(role => (
              <label key={role} className="checkbox-row">
                <input
                  type="checkbox"
                  checked={data.roles.includes(role)}
                  onChange={() => toggleRole(role)}
                />
                {ROLE_LABELS[role]}
              </label>
            ))}
          </div>
        </fieldset>
        <ModalActions saving={saving} disabled={blocked} onClose={onClose} submitLabel="Enviar convite" />
      </form>
    </Modal>
  );
}
