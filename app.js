import { createApp, ref, onMounted, computed, watch, nextTick } from 'vue';
createApp({
    setup() {
        const mindmapCanvas = ref(null);
        const nodes = ref([]);
        const activeNode = ref(null);
        const inputNodeText = ref('');
        const selectedCategory = ref('Habits/Choices');
        const timelineMode = ref(false);
        const editingMode = ref(false);
        const currentMode = ref('construction');
        const reflectionText = ref('');
        const selectedQuestion = ref('');
        const nodeDate = ref(new Date().toISOString().slice(0, 10));
        const settingsOpen = ref(false);
        const defaultSettings = {
            canvasBackground: '#0f172a',
            canvasText: '#cbd5e1',
            nodeBackground: '#1e293b',
            nodeText: '#f1f5f9',
            nodeShadow: '#6366f1',
            shadowBlur: 8,
            mapFontFamily: 'system-ui, sans-serif',
            mapFontSize: 12
        };
        const settings = ref({ ...defaultSettings });
        const themePresets = {
            Midnight: { ...defaultSettings },
            Forest: { ...defaultSettings, canvasBackground: '#10231d', nodeBackground: '#19352c', nodeText: '#dcfce7', nodeShadow: '#34d399', canvasText: '#bbf7d0' },
            Paper: { ...defaultSettings, canvasBackground: '#f8fafc', nodeBackground: '#ffffff', nodeText: '#172033', nodeShadow: '#64748b', canvasText: '#334155', mapFontFamily: 'Georgia, serif' }
        };
        const themeName = ref('Midnight');

        const modes = [
            { id: 'construction', label: 'Construction', activeClass: 'bg-indigo-600 text-white' },
            { id: 'reflection', label: 'Reflect', activeClass: 'bg-emerald-600 text-white' },
            { id: 'timeline', label: 'Timeline', activeClass: 'bg-sky-600 text-white' }
        ];

        const reflectionPrompts = {
            'Career/Finance': ['What decision affected this?', 'What resource was missing?', 'What is within your control now?'],
            'Habits/Choices': ['What repeated choice led here?', 'What cue or trigger was present?', 'What small habit could change this?'],
            'External Factors': ['What outside event contributed?', 'How did you respond to it?', 'What support could reduce its impact?'],
            'Mindset/Mental': ['What belief shaped this?', 'What emotion was present?', 'What perspective might help next?'],
            'Core Root': ['What feels most important about this?', 'What pattern do you notice?', 'What would moving forward look like?']
        };

        const categories = {
            'Career/Finance': '#ef4444',
            'Habits/Choices': '#f97316',
            'External Factors': '#3b82f6',
            'Mindset/Mental': '#10b981'
        };

        const panOffset = ref({ x: 0, y: 0 });
        const zoom = ref(1);
        let isPanning = false;
        let startPanPos = { x: 0, y: 0 };

        const loadMapData = () => {
            const raw = localStorage.getItem('accountability_nodes');
            if (raw) {
                try {
                    nodes.value = JSON.parse(raw);
                } catch (e) {
                    nodes.value = [];
                }
            }
        };

        const loadSettings = () => {
            const raw = localStorage.getItem('accountability_settings');
            if (!raw) return;
            try {
                settings.value = { ...defaultSettings, ...JSON.parse(raw) };
            } catch (e) {
                settings.value = { ...defaultSettings };
            }
        };

        const saveSettings = () => localStorage.setItem('accountability_settings', JSON.stringify(settings.value));
        const applyTheme = (name) => { settings.value = { ...themePresets[name] }; };
        const resetSettings = () => { themeName.value = 'Midnight'; applyTheme(themeName.value); };

        const saveMapData = () => {
            localStorage.setItem('accountability_nodes', JSON.stringify(nodes.value));
        };

        watch(nodes, saveMapData, { deep: true });
        watch(editingMode, () => updateCanvas());
        watch(settings, () => { saveSettings(); updateCanvas(); }, { deep: true });

        const reflectionQuestions = computed(() => reflectionPrompts[activeNode.value?.category] || reflectionPrompts['Core Root']);

        const setMode = (mode) => {
            currentMode.value = mode;
            timelineMode.value = mode === 'timeline';
            if (mode !== 'reflection') {
                reflectionText.value = '';
                selectedQuestion.value = '';
            }
            if (mode !== 'construction') editingMode.value = false;
            if (mode !== 'timeline') nextTick(() => updateCanvas());
        };

        const timestampForDate = (date) => new Date(`${date}T12:00:00`).getTime();

        const addNode = () => {
            if (!inputNodeText.value.trim()) return;
            if (nodes.value.length > 0 && !activeNode.value) return;

            const newNode = {
                id: Date.now(),
                parentId: activeNode.value ? activeNode.value.id : null,
                text: inputNodeText.value.trim(),
                category: nodes.value.length === 0 ? 'Core Root' : selectedCategory.value,
                color: nodes.value.length === 0 ? '#818cf8' : categories[selectedCategory.value],
                timestamp: timestampForDate(nodeDate.value),
                x: 0,
                y: 0
            };

            nodes.value.push(newNode);
            inputNodeText.value = '';
            if (!activeNode.value) activeNode.value = newNode;
            updateCanvas();
        };

        const addReflectionNode = () => {
            if (!activeNode.value || !reflectionText.value.trim() || !selectedQuestion.value) return;
            nodes.value.push({
                id: Date.now(),
                parentId: activeNode.value.id,
                text: reflectionText.value.trim(),
                prompt: selectedQuestion.value,
                category: activeNode.value.category,
                color: ['#34d399', '#2dd4bf', '#22d3ee', '#38bdf8'][nodes.value.filter(node => node.parentId === activeNode.value.id).length % 4],
                timestamp: timestampForDate(nodeDate.value),
                x: 0,
                y: 0
            });
            reflectionText.value = '';
            selectedQuestion.value = '';
            updateCanvas();
        };

        const finishChildren = () => {
            activeNode.value = null;
            inputNodeText.value = '';
            updateCanvas();
        };

        const pruneBranch = (nodeId) => {
            const children = nodes.value.filter(n => n.parentId === nodeId);
            children.forEach(child => pruneBranch(child.id));
            nodes.value = nodes.value.filter(n => n.id !== nodeId);
        };

        const calculateLayout = (ctx) => {
            if (nodes.value.length === 0) return;
            const root = nodes.value.find(n => n.parentId === null);
            if (!root) return;

            root.x = ctx.canvas.width / 2;
            root.y = 70;

            const positionChildren = (parentNode) => {
                const children = nodes.value.filter(n => n.parentId === parentNode.id);
                if (children.length === 0) return;

                const spacing = 190;
                const totalWidth = (children.length - 1) * spacing;
                let startX = parentNode.x - (totalWidth / 2);

                children.forEach((child, index) => {
                    child.x = startX + (index * spacing);
                    child.y = parentNode.y + 130;
                    positionChildren(child);
                });
            };
            positionChildren(root);
        };

        const updateCanvas = () => {
            const canvas = mindmapCanvas.value;
            if (!canvas || timelineMode.value) return;
            const ctx = canvas.getContext('2d');

            if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) {
                canvas.width = canvas.clientWidth;
                canvas.height = canvas.clientHeight;
                    }

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.save();
            ctx.translate(panOffset.value.x, panOffset.value.y);
            ctx.scale(zoom.value, zoom.value);

            calculateLayout(ctx);

            nodes.value.forEach(node => {
                if (node.parentId !== null) {
                    const parent = nodes.value.find(n => n.id === node.parentId);
                    if (parent) {
                        ctx.beginPath();
                        ctx.moveTo(parent.x, parent.y);
                        ctx.bezierCurveTo(parent.x, parent.y + 50, node.x, node.y - 50, node.x, node.y);
                        ctx.strokeStyle = node.color + '66';
                        ctx.lineWidth = 2.5;
                        ctx.stroke();
                    }
                }
            });

            nodes.value.forEach(node => {
                const isSelected = activeNode.value && activeNode.value.id === node.id;

                ctx.fillStyle = settings.value.nodeBackground;
                ctx.shadowColor = settings.value.nodeShadow;
                ctx.shadowBlur = isSelected ? settings.value.shadowBlur + 6 : settings.value.shadowBlur;

                ctx.beginPath();
                ctx.roundRect(node.x - 75, node.y - 25, 150, 50, 8);
                ctx.fill();

                ctx.shadowBlur = 0;
                ctx.strokeStyle = node.color;
                ctx.lineWidth = isSelected ? 2.5 : 1;
                ctx.stroke();

                ctx.fillStyle = settings.value.nodeText;
                ctx.font = `${settings.value.mapFontSize}px ${settings.value.mapFontFamily}`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                const displayTxt = node.text.length > 18 ? node.text.substring(0, 16) + '...' : node.text;
                ctx.fillText(displayTxt, node.x, node.y - 4);

                if (editingMode.value) {
                    ctx.fillStyle = '#f43f5e';
                    ctx.font = 'bold 9px system-ui, sans-serif';
                    ctx.fillText('[DELETE]', node.x, node.y + 14);
                }
            });

            ctx.restore();
        };

        const startPan = (e) => {
            isPanning = true;
            startPanPos = { x: e.clientX - panOffset.value.x, y: e.clientY - panOffset.value.y };
            e.currentTarget.setPointerCapture(e.pointerId);
        };

        const pan = (e) => {
            if (!isPanning) return;
            panOffset.value = { x: e.clientX - startPanPos.x, y: e.clientY - startPanPos.y };
            updateCanvas();
        };

        const endPan = (e) => {
            isPanning = false;
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
            }
        };

        const scrollCanvas = (e) => {
            const horizontalDelta = e.deltaX || (e.shiftKey ? e.deltaY : 0);
            const verticalDelta = e.shiftKey ? 0 : e.deltaY;
            panOffset.value = {
                x: panOffset.value.x - horizontalDelta,
                y: panOffset.value.y - verticalDelta
            };
            updateCanvas();
        };

        const changeZoom = (amount) => {
            zoom.value = Math.min(2, Math.max(0.35, zoom.value + amount));
            updateCanvas();
        };

        const resetView = () => {
            panOffset.value = { x: 0, y: 0 };
            zoom.value = 1;
            updateCanvas();
        };

        const handleCanvasClick = (e) => {
            const rect = mindmapCanvas.value.getBoundingClientRect();
            const clickX = (e.clientX - rect.left - panOffset.value.x) / zoom.value;
            const clickY = (e.clientY - rect.top - panOffset.value.y) / zoom.value;

            const match = nodes.value.find(node => {
                return clickX >= node.x - 75 && clickX <= node.x + 75 &&
                    clickY >= node.y - 25 && clickY <= node.y + 25;
            });

            if (match) {
                if (editingMode.value && clickY >= match.y) {
                    pruneBranch(match.id);
                    activeNode.value = null;
                } else {
                    activeNode.value = match;
                }
                updateCanvas();
            }
        };

        const resetMap = () => {
            if (confirm("Are you sure you want to delete all entries?")) {
                nodes.value = [];
                activeNode.value = null;
                panOffset.value = { x: 0, y: 0 };
                updateCanvas();
            }
        };

        const sortedTimelineNodes = computed(() => {
            return [...nodes.value].sort((a, b) => b.timestamp - a.timestamp);
        });

        const getParentText = (pid) => {
            const parent = nodes.value.find(n => n.id === pid);
            return parent ? parent.text : null;
        };

        const formatDate = (ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date(ts).toLocaleDateString();

        watch(timelineMode, (newVal) => {
            if (!newVal) {
                nextTick(() => {
                    updateCanvas();
                });
            }
        });

        onMounted(() => {
            loadMapData();
            loadSettings();
            nextTick(() => {
                updateCanvas();
            });
            window.addEventListener('resize', updateCanvas);
        });

        return {
            mindmapCanvas, nodes, activeNode, inputNodeText, selectedCategory, categories, timelineMode, editingMode,
            sortedTimelineNodes, addNode, addReflectionNode, finishChildren, resetMap, startPan, pan, endPan, scrollCanvas, changeZoom, resetView, handleCanvasClick, getParentText, formatDate,
            currentMode, modes, setMode, editingMode, nodeDate, reflectionText, selectedQuestion, reflectionQuestions, zoom,
            settingsOpen, settings, themePresets, themeName, applyTheme, resetSettings
        };
    }
}).mount('#app');