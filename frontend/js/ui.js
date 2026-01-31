/**
 * OpenClaw UI Module
 * Handles metric updates, table rendering, charts, and timeline
 * Sorted by uptime, bar charts for analytics
 */

class DashboardUI {
    constructor() {
        this.msgRateHistory = [];
        this.maxHistorySize = 60;
    }
    
    updateMetrics(metrics) {
        this.animateValue('metric-total', metrics.total_bots);
        this.animateValue('metric-active', metrics.active_bots);
        this.animateValue('metric-idle', metrics.idle_bots);
        this.animateValue('metric-inactive', metrics.inactive_bots);
        this.animateValue('metric-dead', metrics.dead_bots);
        this.animateValue('metric-sessions', metrics.live_sessions);
        this.animateValue('metric-msgrate', metrics.messages_per_sec);
        
        // Update progress bars
        const total = metrics.total_bots || 1;
        this.setBarWidth('bar-active', (metrics.active_bots / total) * 100);
        this.setBarWidth('bar-idle', (metrics.idle_bots / total) * 100);
        this.setBarWidth('bar-inactive', (metrics.inactive_bots / total) * 100);
        this.setBarWidth('bar-dead', (metrics.dead_bots / total) * 100);
        
        // Update sparkline
        this.msgRateHistory.push(metrics.messages_per_sec);
        if (this.msgRateHistory.length > this.maxHistorySize) {
            this.msgRateHistory.shift();
        }
        this.renderSparkline();
    }
    
    animateValue(elementId, newValue) {
        const el = document.getElementById(elementId);
        if (!el) return;
        
        const current = parseInt(el.textContent.replace(/,/g, '')) || 0;
        const diff = newValue - current;
        const steps = 15;
        const stepValue = diff / steps;
        let step = 0;
        
        const animate = () => {
            step++;
            if (step <= steps) {
                el.textContent = Math.round(current + stepValue * step).toLocaleString();
                requestAnimationFrame(animate);
            } else {
                el.textContent = newValue.toLocaleString();
            }
        };
        
        if (Math.abs(diff) > 0) {
            requestAnimationFrame(animate);
        }
    }
    
    setBarWidth(elementId, percentage) {
        const el = document.getElementById(elementId);
        if (el) el.style.width = Math.min(100, percentage) + '%';
    }
    
    renderSparkline() {
        const container = document.getElementById('sparkline-msgrate');
        if (!container || this.msgRateHistory.length < 2) return;
        
        const width = container.clientWidth || 100;
        const height = container.clientHeight || 24;
        const max = Math.max(...this.msgRateHistory, 1);
        
        const points = this.msgRateHistory.map((v, i) => {
            const x = (i / (this.msgRateHistory.length - 1)) * width;
            const y = height - (v / max) * height;
            return `${x},${y}`;
        }).join(' ');
        
        container.innerHTML = `
            <svg width="100%" height="100%" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
                <polyline points="${points}" fill="none" stroke="#ff00ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        `;
    }
    
    updateBotsTable(bots) {
        const tbody = document.getElementById('bots-tbody');
        if (!tbody) return;
        
        const filter = document.getElementById('filter-type')?.value || 'all';
        let filtered = filter === 'all' ? bots : bots.filter(b => b.bot_type === filter);
        
        // Sort by uptime (descending - longest first)
        filtered.sort((a, b) => b.uptime - a.uptime);
        filtered = filtered.slice(0, 50);
        
        tbody.innerHTML = filtered.map((bot, i) => `
            <tr data-bot-id="${bot.bot_id}">
                <td>${i + 1}</td>
                <td class="bot-name">${bot.bot_name}</td>
                <td><span class="cloud-type-badge ${bot.cloud_type.toLowerCase()}">${bot.cloud_type}</span></td>
                <td>
                    <span class="country-flag">${this.getFlag(bot.country_code)}</span>
                    <span class="location-text">${bot.city}, ${bot.host_country}</span>
                </td>
                <td>${bot.cpu_usage.toFixed(1)}%</td>
                <td>${bot.memory_usage.toFixed(1)}%</td>
                <td>${bot.message_rate}</td>
                <td>${this.formatUptime(bot.uptime)}</td>
                <td><span class="status-badge ${bot.status}"><span class="pulse-dot"></span>${bot.status}</span></td>
            </tr>
        `).join('');
    }
    
