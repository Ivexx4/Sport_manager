-- Função auxiliar para ler as memberships de um utilizador.
--
-- Corre com privilégios do dono (volei_migrator, que tem BYPASSRLS): a tabela membership tem RLS
-- por tenant, mas o login precisa de listar os clubes do utilizador antes de haver um tenant ativo
-- no contexto. Devolve apenas memberships ACTIVE.

CREATE OR REPLACE FUNCTION get_user_memberships(p_user_id uuid)
RETURNS TABLE (tenant_id uuid, slug text, name text, role text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT m.tenant_id, t.slug, t.name, m.role
    FROM membership m
    JOIN tenant t ON t.id = m.tenant_id
    WHERE m.user_id = p_user_id
      AND m.status = 'ACTIVE'
    ORDER BY t.name;
$$;

REVOKE ALL ON FUNCTION get_user_memberships(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION get_user_memberships(uuid) TO volei_app;
