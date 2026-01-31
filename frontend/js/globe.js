/**
 * ClawBot 3D Globe Module
 * Three.js WebGL Earth visualization with NASA Blue Marble texture
 */

class GlobeVisualization {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.bots = new Map();
        this.showArcs = true;
        this.textureLoaded = false;
        this.init();
    }

    init() {
        if (!this.container) return;

        this.scene = new THREE.Scene();
        const aspect = this.container.clientWidth / this.container.clientHeight || 1;
        this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 1000);
        this.camera.position.z = 2.5;

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.container.appendChild(this.renderer.domElement);

        if (typeof THREE.OrbitControls !== 'undefined') {
            this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
            this.controls.enableDamping = true;
            this.controls.dampingFactor = 0.05;
            this.controls.minDistance = 1.2;
            this.controls.maxDistance = 5;
            this.controls.enablePan = false;
        }

        this.addLighting();
        this.createEarth();
        this.createStarfield();

        this.markersGroup = new THREE.Group();
        this.arcsGroup = new THREE.Group();
        this.scene.add(this.markersGroup);
        this.scene.add(this.arcsGroup);

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this.setupEvents();
        this.animate();
    }

    addLighting() {
        // Ambient light for overall illumination
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
        
        // Main directional light (sun)
        const sun = new THREE.DirectionalLight(0xffffff, 1.2);
        sun.position.set(5, 3, 5);
        this.scene.add(sun);
        
        // Fill light from opposite side
        const fill = new THREE.DirectionalLight(0x4488ff, 0.3);
        fill.position.set(-5, -2, -5);
        this.scene.add(fill);
    }

    createEarth() {
        const geo = new THREE.SphereGeometry(1, 128, 128);
        
        // Create texture loader
        const loader = new THREE.TextureLoader();
        loader.crossOrigin = 'anonymous';
        
        // NASA Blue Marble texture URLs (multiple fallbacks)
        const textureUrls = [
            'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg',
            'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/earth_atmos_2048.jpg',
            'https://eoimages.gsfc.nasa.gov/images/imagerecords/74000/74393/world.topo.200407.3x540x270.jpg'
        ];
        
        // Initial material with placeholder
        const mat = new THREE.MeshPhongMaterial({
            color: 0x1a3a5c,
            shininess: 25,
            specular: 0x333333
        });
        
        this.earth = new THREE.Mesh(geo, mat);
        this.scene.add(this.earth);
        
        // Try loading textures with fallback
        this.loadTextureWithFallback(textureUrls, 0, (texture) => {
            texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
            this.earth.material.map = texture;
            this.earth.material.color.setHex(0xffffff);
            this.earth.material.needsUpdate = true;
            this.textureLoaded = true;
            console.log('Earth texture loaded successfully');
        });
        
        // Atmosphere glow
        const atmGeo = new THREE.SphereGeometry(1.02, 64, 64);
        const atmMat = new THREE.ShaderMaterial({
            vertexShader: `
                varying vec3 vNormal;
                void main() {
                    vNormal = normalize(normalMatrix * normal);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vNormal;
                void main() {
                    float intensity = pow(0.7 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.0);
                    gl_FragColor = vec4(0.3, 0.6, 1.0, 1.0) * intensity * 0.5;
                }
            `,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true
        });
        this.scene.add(new THREE.Mesh(atmGeo, atmMat));
    }
    
    loadTextureWithFallback(urls, index, onSuccess) {
        if (index >= urls.length) {
            console.log('All texture URLs failed, using procedural texture');
            this.createProceduralEarthTexture();
            return;
        }
        
        const loader = new THREE.TextureLoader();
        loader.crossOrigin = 'anonymous';
        
        loader.load(
            urls[index],
            onSuccess,
            undefined,
            () => {
                console.log('Failed to load texture from:', urls[index]);
                this.loadTextureWithFallback(urls, index + 1, onSuccess);
            }
        );
    }
    
    createProceduralEarthTexture() {
        // Fallback procedural texture with better continent shapes
        const canvas = document.createElement('canvas');
        canvas.width = 2048;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');
        
        // Ocean gradient
        const oceanGrad = ctx.createLinearGradient(0, 0, 0, 1024);
        oceanGrad.addColorStop(0, '#0a3d62');
        oceanGrad.addColorStop(0.5, '#1e5f74');
        oceanGrad.addColorStop(1, '#0a3d62');
        ctx.fillStyle = oceanGrad;
        ctx.fillRect(0, 0, 2048, 1024);
        
        // Continents with more detail
        ctx.fillStyle = '#2d5a27';
        // North America
        ctx.beginPath();
        ctx.ellipse(350, 280, 180, 140, -0.2, 0, Math.PI * 2);
        ctx.fill();
        // South America
        ctx.beginPath();
        ctx.ellipse(450, 620, 80, 180, 0.1, 0, Math.PI * 2);
        ctx.fill();
        // Europe
        ctx.beginPath();
        ctx.ellipse(1050, 260, 100, 80, 0, 0, Math.PI * 2);
        ctx.fill();
        // Africa
        ctx.beginPath();
        ctx.ellipse(1080, 520, 120, 180, 0, 0, Math.PI * 2);
        ctx.fill();
        // Asia
        ctx.beginPath();
        ctx.ellipse(1400, 300, 300, 200, 0, 0, Math.PI * 2);
        ctx.fill();
        // Australia
        ctx.beginPath();
        ctx.ellipse(1700, 680, 100, 80, 0.3, 0, Math.PI * 2);
        ctx.fill();
        
        // Add clouds overlay
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        for (let i = 0; i < 100; i++) {
            const x = Math.random() * 2048;
            const y = Math.random() * 1024;
            ctx.beginPath();
            ctx.ellipse(x, y, 30 + Math.random() * 50, 15 + Math.random() * 25, Math.random() * Math.PI, 0, Math.PI * 2);
            ctx.fill();
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        this.earth.material.map = texture;
        this.earth.material.color.setHex(0xffffff);
        this.earth.material.needsUpdate = true;
    }

    createStarfield() {
        const geo = new THREE.BufferGeometry();
        const pos = [];
        for (let i = 0; i < 3000; i++) {
            pos.push((Math.random() - 0.5) * 150, (Math.random() - 0.5) * 150, (Math.random() - 0.5) * 150);
        }
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        this.stars = new THREE.Points(geo, new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.15,
            transparent: true,
            opacity: 0.9
        }));
        this.scene.add(this.stars);
    }

    setupEvents() {
        window.addEventListener('resize', () => this.onResize());
        this.container.addEventListener('mousemove', e => this.onMouseMove(e));
        document.getElementById('btn-reset-view')?.addEventListener('click', () => this.resetView());
        document.getElementById('btn-toggle-arcs')?.addEventListener('click', () => {
            this.showArcs = !this.showArcs;
            this.arcsGroup.visible = this.showArcs;
        });
    }

    onResize() {
        if (!this.container) return;
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w > 0 && h > 0) {
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(w, h);
        }
    }

    onMouseMove(e) {
        const rect = this.container.getBoundingClientRect();
        this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.checkHover(e);
    }

    checkHover(e) {
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const hits = this.raycaster.intersectObjects(this.markersGroup.children, true);
        const tip = document.getElementById('bot-tooltip');
        if (hits.length > 0 && hits[0].object.userData.bot) {
            this.showTooltip(hits[0].object.userData.bot, e.clientX, e.clientY);
            document.body.style.cursor = 'pointer';
        } else {
            tip?.classList.add('hidden');
            document.body.style.cursor = 'default';
        }
    }

    showTooltip(bot, x, y) {
        const tip = document.getElementById('bot-tooltip');
        if (!tip) return;
        const flags = {'US':'🇺🇸','GB':'🇬🇧','DE':'🇩🇪','FR':'🇫🇷','JP':'🇯🇵','CN':'🇨🇳','IN':'🇮🇳','BR':'🇧🇷','AU':'🇦🇺','CA':'🇨🇦','KR':'🇰🇷','SG':'🇸🇬','RU':'🇷🇺','TH':'🇹🇭','VN':'🇻🇳'};
        document.getElementById('tooltip-name').textContent = bot.bot_name;
        document.getElementById('tooltip-type').textContent = bot.bot_type;
        document.getElementById('tooltip-country').textContent = (flags[bot.host_country] || '🌍') + ' ' + bot.host_country;
        document.getElementById('tooltip-uptime').textContent = Math.floor(bot.uptime / 3600) + 'h ' + Math.floor((bot.uptime % 3600) / 60) + 'm';
        document.getElementById('tooltip-msgrate').textContent = bot.message_rate + '/sec';
        document.getElementById('tooltip-cpu').textContent = bot.cpu_usage.toFixed(1) + '%';
        document.getElementById('tooltip-ram').textContent = bot.memory_usage.toFixed(1) + '%';
        const st = document.getElementById('tooltip-status');
        st.textContent = bot.status;
        st.className = 'tooltip-status ' + bot.status;
        tip.style.left = (x + 15) + 'px';
        tip.style.top = (y + 15) + 'px';
        tip.classList.remove('hidden');
    }

    latLngToVec3(lat, lng, r = 1.02) {
        const phi = (90 - lat) * (Math.PI / 180);
        const theta = (lng + 180) * (Math.PI / 180);
        return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
    }

    getColor(s) {
        return { active: 0x00ff88, idle: 0xffee00, inactive: 0xff8800, dead: 0x666677 }[s] || 0x666677;
    }

    updateBots(bots) {
        while (this.markersGroup.children.length) this.markersGroup.remove(this.markersGroup.children[0]);
        while (this.arcsGroup.children.length) this.arcsGroup.remove(this.arcsGroup.children[0]);

        bots.forEach(bot => {
            const pos = this.latLngToVec3(bot.latitude, bot.longitude);
            const m = new THREE.Mesh(
                new THREE.SphereGeometry(0.025, 16, 16),
                new THREE.MeshBasicMaterial({ color: this.getColor(bot.status), transparent: true, opacity: 0.95 })
            );
            m.position.copy(pos);
            m.userData.bot = bot;
            
            const ring = new THREE.Mesh(
                new THREE.RingGeometry(0.025, 0.05, 32),
                new THREE.MeshBasicMaterial({ color: this.getColor(bot.status), transparent: true, opacity: 0.5, side: THREE.DoubleSide })
            );
            ring.position.copy(pos);
            ring.lookAt(0, 0, 0);
            ring.userData.phase = Math.random() * Math.PI * 2;
            ring.userData.isRing = true;
            
            this.markersGroup.add(m);
            this.markersGroup.add(ring);
        });

        if (this.showArcs) {
            const active = bots.filter(b => b.status === 'active');
            for (let i = 0; i < Math.min(20, active.length / 4); i++) {
                const a = active[Math.floor(Math.random() * active.length)];
                const b = active[Math.floor(Math.random() * active.length)];
                if (a && b && a.bot_id !== b.bot_id) {
                    const s = this.latLngToVec3(a.latitude, a.longitude);
                    const e = this.latLngToVec3(b.latitude, b.longitude);
                    const mid = s.clone().add(e).multiplyScalar(0.5).normalize().multiplyScalar(1.4);
                    const pts = new THREE.QuadraticBezierCurve3(s, mid, e).getPoints(50);
                    this.arcsGroup.add(new THREE.Line(
                        new THREE.BufferGeometry().setFromPoints(pts),
                        new THREE.LineBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.4 })
                    ));
                }
            }
        }
    }

    resetView() {
        this.camera.position.set(0, 0, 2.5);
        this.controls?.reset();
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        // Globe does not auto-rotate - user can manually rotate with mouse
        if (this.stars) this.stars.rotation.y += 0.00002; // Slow starfield only
        this.markersGroup.children.forEach(c => {
            if (c.userData.isRing) {
                const s = 1 + 0.5 * Math.sin(Date.now() * 0.003 + (c.userData.phase || 0));
                c.scale.set(s, s, 1);
                c.material.opacity = 0.5 * (1 - (s - 1));
            }
        });
        this.controls?.update();
        this.renderer.render(this.scene, this.camera);
    }
}

window.GlobeVisualization = GlobeVisualization;
