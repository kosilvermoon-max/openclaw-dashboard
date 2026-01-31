/**
 * ClawBot Backend Server
 * WebSocket gateway with Redis pub/sub and PostgreSQL persistence
 */

const http = require('http');
const { WebSocketServer } = require('ws');
const { createClient } = require('redis');
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');

// Configuration
const CONFIG = {
    port: process.env.PORT || 3000,
    redis: {
        url: process.env.REDIS_URL || 'redis://localhost:6379'
    },
    postgres: {
        host: process.env.PG_HOST || 'localhost',
        port: process.env.PG_PORT || 5432,
        database: process.env.PG_DATABASE || 'clawbot',
        user: process.env.PG_USER || 'clawbot',
        password: process.env.PG_PASSWORD || 'clawbot123'
    },
    broadcastInterval: 1000, // 1 second
    heartbeatTimeout: 5000    // 5 seconds
};

// State
const botRegistry = new Map();
const sessionRegistry = new Map();
const clients = new Set();
let metrics = {
    total_bots: 0,
    active_bots: 0,
    idle_bots: 0,
    inactive_bots: 0,
    dead_bots: 0,
    live_sessions: 0,
    messages_per_sec: 0
};

// Redis client
let redis = null;
let redisSub = null;

// PostgreSQL pool
let pgPool = null;

// HTTP Server
const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', bots: botRegistry.size }));
});

// WebSocket Server
const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
    const clientId = uuidv4();
    ws.clientId = clientId;
    clients.add(ws);
    
    console.log(`Client connected: ${clientId}`);
    
    // Send initial state
    ws.send(JSON.stringify({
        type: 'state_update',
        timestamp: new Date().toISOString(),
        data: buildStatePayload()
    }));
    
    ws.on('message', (data) => {
        try {
            const msg = JSON.parse(data);
            handleClientMessage(ws, msg);
        } catch (e) {
            console.error('Invalid message:', e);
        }
    });
    
    ws.on('close', () => {
        clients.delete(ws);
        console.log(`Client disconnected: ${clientId}`);
    });
    
    ws.on('error', (err) => {
        console.error(`Client error ${clientId}:`, err);
        clients.delete(ws);
    });
});

// Handle messages from dashboard clients
function handleClientMessage(ws, msg) {
    switch (msg.type) {
        case 'command':
            dispatchCommand(msg.command, msg.bot_id);
            break;
        case 'subscribe':
            // Handle subscription to specific events
            break;
    }
}

// Dispatch command to bot via Redis
async function dispatchCommand(command, botId) {
    if (redis) {
        await redis.publish('bot_commands', JSON.stringify({
            command,
            bot_id: botId,
            timestamp: new Date().toISOString()
        }));
    }
}

// Build state payload for broadcast
function buildStatePayload() {
    const bots = Array.from(botRegistry.values())
        .sort((a, b) => b.message_rate - a.message_rate)
        .slice(0, 100);
    
    return {
        metrics,
        bots,
        timeline_events: getRecentEvents()
    };
}

// Get recent timeline events
function getRecentEvents() {
    // In production, fetch from Redis or PostgreSQL
    return [];
}

// Update metrics from bot registry
function updateMetrics() {
    const bots = Array.from(botRegistry.values());
    metrics = {
        total_bots: bots.length,
        active_bots: bots.filter(b => b.status === 'active').length,
        idle_bots: bots.filter(b => b.status === 'idle').length,
        inactive_bots: bots.filter(b => b.status === 'inactive').length,
        dead_bots: bots.filter(b => b.status === 'dead').length,
        live_sessions: bots.filter(b => b.status !== 'dead').length,
        messages_per_sec: bots.reduce((sum, b) => sum + (b.message_rate || 0), 0)
    };
}

// Broadcast state to all connected clients
function broadcastState() {
    updateMetrics();
    
    const payload = JSON.stringify({
        type: 'state_update',
        timestamp: new Date().toISOString(),
        data: buildStatePayload()
    });
    
    clients.forEach(client => {
        if (client.readyState === 1) { // WebSocket.OPEN
            client.send(payload);
        }
    });
}

// Handle bot telemetry from Redis
function handleBotTelemetry(message) {
    try {
        const data = JSON.parse(message);
        
        // Update or register bot
        botRegistry.set(data.bot_id, {
            ...data,
            last_heartbeat: new Date().toISOString()
        });
        
        // Update session
        if (data.session_id) {
            sessionRegistry.set(data.session_id, {
                session_id: data.session_id,
                bot_id: data.bot_id,
                started_at: sessionRegistry.get(data.session_id)?.started_at || new Date().toISOString(),
                last_activity: new Date().toISOString()
            });
        }
    } catch (e) {
        console.error('Failed to process telemetry:', e);
    }
}

// Check for dead bots
function checkHeartbeats() {
    const now = Date.now();
    
    botRegistry.forEach((bot, id) => {
        const lastHeartbeat = new Date(bot.last_heartbeat).getTime();
        if (now - lastHeartbeat > CONFIG.heartbeatTimeout) {
            bot.status = 'inactive';
            if (now - lastHeartbeat > CONFIG.heartbeatTimeout * 3) {
                bot.status = 'dead';
            }
        }
    });
}

// Initialize Redis connection
async function initRedis() {
    try {
        redis = createClient({ url: CONFIG.redis.url });
        redisSub = redis.duplicate();
        
        redis.on('error', err => console.error('Redis error:', err));
        redisSub.on('error', err => console.error('Redis Sub error:', err));
        
        await redis.connect();
        await redisSub.connect();
        
        // Subscribe to bot telemetry channel
        await redisSub.subscribe('bot_telemetry', handleBotTelemetry);
        
        console.log('Redis connected');
    } catch (e) {
        console.warn('Redis not available:', e.message);
    }
}

// Initialize PostgreSQL connection
async function initPostgres() {
    try {
        pgPool = new Pool(CONFIG.postgres);
        await pgPool.query('SELECT 1');
        console.log('PostgreSQL connected');
    } catch (e) {
        console.warn('PostgreSQL not available:', e.message);
    }
}

// Graceful shutdown
async function shutdown() {
    console.log('Shutting down...');
    
    // Close WebSocket connections
    clients.forEach(client => client.close());
    
    // Close Redis
    if (redis) await redis.quit();
    if (redisSub) await redisSub.quit();
    
    // Close PostgreSQL
    if (pgPool) await pgPool.end();
    
    process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// Start server
async function start() {
    await initRedis();
    await initPostgres();
    
    // Start broadcast interval
    setInterval(broadcastState, CONFIG.broadcastInterval);
    
    // Start heartbeat checker
    setInterval(checkHeartbeats, 2000);
    
    server.listen(CONFIG.port, () => {
        console.log(`ClawBot Backend running on port ${CONFIG.port}`);
        console.log(`WebSocket: ws://localhost:${CONFIG.port}`);
    });
}

start().catch(console.error);
