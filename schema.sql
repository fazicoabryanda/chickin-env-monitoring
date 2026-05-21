-- Migration: Create sensor readings table
DROP TABLE IF EXISTS sensor_readings;

CREATE TABLE sensor_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id TEXT NOT NULL,
  temperature REAL NOT NULL,
  humidity REAL NOT NULL,
  location TEXT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Index untuk query yang cepat
CREATE INDEX idx_device_timestamp ON sensor_readings(device_id, timestamp DESC);
CREATE INDEX idx_timestamp ON sensor_readings(timestamp DESC);

-- Tabel untuk metadata device
DROP TABLE IF EXISTS devices;

CREATE TABLE devices (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT,
  device_type TEXT DEFAULT 'sensor',
  last_seen DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
