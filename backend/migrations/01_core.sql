CREATE TABLE users (
 id text PRIMARY KEY, alias text NOT NULL, language text NOT NULL,
 topics integer[] NOT NULL DEFAULT '{}', account boolean NOT NULL DEFAULT false,
 admin boolean NOT NULL DEFAULT false, subject text UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(), avatar integer NOT NULL DEFAULT 0
);
CREATE TABLE sessions (
 digest text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id),
 expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_by_user ON sessions(user_id);
CREATE TABLE events (
 kind text NOT NULL, user_id text NOT NULL, meta jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_by_time ON events(created_at);
