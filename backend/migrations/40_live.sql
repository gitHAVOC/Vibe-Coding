-- Room metadata links reports to participants. Anonymous messages stay off disk.
CREATE TABLE rooms (
  id text PRIMARY KEY,
  a text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'random' CHECK (mode IN ('random','match')),
  created_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CHECK (a <> b)
);
CREATE INDEX open_rooms ON rooms(created_at) WHERE ended_at IS NULL;

CREATE TABLE blocks (
  owner text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(owner,target),
  CHECK (owner <> target)
);

-- Store one row per mutually accepted friendship, never a guest's private token.
CREATE TABLE friendships (
  id text PRIMARY KEY,
  a text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(a,b),
  CHECK (a < b)
);
ALTER TABLE reports ADD FOREIGN KEY(room_id) REFERENCES rooms(id);
