-- الأيام كلها أرقام: عدد الأيام من 1970 بتوقيت القاهرة (shared/day.js)
CREATE TABLE groups (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  owner_id TEXT NOT NULL,
  created_day INTEGER NOT NULL
);
CREATE TABLE members (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  plan TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  hide INTEGER NOT NULL DEFAULT 0,
  joined_day INTEGER NOT NULL,
  UNIQUE (group_id, name)
);
-- في يوم day كان ترتيب الورد idx (من صفر، شامل الختمات اللي فاتت)
CREATE TABLE khatmas (
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  plan TEXT NOT NULL,
  day INTEGER NOT NULL,
  idx INTEGER NOT NULL,
  started_by TEXT,
  PRIMARY KEY (group_id, plan)
);
CREATE TABLE reads (
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  PRIMARY KEY (member_id, day)
) WITHOUT ROWID;
CREATE TABLE kahf (
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  mask INTEGER NOT NULL,
  PRIMARY KEY (member_id, day)
) WITHOUT ROWID;
CREATE TABLE sent (
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  name TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (group_id, day)
) WITHOUT ROWID;
CREATE TABLE cheers (
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, day, member_id)
) WITHOUT ROWID;
