-- Migração V27: documenta que app_user.mfa_secret agora guarda um blob AES-256-GCM (Base64)
-- em vez de Base32 em claro. Valores escritos antes desta migração são Base32 em claro e
-- continuam legíveis (o decifrador tolera legado).
COMMENT ON COLUMN app_user.mfa_secret IS 'Segredo TOTP cifrado com AES-256-GCM (Base64: 0x01 | nonce 12B | ciphertext+tag 16B). Valores antes desta migração são Base32 em claro e continuam a funcionar; são re-cifrados na próxima inscrição.';