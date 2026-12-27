ALTER TABLE users ADD COLUMN culture text CHECK (culture IN ('Indian','Global','Mixed'));
ALTER TABLE users ADD COLUMN pace text CHECK (pace IN ('Short','Long'));
