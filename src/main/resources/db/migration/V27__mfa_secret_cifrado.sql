-- Migração V27: documenta que app_user.mfa_secret guarda um blob AES-256-GCM (Base64),
-- autenticado com o id do utilizador (AAD). Não há suporte para valores em claro: a única
-- escrita legítima é feita pela aplicação (MfaRepository -> MfaSecretCipher) após V27.
COMMENT ON COLUMN app_user.mfa_secret IS 'Segredo TOTP cifrado com AES-256-GCM (Base64: 0x01 | nonce 12B | ciphertext+tag 16B), autenticado com o id do utilizador (AAD). Não existem valores em claro.';
