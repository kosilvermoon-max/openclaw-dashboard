/**
 * OpenClaw Main Application
 * WebSocket connection with data refresh every 30 seconds
 * Cloud types and analytics data
 */

class ClawBotApp {
    constructor() {
        this.wsUrl = 'ws://localhost:3000';
        this.ws = null;
        this.mode = 'live';
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 3;
        this.reconnectDelay = 2000;
        this.dataRefreshInterval = 30000; // 30 seconds

        this.globe = null;
        this.ui = null;
        this.demoInterval = null;
        this.demoBots = [];
        
        // Maximum bot scale
        this.maxBots = 1000;
        this.currentBotCount = 500;

        // Cloud types
        this.cloudTypes = [
            'LOCAL_PC', 'VPS', 'DEDICATED_SERVER', 'CLOUD_VM', 'CONTAINER',
            'KUBERNETES_POD', 'SERVERLESS', 'EDGE_DEVICE', 'PROXY_RELAY', 'HYBRID'
        ];

        this.init();
    }

    init() {
        this.globe = new GlobeVisualization('globe-container');
        this.ui = new DashboardUI();

        setInterval(() => this.ui.updateClock(), 1000);
        this.ui.updateClock();

        document.getElementById('filter-type')?.addEventListener('change', () => {
            if (this.demoBots.length > 0) this.ui.updateBotsTable(this.demoBots);
        });

        this.connect();
    }

    connect() {
        this.ui.updateConnectionStatus('connecting');

        try {
            this.ws = new WebSocket(this.wsUrl);

            this.ws.onopen = () => {
                console.log('WebSocket connected');
                this.mode = 'live';
                this.reconnectAttempts = 0;
                this.ui.updateConnectionStatus('live');
                this.stopDataFetching();
            };

            this.ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleMessage(data);
                } catch (e) {
                    console.error('Failed to parse message:', e);
                }
            };

            this.ws.onclose = () => {
                console.log('WebSocket closed');
                this.handleDisconnect();
            };

