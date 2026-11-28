-- El acceso de Ámbito conserva su propia sesión, ligada a una sesión de Cota Clara.
CREATE TABLE IF NOT EXISTS ambito_codigos (
  codigo_hash TEXT PRIMARY KEY,
  desafio     TEXT NOT NULL,
  sesion_cota TEXT NOT NULL REFERENCES sesiones(token) ON DELETE CASCADE,
  expira_en   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ambito_codigos_sesion ON ambito_codigos(sesion_cota);
CREATE INDEX IF NOT EXISTS idx_ambito_codigos_expira ON ambito_codigos(expira_en);

CREATE TABLE IF NOT EXISTS ambito_sesiones (
  token_hash TEXT PRIMARY KEY,
  sesion_cota TEXT NOT NULL REFERENCES sesiones(token) ON DELETE CASCADE,
  expira_en   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ambito_sesiones_cota ON ambito_sesiones(sesion_cota);