    updateCharts(bots) {
        this.updateCountrySessionsChart(bots);
        this.updateCountryTimeChart(bots);
        this.updateCloudTypeChart(bots);
    }
    
    updateCountrySessionsChart(bots) {
        const container = document.getElementById('chart-country-sessions');
        if (!container) return;
        
        // Count sessions by country and calculate avg uptime
        const countryData = {};
        bots.filter(b => b.status !== 'dead').forEach(bot => {
            if (!countryData[bot.host_country]) {
                countryData[bot.host_country] = { count: 0, totalUptime: 0, code: bot.country_code };
            }
            countryData[bot.host_country].count++;
            countryData[bot.host_country].totalUptime += bot.uptime;
        });
        
        // Sort by count descending and take top 10
        const sorted = Object.entries(countryData)
            .sort((a, b) => b[1].count - a[1].count)
            .slice(0, 10);
        
        const max = sorted[0]?.[1].count || 1;
        const total = sorted.reduce((sum, [_, d]) => sum + d.count, 0);
        const colors = ['cyan', 'magenta', 'green', 'yellow', 'orange', 'red', 'cyan', 'magenta', 'green', 'yellow'];
        
        container.innerHTML = `
            <div class="bar-chart">
                ${sorted.map(([country, data], i) => {
                    const percent = ((data.count / total) * 100).toFixed(1);
                    const avgUptime = this.formatUptime(data.totalUptime / data.count);
                    return `
                    <div class="bar-row">
                        <div class="bar-tooltip">
                            <div class="tooltip-title">${this.getFlag(data.code)} ${country}</div>
                            <div class="tooltip-data">
                                <div class="tooltip-item"><span class="label">Sessions</span><span class="value">${data.count}</span></div>
                                <div class="tooltip-item"><span class="label">Share</span><span class="value">${percent}%</span></div>
                                <div class="tooltip-item"><span class="label">Avg Uptime</span><span class="value">${avgUptime}</span></div>
                            </div>
                        </div>
                        <span class="bar-label">${this.getFlag(data.code)} ${country}</span>
                        <div class="bar-wrapper">
                            <div class="bar-fill-chart ${colors[i % colors.length]}" style="width: ${(data.count / max) * 100}%"></div>
                        </div>
                        <span class="bar-value">${data.count}</span>
                    </div>
                `}).join('')}
            </div>
        `;
    }
    
    updateCountryTimeChart(bots) {
        const container = document.getElementById('chart-country-time');
        if (!container) return;
        
        // Sum uptime by country
        const countryData = {};
        bots.filter(b => b.status !== 'dead').forEach(bot => {
            if (!countryData[bot.host_country]) {
                countryData[bot.host_country] = { totalTime: 0, count: 0, code: bot.country_code };
            }
            countryData[bot.host_country].totalTime += bot.uptime;
            countryData[bot.host_country].count++;
        });
        
        // Sort by time descending and take top 10
        const sorted = Object.entries(countryData)
            .sort((a, b) => b[1].totalTime - a[1].totalTime)
            .slice(0, 10);
        
        const max = sorted[0]?.[1].totalTime || 1;
        const colors = ['magenta', 'cyan', 'yellow', 'green', 'red', 'orange', 'magenta', 'cyan', 'yellow', 'green'];
        
        container.innerHTML = `
            <div class="bar-chart">
                ${sorted.map(([country, data], i) => {
                    const avgUptime = this.formatUptime(data.totalTime / data.count);
                    return `
                    <div class="bar-row">
                        <div class="bar-tooltip">
                            <div class="tooltip-title">${this.getFlag(data.code)} ${country}</div>
                            <div class="tooltip-data">
                                <div class="tooltip-item"><span class="label">Total Time</span><span class="value">${this.formatUptimeShort(data.totalTime)}</span></div>
                                <div class="tooltip-item"><span class="label">Sessions</span><span class="value">${data.count}</span></div>
                                <div class="tooltip-item"><span class="label">Avg/Bot</span><span class="value">${avgUptime}</span></div>
                            </div>
                        </div>
                        <span class="bar-label">${this.getFlag(data.code)} ${country}</span>
                        <div class="bar-wrapper">
                            <div class="bar-fill-chart ${colors[i % colors.length]}" style="width: ${(data.totalTime / max) * 100}%"></div>
                        </div>
                        <span class="bar-value">${this.formatUptimeShort(data.totalTime)}</span>
                    </div>
                `}).join('')}
            </div>
        `;
    }
    