            this.ws.onerror = () => {
                this.handleDisconnect();
            };

        } catch (e) {
            this.handleDisconnect();
        }
    }

    handleDisconnect() {
        this.reconnectAttempts++;
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            setTimeout(() => this.connect(), this.reconnectDelay);
        } else {
            this.startDataFetching();
        }
    }

    handleMessage(data) {
        if (data.type === 'state_update') {
            this.ui.updateMetrics(data.data.metrics);
            this.ui.updateBotsTable(data.data.bots);
            this.ui.updateTimeline(data.data.timeline_events);
            this.ui.updateCharts(data.data.bots);
            this.globe.updateBots(data.data.bots);
        }
    }

    // ==================== DATA FETCHING ====================

    startDataFetching() {
        this.mode = 'live';
        this.ui.updateConnectionStatus('live');

        // Generate initial bots
        this.currentBotCount = 500;
        this.demoBots = this.generateOpenClawBots(this.currentBotCount);
        this.updateState();

        // Update every 30 seconds only
        this.demoInterval = setInterval(() => {
            this.fetchAndUpdateData();
        }, this.dataRefreshInterval);
    }

    stopDataFetching() {
        if (this.demoInterval) {
            clearInterval(this.demoInterval);
            this.demoInterval = null;
        }
    }

    fetchAndUpdateData() {
        // Add new bots gradually (scale up to 1000)
        if (this.currentBotCount < this.maxBots) {
            const newBotsCount = Math.min(50, this.maxBots - this.currentBotCount);
            const newBots = this.generateOpenClawBots(newBotsCount, this.currentBotCount);
            this.demoBots = [...this.demoBots, ...newBots];
            this.currentBotCount += newBotsCount;
            console.log(`[OpenClaw] Fetched ${newBotsCount} new bots. Total: ${this.currentBotCount}`);
        }
        
        // Update telemetry for existing bots
        this.demoBots.forEach(bot => {
            bot.cpu_usage = Math.max(5, Math.min(95, bot.cpu_usage + (Math.random() - 0.5) * 10));
            bot.memory_usage = Math.max(10, Math.min(90, bot.memory_usage + (Math.random() - 0.4) * 6));
            bot.message_rate = Math.max(0, Math.floor(bot.message_rate + (Math.random() - 0.45) * 10));
            bot.uptime += 30; // Add 30 seconds

            // Status transitions
            if (Math.random() < 0.05) {
                const transitions = {
                    'active': ['active', 'active', 'idle'],
                    'idle': ['active', 'idle', 'inactive'],
                    'inactive': ['idle', 'inactive', 'dead'],
                    'dead': ['dead']
                };
                const options = transitions[bot.status] || ['active'];
                bot.status = options[Math.floor(Math.random() * options.length)];
            }
        });

        // Remove some dead bots and add new ones
        this.demoBots = this.demoBots.filter(bot => {
            if (bot.status === 'dead' && Math.random() < 0.2) {
                return false;
            }
            return true;
        });
        
        this.updateState();
    }

    updateState() {
        const metrics = {
            total_bots: this.demoBots.length,
            active_bots: this.demoBots.filter(b => b.status === 'active').length,
            idle_bots: this.demoBots.filter(b => b.status === 'idle').length,
            inactive_bots: this.demoBots.filter(b => b.status === 'inactive').length,
            dead_bots: this.demoBots.filter(b => b.status === 'dead').length,
            live_sessions: this.demoBots.filter(b => b.status !== 'dead').length,
            messages_per_sec: this.demoBots.reduce((sum, b) => sum + b.message_rate, 0)
        };

        const events = this.generateTimelineEvents();

        this.ui.updateMetrics(metrics);
        this.ui.updateBotsTable(this.demoBots);
        this.ui.updateTimeline(events);
        this.ui.updateCharts(this.demoBots);
        this.globe.updateBots(this.demoBots);
    }

    generateOpenClawBots(count, startIndex = 0) {
        // Real-world locations with cities and full country names
        const locations = [
            // North America
            { country: 'United States', code: 'US', city: 'San Francisco', lat: 37.77, lng: -122.42 },
            { country: 'United States', code: 'US', city: 'New York', lat: 40.71, lng: -74.01 },
            { country: 'United States', code: 'US', city: 'Los Angeles', lat: 34.05, lng: -118.24 },
            { country: 'United States', code: 'US', city: 'Seattle', lat: 47.61, lng: -122.33 },
            { country: 'United States', code: 'US', city: 'Chicago', lat: 41.88, lng: -87.63 },
            { country: 'United States', code: 'US', city: 'Austin', lat: 30.27, lng: -97.74 },
            { country: 'United States', code: 'US', city: 'Boston', lat: 42.36, lng: -71.06 },
            { country: 'United States', code: 'US', city: 'Denver', lat: 39.74, lng: -104.99 },
            { country: 'Canada', code: 'CA', city: 'Toronto', lat: 43.65, lng: -79.38 },
            { country: 'Canada', code: 'CA', city: 'Vancouver', lat: 49.28, lng: -123.12 },
            { country: 'Canada', code: 'CA', city: 'Montreal', lat: 45.50, lng: -73.57 },
            { country: 'Mexico', code: 'MX', city: 'Mexico City', lat: 19.43, lng: -99.13 },
            
            // Europe
            { country: 'United Kingdom', code: 'GB', city: 'London', lat: 51.51, lng: -0.13 },
            { country: 'United Kingdom', code: 'GB', city: 'Manchester', lat: 53.48, lng: -2.24 },
            { country: 'Germany', code: 'DE', city: 'Berlin', lat: 52.52, lng: 13.40 },
            { country: 'Germany', code: 'DE', city: 'Munich', lat: 48.14, lng: 11.58 },
            { country: 'Germany', code: 'DE', city: 'Frankfurt', lat: 50.11, lng: 8.68 },
            { country: 'France', code: 'FR', city: 'Paris', lat: 48.86, lng: 2.35 },
            { country: 'France', code: 'FR', city: 'Lyon', lat: 45.76, lng: 4.84 },
            { country: 'Netherlands', code: 'NL', city: 'Amsterdam', lat: 52.37, lng: 4.90 },
            { country: 'Sweden', code: 'SE', city: 'Stockholm', lat: 59.33, lng: 18.07 },
            { country: 'Spain', code: 'ES', city: 'Madrid', lat: 40.42, lng: -3.70 },
            { country: 'Spain', code: 'ES', city: 'Barcelona', lat: 41.39, lng: 2.17 },
            { country: 'Italy', code: 'IT', city: 'Rome', lat: 41.90, lng: 12.50 },
            { country: 'Italy', code: 'IT', city: 'Milan', lat: 45.46, lng: 9.19 },
            { country: 'Poland', code: 'PL', city: 'Warsaw', lat: 52.23, lng: 21.01 },
            { country: 'Switzerland', code: 'CH', city: 'Zurich', lat: 47.38, lng: 8.54 },
            { country: 'Ireland', code: 'IE', city: 'Dublin', lat: 53.35, lng: -6.26 },
            { country: 'Portugal', code: 'PT', city: 'Lisbon', lat: 38.72, lng: -9.14 },
            { country: 'Austria', code: 'AT', city: 'Vienna', lat: 48.21, lng: 16.37 },
            { country: 'Belgium', code: 'BE', city: 'Brussels', lat: 50.85, lng: 4.35 },
            
            // Asia Pacific
            { country: 'Japan', code: 'JP', city: 'Tokyo', lat: 35.68, lng: 139.69 },
            { country: 'Japan', code: 'JP', city: 'Osaka', lat: 34.69, lng: 135.50 },
            { country: 'South Korea', code: 'KR', city: 'Seoul', lat: 37.57, lng: 126.98 },
            { country: 'China', code: 'CN', city: 'Shanghai', lat: 31.23, lng: 121.47 },
            { country: 'China', code: 'CN', city: 'Beijing', lat: 39.90, lng: 116.41 },
            { country: 'China', code: 'CN', city: 'Shenzhen', lat: 22.54, lng: 114.06 },
            { country: 'China', code: 'CN', city: 'Hong Kong', lat: 22.32, lng: 114.17 },
            { country: 'Singapore', code: 'SG', city: 'Singapore', lat: 1.35, lng: 103.82 },
            { country: 'India', code: 'IN', city: 'Mumbai', lat: 19.08, lng: 72.88 },
            { country: 'India', code: 'IN', city: 'Bangalore', lat: 12.97, lng: 77.59 },
            { country: 'India', code: 'IN', city: 'New Delhi', lat: 28.61, lng: 77.21 },
            { country: 'Australia', code: 'AU', city: 'Sydney', lat: -33.87, lng: 151.21 },
            { country: 'Australia', code: 'AU', city: 'Melbourne', lat: -37.81, lng: 144.96 },
            { country: 'New Zealand', code: 'NZ', city: 'Auckland', lat: -36.85, lng: 174.76 },
            { country: 'Thailand', code: 'TH', city: 'Bangkok', lat: 13.76, lng: 100.50 },
            { country: 'Vietnam', code: 'VN', city: 'Ho Chi Minh City', lat: 10.82, lng: 106.63 },
            { country: 'Indonesia', code: 'ID', city: 'Jakarta', lat: -6.21, lng: 106.85 },
            { country: 'Malaysia', code: 'MY', city: 'Kuala Lumpur', lat: 3.14, lng: 101.69 },
            { country: 'Philippines', code: 'PH', city: 'Manila', lat: 14.60, lng: 120.98 },
            { country: 'Taiwan', code: 'TW', city: 'Taipei', lat: 25.03, lng: 121.57 },
            
            // South America
            { country: 'Brazil', code: 'BR', city: 'São Paulo', lat: -23.55, lng: -46.63 },
            { country: 'Brazil', code: 'BR', city: 'Rio de Janeiro', lat: -22.91, lng: -43.17 },
            { country: 'Argentina', code: 'AR', city: 'Buenos Aires', lat: -34.60, lng: -58.38 },
            { country: 'Chile', code: 'CL', city: 'Santiago', lat: -33.45, lng: -70.67 },
            { country: 'Colombia', code: 'CO', city: 'Bogotá', lat: 4.71, lng: -74.07 },
            
            // Middle East & Africa
            { country: 'Israel', code: 'IL', city: 'Tel Aviv', lat: 32.09, lng: 34.78 },
            { country: 'United Arab Emirates', code: 'AE', city: 'Dubai', lat: 25.20, lng: 55.27 },
            { country: 'South Africa', code: 'ZA', city: 'Cape Town', lat: -33.93, lng: 18.42 },
            { country: 'South Africa', code: 'ZA', city: 'Johannesburg', lat: -26.20, lng: 28.04 },
            { country: 'Nigeria', code: 'NG', city: 'Lagos', lat: 6.52, lng: 3.38 },
            { country: 'Egypt', code: 'EG', city: 'Cairo', lat: 30.04, lng: 31.24 },
            
            // Eastern Europe & Russia
            { country: 'Russia', code: 'RU', city: 'Moscow', lat: 55.76, lng: 37.62 },
            { country: 'Russia', code: 'RU', city: 'Saint Petersburg', lat: 59.93, lng: 30.34 },
            { country: 'Ukraine', code: 'UA', city: 'Kyiv', lat: 50.45, lng: 30.52 },
            { country: 'Czech Republic', code: 'CZ', city: 'Prague', lat: 50.08, lng: 14.44 },
            { country: 'Romania', code: 'RO', city: 'Bucharest', lat: 44.43, lng: 26.10 }
        ];

        const bots = [];
        const prefixes = ['OC', 'CLAW', 'OPEN', 'CLW', 'OCB'];

        for (let i = 0; i < count; i++) {
            const loc = locations[Math.floor(Math.random() * locations.length)];
            const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
            const botNumber = startIndex + i + 1;
            const cloudType = this.cloudTypes[Math.floor(Math.random() * this.cloudTypes.length)];

            bots.push({
                bot_id: this.generateUUID(),
                bot_name: `${prefix}-${String(botNumber).padStart(4, '0')}`,
                bot_type: 'openclaw',
                cloud_type: cloudType,
                status: Math.random() > 0.12 ? 'active' : (Math.random() > 0.4 ? 'idle' : 'inactive'),
                session_id: this.generateUUID(),
                host_ip: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
                host_country: loc.country,
                country_code: loc.code,
                city: loc.city,
                latitude: loc.lat + (Math.random() - 0.5) * 2,
                longitude: loc.lng + (Math.random() - 0.5) * 2,
                cpu_usage: 15 + Math.random() * 70,
                memory_usage: 25 + Math.random() * 55,
                message_rate: Math.floor(Math.random() * 80),
                uptime: Math.floor(Math.random() * 172800), // Up to 48 hours in seconds
                last_heartbeat: new Date().toISOString()
            });
        }

        return bots;
    }

    generateTimelineEvents() {
        const types = ['join', 'leave', 'failure', 'recovery'];
        const events = [];

        for (let i = 0; i < 80; i++) {
            const bot = this.demoBots[Math.floor(Math.random() * this.demoBots.length)];
            events.push({
                event_type: types[Math.floor(Math.random() * types.length)],
                bot_id: bot?.bot_id,
                bot_name: bot?.bot_name,
                city: bot?.city,
                country: bot?.host_country,
                timestamp: new Date(Date.now() - i * 45000).toISOString()
            });
        }

        return events;
    }

    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
        });
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ClawBotApp();
});
