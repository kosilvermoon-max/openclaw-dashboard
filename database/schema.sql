-- ClawBot Database Schema
-- PostgreSQL 15+

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Bots table - persistent bot registry
CREATE TABLE IF NOT EXISTS bots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    bot_id UUID UNIQUE NOT NULL,
    bot_name VARCHAR(100) NOT NULL,
    bot_type VARCHAR(50) NOT NULL CHECK (bot_type IN ('clawbot', 'moltbot', 'openclaw')),
    host_ip INET,
    host_country CHAR(2),
    latitude DECIMAL(10, 6),
    longitude DECIMAL(10, 6),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Sessions table - track bot sessions
CREATE TABLE IF NOT EXISTS sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID UNIQUE NOT NULL,
    bot_id UUID NOT NULL REFERENCES bots(bot_id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'idle', 'inactive', 'dead')),
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    total_messages INTEGER DEFAULT 0,
    avg_cpu DECIMAL(5, 2),
    avg_memory DECIMAL(5, 2)
);

-- Events table - timeline events
CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(50) NOT NULL CHECK (event_type IN ('join', 'leave', 'failure', 'recovery', 'command')),
    bot_id UUID REFERENCES bots(bot_id) ON DELETE SET NULL,
    session_id UUID REFERENCES sessions(session_id) ON DELETE SET NULL,
    data JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Metrics history - for graphs and analytics
CREATE TABLE IF NOT EXISTS metrics_history (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    total_bots INTEGER NOT NULL,
    active_bots INTEGER NOT NULL,
    idle_bots INTEGER NOT NULL,
    inactive_bots INTEGER NOT NULL,
    dead_bots INTEGER NOT NULL,
    live_sessions INTEGER NOT NULL,
    messages_per_sec INTEGER NOT NULL,
    avg_cpu DECIMAL(5, 2),
    avg_memory DECIMAL(5, 2)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_bots_type ON bots(bot_type);
CREATE INDEX IF NOT EXISTS idx_bots_country ON bots(host_country);
CREATE INDEX IF NOT EXISTS idx_sessions_bot_id ON sessions(bot_id);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);
CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON metrics_history(timestamp DESC);

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for bots table
DROP TRIGGER IF EXISTS bots_updated_at ON bots;
CREATE TRIGGER bots_updated_at
    BEFORE UPDATE ON bots
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- Partition metrics_history by month for scalability
-- (In production, implement time-based partitioning)

-- Cleanup old metrics (keep last 7 days)
CREATE OR REPLACE FUNCTION cleanup_old_metrics()
RETURNS void AS $$
BEGIN
    DELETE FROM metrics_history 
    WHERE timestamp < NOW() - INTERVAL '7 days';
END;
$$ LANGUAGE plpgsql;
