CREATE TABLE IF NOT EXISTS licenses(digest TEXT PRIMARY KEY, account INTEGER, disabled INTEGER DEFAULT 0, label TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS pairs(sender TEXT PRIMARY KEY, reader TEXT UNIQUE, account INTEGER, expires INTEGER, upload TEXT, license TEXT REFERENCES licenses(digest));
CREATE INDEX IF NOT EXISTS expiry ON pairs(expires);
CREATE TABLE IF NOT EXISTS pieces(sender TEXT REFERENCES pairs(sender) ON DELETE CASCADE, upload TEXT, n INTEGER, data TEXT, PRIMARY KEY(sender,n));
