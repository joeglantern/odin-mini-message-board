// Shared by the populate script and the tests.
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  username VARCHAR(40) NOT NULL CHECK (length(btrim(username)) > 0),
  text VARCHAR(500) NOT NULL CHECK (length(btrim(text)) > 0),
  added TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

export const SEED = `
INSERT INTO messages (username, text, added)
SELECT username, text, added FROM (VALUES
  ('Amando', 'Hi there!', now() - interval '1 minute'),
  ('Charles', 'Hello World!', now())
) AS seed(username, text, added)
WHERE NOT EXISTS (SELECT 1 FROM messages);
`;