    updateCloudTypeChart(bots) {
        const container = document.getElementById('chart-cloud-type');
        if (!container) return;
        
        // Count sessions by cloud type with additional stats
        const cloudData = {};
        bots.filter(b => b.status !== 'dead').forEach(bot => {
            if (!cloudData[bot.cloud_type]) {
                cloudData[bot.cloud_type] = { count: 0, totalUptime: 0, totalCpu: 0, totalRam: 0 };
            }
            cloudData[bot.cloud_type].count++;
            cloudData[bot.cloud_type].totalUptime += bot.uptime;
            cloudData[bot.cloud_type].totalCpu += bot.cpu_usage;
            cloudData[bot.cloud_type].totalRam += bot.memory_usage;
        });
        
        // Sort by count descending
        const sorted = Object.entries(cloudData)
            .sort((a, b) => b[1].count - a[1].count);
        
        const max = sorted[0]?.[1].count || 1;
        const total = sorted.reduce((sum, [_, d]) => sum + d.count, 0);
        const colors = ['cyan', 'magenta', 'green', 'yellow', 'orange', 'red', 'cyan', 'magenta', 'green', 'yellow'];
        
        container.innerHTML = `
            <div class="bar-chart">
                ${sorted.map(([type, data], i) => {
                    const percent = ((data.count / total) * 100).toFixed(1);
                    const avgCpu = (data.totalCpu / data.count).toFixed(1);
                    const avgRam = (data.totalRam / data.count).toFixed(1);
                    return `
                    <div class="bar-row">
                        <div class="bar-tooltip">
                            <div class="tooltip-title">${type}</div>
                            <div class="tooltip-data">
                                <div class="tooltip-item"><span class="label">Sessions</span><span class="value">${data.count}</span></div>
                                <div class="tooltip-item"><span class="label">Share</span><span class="value">${percent}%</span></div>
                                <div class="tooltip-item"><span class="label">Avg CPU</span><span class="value">${avgCpu}%</span></div>
                                <div class="tooltip-item"><span class="label">Avg RAM</span><span class="value">${avgRam}%</span></div>
                            </div>
                        </div>
                        <span class="bar-label"><span class="cloud-type-badge ${type.toLowerCase()}">${type}</span></span>
                        <div class="bar-wrapper">
                            <div class="bar-fill-chart ${colors[i % colors.length]}" style="width: ${(data.count / max) * 100}%"></div>
                        </div>
                        <span class="bar-value">${data.count}</span>
                    </div>
                `}).join('')}
            </div>
        `;
    }
    
