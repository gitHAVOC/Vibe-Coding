CREATE TABLE reports (
  id text PRIMARY KEY,
  room_id text NOT NULL,
  reporter_id text NOT NULL REFERENCES users(id),
  target_id text NOT NULL REFERENCES users(id),
  reason text NOT NULL,
  evidence text,
  urgent boolean NOT NULL,
  state text NOT NULL DEFAULT 'reported' CHECK (state IN
    ('reported','confirm','dismissed','warned','suspended','banned','lifted')),
  assignee text REFERENCES users(id),
  reviewer text REFERENCES users(id),
  confirmer text REFERENCES users(id),
  rule text,
  explanation text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, reporter_id),
  CHECK (target_id <> reporter_id)
);
CREATE INDEX reports_user ON reports(target_id, created_at);
CREATE INDEX reports_queue ON reports(state, urgent DESC, created_at);

CREATE TABLE sanctions (
  case_id text PRIMARY KEY REFERENCES reports(id),
  user_id text NOT NULL REFERENCES users(id),
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  resolution text,
  CHECK (expires_at IS NULL OR expires_at > started_at)
);
CREATE INDEX sanctions_active ON sanctions(user_id) WHERE revoked_at IS NULL;

CREATE TABLE appeals (
  case_id text PRIMARY KEY REFERENCES sanctions(case_id),
  receipt text NOT NULL UNIQUE,
  explanation text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN
    ('pending','lifted','shortened','upheld','expired')),
  decision text,
  decided_at timestamptz,
  reviewer text REFERENCES users(id)
);

CREATE TABLE moderation_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  case_id text REFERENCES reports(id),
  actor_id text NOT NULL REFERENCES users(id),
  action text NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
