class StressVisualizer {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.model = null;
        this.mesh = null;
        this.stressData = null;
        this.deformation = null;
        this.autoRotate = true;
        this.showWireframe = false;
        this.pullForce = 0;
        this.originalPositions = null;
        this.deformationTime = 0;
        this.isAnimating = false;
        
        this.init();
        this.bindEvents();
        this.loadDefaultModel();
    }

    init() {
        const container = document.getElementById('canvas-container');
        const width = container.clientWidth;
        const height = container.clientHeight;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a1a);

        this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
        this.camera.position.set(5, 5, 5);

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.appendChild(this.renderer.domElement);

        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.autoRotate = this.autoRotate;
        this.controls.autoRotateSpeed = 1.0;

        const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
        this.scene.add(ambientLight);

        const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
        directionalLight.position.set(10, 10, 5);
        directionalLight.castShadow = true;
        this.scene.add(directionalLight);

        const pointLight1 = new THREE.PointLight(0x667eea, 0.5);
        pointLight1.position.set(-5, 3, -5);
        this.scene.add(pointLight1);

        const pointLight2 = new THREE.PointLight(0x764ba2, 0.5);
        pointLight2.position.set(5, -3, 5);
        this.scene.add(pointLight2);

        const gridHelper = new THREE.GridHelper(10, 20, 0x333333, 0x222222);
        this.scene.add(gridHelper);

        const axesHelper = new THREE.AxesHelper(3);
        this.scene.add(axesHelper);

        window.addEventListener('resize', () => this.onWindowResize());

        this.animate();
    }

    loadDefaultModel() {
        this.loadModel('/models/swallowtail.gltf');
    }

    async loadModel(modelPath) {
        this.showLoading(true);
        
        if (this.model) {
            this.scene.remove(this.model);
            this.model = null;
            this.mesh = null;
        }

        try {
            const loader = new THREE.GLTFLoader();
            
            try {
                const gltf = await new Promise((resolve, reject) => {
                    loader.load(
                        modelPath,
                        resolve,
                        undefined,
                        reject
                    );
                });
                
                this.model = gltf.scene;
                this.model.traverse((child) => {
                    if (child.isMesh) {
                        this.mesh = child;
                        child.castShadow = true;
                        child.receiveShadow = true;
                        
                        if (child.material) {
                            child.material = new THREE.MeshPhongMaterial({
                                color: 0xcccccc,
                                shininess: 50,
                                side: THREE.DoubleSide,
                                vertexColors: false
                            });
                        }
                    }
                });
            } catch (e) {
                console.log('GLTF model not found, using procedural model');
                this.createProceduralModel();
            }
            
            if (!this.mesh && this.model) {
                this.model.traverse((child) => {
                    if (child.isMesh && !this.mesh) {
                        this.mesh = child;
                    }
                });
            }
            
            if (this.model) {
                this.scene.add(this.model);
            }
            
            this.saveOriginalPositions();
            
        } catch (error) {
            console.error('Error loading model:', error);
            this.createProceduralModel();
        } finally {
            this.showLoading(false);
        }
    }

    createProceduralModel() {
        const structureType = document.getElementById('structureSelect').value;
        let geometry;

        switch (structureType) {
            case '1':
                geometry = this.createSwallowtailGeometry();
                break;
            case '2':
                geometry = this.createThroughTenonGeometry();
                break;
            case '3':
                geometry = this.createDovetailGeometry();
                break;
            default:
                geometry = new THREE.BoxGeometry(2, 1, 2);
        }

        const material = new THREE.MeshPhongMaterial({
            color: 0xcccccc,
            shininess: 50,
            side: THREE.DoubleSide,
            vertexColors: false
        });

        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        
        this.model = new THREE.Group();
        this.model.add(this.mesh);
        this.scene.add(this.model);
        
        this.saveOriginalPositions();
    }

    createSwallowtailGeometry() {
        const shape = new THREE.Shape();
        
        shape.moveTo(-1, -0.5);
        shape.lineTo(-0.7, 0.5);
        shape.lineTo(0.7, 0.5);
        shape.lineTo(1, -0.5);
        shape.lineTo(-1, -0.5);

        const extrudeSettings = {
            steps: 10,
            depth: 2,
            bevelEnabled: true,
            bevelThickness: 0.05,
            bevelSize: 0.05,
            bevelSegments: 5
        };

        const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        geometry.center();
        geometry.computeVertexNormals();
        return geometry;
    }

    createThroughTenonGeometry() {
        const group = new THREE.Group();
        
        const mortiseGeo = new THREE.BoxGeometry(3, 0.8, 2);
        const mortiseMat = new THREE.MeshPhongMaterial({ color: 0xcccccc });
        const mortise = new THREE.Mesh(mortiseGeo, mortiseMat);
        mortise.position.x = -0.5;
        group.add(mortise);
        
        const tenonGeo = new THREE.BoxGeometry(2, 0.6, 1.8);
        const tenonMat = new THREE.MeshPhongMaterial({ color: 0xdddddd });
        const tenon = new THREE.Mesh(tenonGeo, tenonMat);
        tenon.position.x = 1.2;
        group.add(tenon);
        
        const mergedGeometry = new THREE.Geometry();
        group.traverse((child) => {
            if (child.isMesh) {
                child.updateMatrix();
                mergedGeometry.merge(child.geometry, child.matrix);
            }
        });
        
        mergedGeometry.computeVertexNormals();
        return mergedGeometry;
    }

    createDovetailGeometry() {
        const shape = new THREE.Shape();
        
        shape.moveTo(-1, -0.4);
        shape.lineTo(-0.8, 0.4);
        shape.lineTo(-0.3, 0.4);
        shape.lineTo(0, 0.5);
        shape.lineTo(0.3, 0.4);
        shape.lineTo(0.8, 0.4);
        shape.lineTo(1, -0.4);
        shape.lineTo(-1, -0.4);

        const extrudeSettings = {
            steps: 8,
            depth: 1.5,
            bevelEnabled: true,
            bevelThickness: 0.03,
            bevelSize: 0.03,
            bevelSegments: 3
        };

        const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        geometry.center();
        geometry.computeVertexNormals();
        return geometry;
    }

    async fetchStressData(applyDeformation = true) {
        const structureId = document.getElementById('structureSelect').value;
        const angleX = document.getElementById('angleX').value;
        const angleY = document.getElementById('angleY').value;
        const force = document.getElementById('force').value;
        const pullForce = document.getElementById('pullForce').value;

        try {
            const response = await fetch(
                `/api/v1/mesh/stress?structure_id=${structureId}&angle_x=${angleX}&angle_y=${angleY}&force=${force}&pull_force=${pullForce}`
            );
            const result = await response.json();
            
            if (result.code === 0) {
                this.stressData = result.data;
                this.updateStressVisualization();
                this.updateInfoPanel();
                
                if (applyDeformation && result.data.deformation) {
                    this.deformation = result.data.deformation;
                    this.isAnimating = this.deformation.wobble > 0 || this.deformation.is_breaking;
                }
            } else {
                console.error('API Error:', result.message);
                this.applySimulatedStress();
            }
        } catch (error) {
            console.error('Fetch error:', error);
            this.applySimulatedStress();
        }
    }

    async updatePullForce(pullForce) {
        this.pullForce = pullForce;
        this.updatePullStatus(pullForce);
        
        const structureId = document.getElementById('structureSelect').value;
        const angleX = document.getElementById('angleX').value;
        const angleY = document.getElementById('angleY').value;
        const force = document.getElementById('force').value;

        try {
            const response = await fetch(
                `/api/v1/mesh/stress?structure_id=${structureId}&angle_x=${angleX}&angle_y=${angleY}&force=${force}&pull_force=${pullForce}`
            );
            const result = await response.json();
            
            if (result.code === 0) {
                this.stressData = result.data;
                this.deformation = result.data.deformation;
                this.isAnimating = this.deformation.wobble > 0 || this.deformation.is_breaking;
                
                this.updateStressVisualization();
                this.updateInfoPanel();
            }
        } catch (error) {
            console.error('Fetch error:', error);
            
            const pullFactor = pullForce / 100;
            this.deformation = {
                stretch: pullFactor * 0.3,
                twist: pullFactor * Math.PI * 0.25,
                shear: pullFactor * 0.15,
                wobble: pullFactor * 0.1,
                weak_point: { x: 0.5, y: 0.5, z: 0.5 },
                is_breaking: pullForce > 80,
                pull_factor: pullFactor
            };
            this.isAnimating = this.deformation.wobble > 0 || this.deformation.is_breaking;
        }
    }

    applySimulatedStress() {
        if (!this.mesh || !this.mesh.geometry) return;

        const geometry = this.mesh.geometry;
        const positions = geometry.attributes.position;
        const vertexCount = positions.count;
        
        const colors = [];
        const angleX = parseFloat(document.getElementById('angleX').value);
        const angleY = parseFloat(document.getElementById('angleY').value);
        const force = parseFloat(document.getElementById('force').value);
        
        for (let i = 0; i < vertexCount; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            const z = positions.getZ(i);
            
            const distance = Math.sqrt(x * x + y * y + z * z);
            const angleEffect = Math.sin((angleX + angleY) * Math.PI / 180) * 0.3;
            const forceEffect = force / 200;
            
            let stress = (distance / 3) * (0.5 + angleEffect) * forceEffect;
            stress = Math.max(0, Math.min(1, stress + (Math.random() - 0.5) * 0.1));
            
            const color = this.getStressColor(stress);
            colors.push(color.r, color.g, color.b);
        }
        
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.attributes.color.needsUpdate = true;
        
        if (this.mesh.material) {
            this.mesh.material.vertexColors = true;
            this.mesh.material.needsUpdate = true;
        }
        
        document.getElementById('minStress').textContent = '0.00';
        document.getElementById('maxStress').textContent = '1.00';
        document.getElementById('vertexCount').textContent = vertexCount;
    }

    interpolateStressIDW(targetX, targetY, targetZ, stressPoints, power = 2) {
        let weightedSum = 0;
        let weightSum = 0;
        const epsilon = 1e-6;
        
        for (const point of stressPoints) {
            const dx = targetX - point.x;
            const dy = targetY - point.y;
            const dz = targetZ - point.z;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            
            if (dist < epsilon) {
                return point.stress;
            }
            
            const weight = 1 / Math.pow(dist, power);
            weightedSum += weight * point.stress;
            weightSum += weight;
        }
        
        return weightSum > 0 ? weightedSum / weightSum : 0.5;
    }

    interpolateStressBilinear(targetX, targetY, targetZ, stressPoints) {
        const sortedByX = [...stressPoints].sort((a, b) => Math.abs(a.x - targetX) - Math.abs(b.x - targetX));
        const sortedByY = [...stressPoints].sort((a, b) => Math.abs(a.y - targetY) - Math.abs(b.y - targetY));
        const sortedByZ = [...stressPoints].sort((a, b) => Math.abs(a.z - targetZ) - Math.abs(b.z - targetZ));
        
        const nearestX = sortedByX.slice(0, Math.min(4, sortedByX.length));
        const nearestY = sortedByY.slice(0, Math.min(4, sortedByY.length));
        const nearestZ = sortedByZ.slice(0, Math.min(4, sortedByZ.length));
        
        const candidates = new Set();
        nearestX.forEach(p => candidates.add(p));
        nearestY.forEach(p => candidates.add(p));
        nearestZ.forEach(p => candidates.add(p));
        
        const candidateArray = Array.from(candidates);
        
        if (candidateArray.length === 0) return 0.5;
        if (candidateArray.length === 1) return candidateArray[0].stress;
        
        let totalWeight = 0;
        let weightedStress = 0;
        
        for (const point of candidateArray) {
            const dist = Math.sqrt(
                (targetX - point.x) ** 2 + 
                (targetY - point.y) ** 2 + 
                (targetZ - point.z) ** 2
            );
            const weight = 1 / (dist + 0.01);
            totalWeight += weight;
            weightedStress += weight * point.stress;
        }
        
        return weightedStress / totalWeight;
    }

    buildSpatialGrid(stressPoints, gridSize = 0.5) {
        const grid = new Map();
        
        for (const point of stressPoints) {
            const gx = Math.floor(point.x / gridSize);
            const gy = Math.floor(point.y / gridSize);
            const gz = Math.floor(point.z / gridSize);
            const key = `${gx},${gy},${gz}`;
            
            if (!grid.has(key)) {
                grid.set(key, []);
            }
            grid.get(key).push(point);
        }
        
        return grid;
    }

    getNearbyPointsFromGrid(grid, targetX, targetY, targetZ, gridSize = 0.5) {
        const gx = Math.floor(targetX / gridSize);
        const gy = Math.floor(targetY / gridSize);
        const gz = Math.floor(targetZ / gridSize);
        
        const nearby = [];
        
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dz = -1; dz <= 1; dz++) {
                    const key = `${gx + dx},${gy + dy},${gz + dz}`;
                    if (grid.has(key)) {
                        nearby.push(...grid.get(key));
                    }
                }
            }
        }
        
        return nearby.length > 0 ? nearby : Array.from(grid.values()).flat().slice(0, 20);
    }

    updateStressVisualization() {
        if (!this.mesh || !this.stressData || !this.stressData.vertices) {
            console.warn('Missing mesh or stress data');
            return;
        }

        const geometry = this.mesh.geometry;
        if (!geometry.attributes.position) {
            console.error('Geometry missing position attribute');
            return;
        }

        const positions = geometry.attributes.position;
        const vertexCount = positions.count;
        
        if (vertexCount === 0) {
            console.warn('No vertices in geometry');
            return;
        }

        const stressPoints = this.stressData.vertices;
        if (stressPoints.length === 0) {
            console.warn('No stress points available, using simulated data');
            this.applySimulatedStress();
            return;
        }

        const spatialGrid = this.buildSpatialGrid(stressPoints, 0.3);
        
        const colors = new Float32Array(vertexCount * 3);
        const minStress = this.stressData.stress_range.min;
        const maxStress = this.stressData.stress_range.max;
        const stressRange = maxStress - minStress || 1;
        
        const stressArray = new Float32Array(vertexCount);
        
        for (let i = 0; i < vertexCount; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            const z = positions.getZ(i);
            
            const nearbyPoints = this.getNearbyPointsFromGrid(spatialGrid, x, y, z, 0.3);
            let stress;
            
            if (nearbyPoints.length >= 4) {
                stress = this.interpolateStressIDW(x, y, z, nearbyPoints, 2);
            } else if (nearbyPoints.length >= 2) {
                stress = this.interpolateStressBilinear(x, y, z, nearbyPoints);
            } else {
                stress = nearbyPoints.length > 0 ? nearbyPoints[0].stress : 0.5;
            }
            
            stressArray[i] = stress;
            
            const normalizedStress = Math.max(0, Math.min(1, (stress - minStress) / stressRange));
            const color = this.getStressColor(normalizedStress);
            
            const colorIndex = i * 3;
            colors[colorIndex] = color.r;
            colors[colorIndex + 1] = color.g;
            colors[colorIndex + 2] = color.b;
        }
        
        if (!geometry.attributes.color) {
            geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        } else {
            geometry.attributes.color.array.set(colors);
            geometry.attributes.color.needsUpdate = true;
        }
        
        geometry.attributes.color.needsUpdate = true;
        
        if (this.mesh.material) {
            if (Array.isArray(this.mesh.material)) {
                this.mesh.material.forEach(mat => {
                    mat.vertexColors = true;
                    mat.needsUpdate = true;
                });
            } else {
                this.mesh.material.vertexColors = true;
                this.mesh.material.needsUpdate = true;
            }
        }
        
        const actualMin = Math.min(...stressArray);
        const actualMax = Math.max(...stressArray);
        console.log(`Stress interpolation complete - min: ${actualMin.toFixed(3)}, max: ${actualMax.toFixed(3)}, vertices: ${vertexCount}`);
    }

    getStressColor(stress) {
        stress = Math.max(0, Math.min(1, stress));
        
        let r, g, b;
        
        if (stress < 0.25) {
            const t = stress / 0.25;
            r = 0;
            g = t * 0.8;
            b = 1;
        } else if (stress < 0.5) {
            const t = (stress - 0.25) / 0.25;
            r = 0;
            g = 0.8 + t * 0.2;
            b = 1 - t;
        } else if (stress < 0.75) {
            const t = (stress - 0.5) / 0.25;
            r = t;
            g = 1 - t * 0.5;
            b = 0;
        } else {
            const t = (stress - 0.75) / 0.25;
            r = 1;
            g = 0.5 - t * 0.5;
            b = 0;
        }
        
        return { r, g, b };
    }

    saveOriginalPositions() {
        if (!this.mesh || !this.mesh.geometry) return;
        
        const positions = this.mesh.geometry.attributes.position;
        this.originalPositions = new Float32Array(positions.array);
    }

    applyDeformation(deformation) {
        if (!this.mesh || !this.mesh.geometry || !this.originalPositions) return;
        
        const positions = this.mesh.geometry.attributes.position;
        const vertexCount = positions.count;
        const time = this.deformationTime;
        
        const stretch = deformation.stretch || 0;
        const twist = deformation.twist || 0;
        const shear = deformation.shear || 0;
        const wobble = deformation.wobble || 0;
        const weakPoint = deformation.weak_point || { x: 0.5, y: 0.5, z: 0.5 };
        const isBreaking = deformation.is_breaking || false;
        const pullFactor = deformation.pull_factor || 0;
        
        const maxDist = 3;
        const bendAmount = pullFactor * 0.8;
        
        for (let i = 0; i < vertexCount; i++) {
            const idx = i * 3;
            
            let x = this.originalPositions[idx];
            let y = this.originalPositions[idx + 1];
            let z = this.originalPositions[idx + 2];
            
            const distFromCenter = Math.sqrt(x * x + z * z);
            const distFactor = distFromCenter / maxDist;
            
            const distToWeak = Math.sqrt(
                (x - weakPoint.x) ** 2 + 
                (y - weakPoint.y) ** 2 + 
                (z - weakPoint.z) ** 2
            );
            const weakFactor = Math.exp(-distToWeak * 3) * pullFactor;
            
            const strongStretch = 1 + stretch * 2.5 * (0.3 + distFactor * 0.7);
            x *= strongStretch;
            z *= strongStretch;
            y *= 1 + stretch * 0.8;
            
            const strongTwist = twist * 2 * (0.2 + distFactor * 0.8 + weakFactor * 2);
            const cosT = Math.cos(strongTwist);
            const sinT = Math.sin(strongTwist);
            const newX = cosT * x - sinT * z;
            const newZ = sinT * x + cosT * z;
            x = newX;
            z = newZ;
            
            z += y * shear * 4;
            x += z * shear * 2;
            
            const bendY = Math.sin(distFactor * Math.PI * bendAmount) * bendAmount * 1.5;
            y += bendY;
            
            if (wobble > 0) {
                const wobbleX = Math.sin(time * 8 + y * 8 + z * 5) * wobble * 2 * (0.4 + weakFactor * 0.6);
                const wobbleY = Math.cos(time * 6 + x * 6 + z * 4) * wobble * 1.5 * (0.4 + weakFactor * 0.6);
                const wobbleZ = Math.sin(time * 7 + x * 7 + y * 3) * wobble * (0.3 + weakFactor * 0.7);
                x += wobbleX;
                y += wobbleY;
                z += wobbleZ;
            }
            
            if (weakFactor > 0.1) {
                const crackAmount = weakFactor * 0.3;
                x += (Math.sin(x * 30 + time * 15) * 0.5 + 0.5) * crackAmount;
                y += (Math.cos(z * 25 + time * 12) * 0.5 + 0.5) * crackAmount * 0.5;
                z += (Math.sin(y * 35 + time * 18) * 0.5 + 0.5) * crackAmount * 0.5;
            }
            
            if (isBreaking) {
                const breakShake = Math.sin(time * 30) * 0.05 * pullFactor;
                x += breakShake * (1 + weakFactor * 2);
                y += breakShake * 0.7 * (1 + weakFactor * 2);
                z += breakShake * 0.5 * (1 + weakFactor * 2);
                
                if (Math.random() < 0.01 * pullFactor) {
                    x += (Math.random() - 0.5) * 0.1;
                    y += (Math.random() - 0.5) * 0.05;
                    z += (Math.random() - 0.5) * 0.05;
                }
            }
            
            positions.array[idx] = x;
            positions.array[idx + 1] = y;
            positions.array[idx + 2] = z;
        }
        
        positions.needsUpdate = true;
        this.mesh.geometry.computeVertexNormals();
    }

    resetDeformation() {
        if (!this.mesh || !this.mesh.geometry || !this.originalPositions) return;
        
        const positions = this.mesh.geometry.attributes.position;
        positions.array.set(this.originalPositions);
        positions.needsUpdate = true;
        this.mesh.geometry.computeVertexNormals();
    }

    updatePullStatus(pullForce) {
        const statusEl = document.getElementById('pullStatus');
        if (!statusEl) return;
        
        statusEl.className = '';
        
        if (pullForce < 30) {
            statusEl.className = 'status-ok';
            statusEl.textContent = '正常状态';
        } else if (pullForce < 60) {
            statusEl.className = 'status-warning';
            statusEl.textContent = '轻微变形';
        } else if (pullForce < 80) {
            statusEl.className = 'status-danger';
            statusEl.textContent = '结构扭曲！';
        } else {
            statusEl.className = 'status-breaking';
            statusEl.textContent = '即将断裂！';
        }
    }

    updateInfoPanel() {
        if (!this.stressData) return;
        
        document.getElementById('minStress').textContent = 
            this.stressData.stress_range.min.toFixed(3);
        document.getElementById('maxStress').textContent = 
            this.stressData.stress_range.max.toFixed(3);
        document.getElementById('vertexCount').textContent = 
            this.stressData.vertices.length;
    }

    bindEvents() {
        document.getElementById('applyBtn').addEventListener('click', () => {
            this.fetchStressData();
        });

        document.getElementById('resetBtn').addEventListener('click', () => {
            this.resetView();
        });

        document.getElementById('structureSelect').addEventListener('change', (e) => {
            this.loadModelByStructure(e.target.value);
        });

        document.getElementById('angleX').addEventListener('input', (e) => {
            document.getElementById('angleXValue').textContent = e.target.value;
        });

        document.getElementById('angleY').addEventListener('input', (e) => {
            document.getElementById('angleYValue').textContent = e.target.value;
        });

        document.getElementById('force').addEventListener('input', (e) => {
            document.getElementById('forceValue').textContent = e.target.value;
        });

        document.getElementById('pullForce').addEventListener('input', (e) => {
            const value = parseInt(e.target.value);
            document.getElementById('pullForceValue').textContent = value;
            this.updatePullForce(value);
        });

        document.getElementById('autoRotate').addEventListener('change', (e) => {
            this.autoRotate = e.target.checked;
            this.controls.autoRotate = this.autoRotate;
        });

        document.getElementById('showWireframe').addEventListener('change', (e) => {
            this.showWireframe = e.target.checked;
            if (this.mesh && this.mesh.material) {
                this.mesh.material.wireframe = this.showWireframe;
            }
        });
    }

    loadModelByStructure(structureId) {
        const modelPaths = {
            '1': '/models/swallowtail.gltf',
            '2': '/models/through-tenon.gltf',
            '3': '/models/dovetail.gltf'
        };
        
        this.loadModel(modelPaths[structureId] || '/models/swallowtail.gltf');
    }

    resetView() {
        this.camera.position.set(5, 5, 5);
        this.controls.reset();
        
        this.deformation = null;
        this.isAnimating = false;
        this.resetDeformation();
        
        document.getElementById('pullForce').value = 0;
        document.getElementById('pullForceValue').textContent = 0;
        this.updatePullStatus(0);
        
        if (this.mesh && this.mesh.geometry) {
            this.mesh.geometry.deleteAttribute('color');
            if (this.mesh.material) {
                this.mesh.material.vertexColors = false;
                this.mesh.material.color.setHex(0xcccccc);
                this.mesh.material.needsUpdate = true;
            }
        }
        
        document.getElementById('minStress').textContent = '--';
        document.getElementById('maxStress').textContent = '--';
        document.getElementById('vertexCount').textContent = '--';
    }

    showLoading(show) {
        const loading = document.getElementById('loading');
        if (show) {
            loading.classList.remove('hidden');
        } else {
            loading.classList.add('hidden');
        }
    }

    onWindowResize() {
        const container = document.getElementById('canvas-container');
        const width = container.clientWidth;
        const height = container.clientHeight;
        
        this.camera.aspect = width / height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height);
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        
        if (this.isAnimating && this.deformation) {
            this.deformationTime += 0.016;
            this.applyDeformation(this.deformation);
        } else if (this.deformation && this.deformation.stretch > 0) {
            this.applyDeformation(this.deformation);
        }
        
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.stressVisualizer = new StressVisualizer();
});
