const { createApp, ref, onMounted, computed, watch, nextTick } = Vue;

createApp({
    setup() {
        const mindmapCanvas = ref(null);
        const nodes = ref([]);
        const activeNode = ref(null);
        const inputNodeText = ref('');
        const selectedCategory = ref('Habits/Choices');
        const timelineMode = ref(false);

        const categories = {
            'Career/Finance': '#ef4444',
            'Habits/Choices': '#f97316',
            'External Factors': '#3b82f6',
            'Mindset/Mental': '#10b981'
        };

        const panOffset = ref({ x: 0, y: 0 });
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

        const saveMapData = () => {
            localStorage.setItem('accountability_nodes', JSON.stringify(nodes.value));
        };

        watch(nodes, saveMapData, { deep: true });

        const addNode = () => {
            if (!inputNodeText.value.trim()) return;

            const newNode = {
                id: Date.now(),
                parentId: activeNode.value ? activeNode.value.id : null,
                text: inputNodeText.value.trim(),
                category: nodes.value.length === 0 ? 'Core Root' : selectedCategory.value,
                color: nodes.value.length === 0 ? '#818cf8' : categories[selectedCategory.value],
                timestamp: Date.now(),
                x: 0,
                y: 0
            };

            nodes.value.push(newNode);
            inputNodeText.value = '';
            activeNode.value = newNode; 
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

                ctx.fillStyle = '#1e293b';
                ctx.shadowColor = node.color;
                ctx.shadowBlur = isSelected ? 14 : 3;

                ctx.beginPath();
                ctx.roundRect(node.x - 75, node.y - 25, 150, 50, 8);
                ctx.fill();

                ctx.shadowBlur = 0;
                ctx.strokeStyle = node.color;
                ctx.lineWidth = isSelected ? 2.5 : 1;
                ctx.stroke();

                ctx.fillStyle = '#f1f5f9';
                ctx.font = '12px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                const displayTxt = node.text.length > 18 ? node.text.substring(0, 16) + '...' : node.text;
                ctx.fillText(displayTxt, node.x, node.y - 4);

                ctx.fillStyle = '#f43f5e';
                ctx.font = 'bold 9px system-ui, sans-serif';
                ctx.fillText('[DELETE]', node.x, node.y + 14);
            });

            ctx.restore();
        };

        const startPan = (e) => {
            isPanning = true;
            startPanPos = { x: e.clientX - panOffset.value.x, y: e.clientY - panOffset.value.y };
        };

        const pan = (e) => {
            if (!isPanning) return;
            panOffset.value = { x: e.clientX - startPanPos.x, y: e.clientY - startPanPos.y };
            updateCanvas();
        };

        const endPan = () => { isPanning = false; };

        const handleCanvasClick = (e) => {
            const rect = mindmapCanvas.value.getBoundingClientRect();
            const clickX = e.clientX - rect.left - panOffset.value.x;
            const clickY = e.clientY - rect.top - panOffset.value.y;

            const match = nodes.value.find(node => {
                return clickX >= node.x - 75 && clickX <= node.x + 75 &&
                    clickY >= node.y - 25 && clickY <= node.y + 25;
            });

            if (match) {
                if (clickY >= match.y + 4 && clickY <= match.y + 22) {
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
            nextTick(() => {
                updateCanvas();
            });
            window.addEventListener('resize', updateCanvas);
        });

        return {
            mindmapCanvas, nodes, activeNode, inputNodeText, selectedCategory, categories, timelineMode,
            sortedTimelineNodes, addNode, resetMap, startPan, pan, endPan, handleCanvasClick, getParentText, formatDate
        };
    }
}).mount('#app');