    getCountryCode(countryName) {
        const codes = {
            'United States': 'US', 'Canada': 'CA', 'Mexico': 'MX',
            'United Kingdom': 'GB', 'Germany': 'DE', 'France': 'FR',
            'Netherlands': 'NL', 'Sweden': 'SE', 'Spain': 'ES', 'Italy': 'IT',
            'Poland': 'PL', 'Switzerland': 'CH', 'Ireland': 'IE', 'Portugal': 'PT',
            'Austria': 'AT', 'Belgium': 'BE', 'Japan': 'JP', 'South Korea': 'KR',
            'China': 'CN', 'Singapore': 'SG', 'India': 'IN', 'Australia': 'AU',
            'New Zealand': 'NZ', 'Thailand': 'TH', 'Vietnam': 'VN', 'Indonesia': 'ID',
            'Malaysia': 'MY', 'Philippines': 'PH', 'Taiwan': 'TW', 'Brazil': 'BR',
            'Argentina': 'AR', 'Chile': 'CL', 'Colombia': 'CO', 'Israel': 'IL',
            'United Arab Emirates': 'AE', 'South Africa': 'ZA', 'Nigeria': 'NG',
            'Egypt': 'EG', 'Russia': 'RU', 'Ukraine': 'UA', 'Czech Republic': 'CZ',
            'Romania': 'RO'
        };
        return codes[countryName] || '';
    }
    
    updateTimeline(events) {
        const track = document.getElementById('timeline-track');
        if (!track || !events || events.length === 0) return;
        
        const maxHeight = 35;
        const eventCounts = {};
        
        events.forEach(e => {
            const key = e.event_type;
            eventCounts[key] = (eventCounts[key] || 0) + 1;
        });
        
        const max = Math.max(...Object.values(eventCounts), 1);
        
        track.innerHTML = events.slice(-100).map(e => {
            const h = Math.max(4, (eventCounts[e.event_type] / max) * maxHeight);
            const title = `${e.event_type.toUpperCase()}: ${e.bot_name || 'Unknown'} | ${e.city || ''}, ${e.country || ''}`;
            return `<div class="timeline-event ${e.event_type}" style="height:${h}px" title="${title}"></div>`;
        }).join('');
    }
    
    updateConnectionStatus(mode) {
        const el = document.getElementById('connection-status');
        
        if (el) {
            el.className = 'connection-status connected';
            el.querySelector('.status-text').textContent = 'LIVE';
        }
    }
    
    updateClock() {
        const el = document.getElementById('current-time');
        if (el) {
            const now = new Date();
            el.textContent = now.toLocaleTimeString('en-US', { hour12: false }) + ' UTC';
        }
    }
    
    getFlag(code) {
        const flags = {
            'US': '🇺🇸', 'GB': '🇬🇧', 'DE': '🇩🇪', 'FR': '🇫🇷', 'JP': '🇯🇵',
            'CN': '🇨🇳', 'IN': '🇮🇳', 'BR': '🇧🇷', 'AU': '🇦🇺', 'CA': '🇨🇦',
            'KR': '🇰🇷', 'SG': '🇸🇬', 'RU': '🇷🇺', 'MX': '🇲🇽', 'IT': '🇮🇹',
            'ES': '🇪🇸', 'NL': '🇳🇱', 'SE': '🇸🇪', 'TH': '🇹🇭', 'VN': '🇻🇳',
            'PL': '🇵🇱', 'CH': '🇨🇭', 'IE': '🇮🇪', 'PT': '🇵🇹', 'AT': '🇦🇹',
            'BE': '🇧🇪', 'NZ': '🇳🇿', 'ID': '🇮🇩', 'MY': '🇲🇾', 'PH': '🇵🇭',
            'TW': '🇹🇼', 'AR': '🇦🇷', 'CL': '🇨🇱', 'CO': '🇨🇴', 'IL': '🇮🇱',
            'AE': '🇦🇪', 'ZA': '🇿🇦', 'NG': '🇳🇬', 'EG': '🇪🇬', 'UA': '🇺🇦',
            'CZ': '🇨🇿', 'RO': '🇷🇴'
        };
        return flags[code] || '🌍';
    }
    
    formatUptime(seconds) {
        const d = Math.floor(seconds / 86400);
        const h = Math.floor((seconds % 86400) / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        if (d > 0) return `${d}d ${h}h`;
        return `${h}h ${m}m`;
    }
    
    formatUptimeShort(seconds) {
        const h = Math.floor(seconds / 3600);
        if (h > 1000) return `${(h/1000).toFixed(1)}Kh`;
        return `${h}h`;
    }
}

window.DashboardUI = DashboardUI;
