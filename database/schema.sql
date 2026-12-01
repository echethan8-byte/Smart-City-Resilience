-- Reference schema (the API creates these tables automatically via SQLAlchemy).
CREATE TABLE users (
  id SERIAL PRIMARY KEY, username VARCHAR(64) UNIQUE NOT NULL, email VARCHAR(255),
  hashed_password VARCHAR(255) NOT NULL, role VARCHAR(16) DEFAULT 'analyst',
  is_active BOOLEAN DEFAULT TRUE, created_at TIMESTAMPTZ DEFAULT now());
CREATE TABLE reports (
  id VARCHAR(32) PRIMARY KEY, user_id INTEGER REFERENCES users(id), city VARCHAR(32) NOT NULL,
  year INTEGER NOT NULL, format VARCHAR(8) NOT NULL, path TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT now());
