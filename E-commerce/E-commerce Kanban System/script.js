/**
 * E-commerce Kanban System Logic
 * Implements WIP limits, drag-and-drop, and real-time metrics.
 */

const INITIAL_TASKS = [
    { id: 'T1', title: 'Fix login validation bug', desc: 'Email regex allows invalid formats', priority: 'high', effort: '2h', status: 'backlog' },
    { id: 'T2', title: 'Improve product listing UI', desc: 'Modernize card layout for mobile', priority: 'medium', effort: '5h', status: 'backlog' },
    { id: 'T3', title: 'Add password reset feature', desc: 'Secure token-based flow', priority: 'high', effort: '8h', status: 'backlog' },
    { id: 'T4', title: 'Update product descriptions', desc: 'Update SEO meta for electronics', priority: 'low', effort: '3h', status: 'backlog' },
    { id: 'T5', title: 'Resolve cart calculation error', desc: 'Discounts being applied twice', priority: 'high', effort: '4h', status: 'backlog' },
    { id: 'T6', title: 'Implement user profile UI', desc: 'Settings and order history', priority: 'medium', effort: '6h', status: 'backlog' },
    { id: 'T7', title: 'Database optimization', desc: 'Index frequently joined tables', priority: 'medium', effort: '4h', status: 'backlog' },
    { id: 'T8', title: 'Fix image upload timeout', desc: 'Large images causing 504 errors', priority: 'high', effort: '5h', status: 'backlog' },
    { id: 'T9', title: 'Add guest checkout', desc: 'Allow purchase without account', priority: 'medium', effort: '10h', status: 'backlog' },
    { id: 'T10', title: 'Integrate Stripe gateway', desc: 'Support Apple/Google Pay', priority: 'high', effort: '12h', status: 'backlog' },
    { id: 'T11', title: 'Update privacy policy', desc: 'Compliance for new markets', priority: 'low', effort: '2h', status: 'backlog' },
    { id: 'T12', title: 'Bug: Missing footer icons', desc: 'Social media icons not loading', priority: 'low', effort: '1h', status: 'backlog' },
    { id: 'T13', title: 'Add search auto-suggest', desc: 'Debounced search API integration', priority: 'medium', effort: '4h', status: 'backlog' },
    { id: 'T14', title: 'Mobile push notifications', desc: 'Notify users on order updates', priority: 'medium', effort: '8h', status: 'backlog' },
    { id: 'T15', title: 'Implement analytics dashboard', desc: 'Track sales and conversion rates', priority: 'high', effort: '10h', status: 'backlog' }

];

const WIP_LIMITS = {
    'in-progress': 3,
    'testing': 2
};

let tasks = JSON.parse(localStorage.getItem('kanban-tasks')) || INITIAL_TASKS;
let metrics = JSON.parse(localStorage.getItem('kanban-metrics')) || {
    throughput: 0,
    cycleTimes: [],
    cycleTimeSum: 0,
    startTime: Date.now()
};

// --- Initialization ---

function init() {
    renderTasks();
    setupDragAndDrop();
    updateMetricsDisplay();
    startSystemClock();
}

// --- Rendering ---

function renderTasks() {
    const columns = ['backlog', 'ready', 'in-progress', 'testing', 'done'];

    columns.forEach(colId => {
        const list = document.getElementById(`${colId}-list`);
        const colTasks = tasks.filter(t => t.status === colId);

        list.innerHTML = '';
        colTasks.forEach(task => {
            list.appendChild(createCardElement(task));
        });

        updateColumnCount(colId, colTasks.length);
    });
}

function createCardElement(task) {
    const card = document.createElement('div');
    card.className = 'task-card';
    card.draggable = true;
    card.id = `card-${task.id}`;
    card.dataset.id = task.id;

    card.innerHTML = `
        <span class="card-priority priority-${task.priority}">${task.priority}</span>
        <div class="task-title">${task.title}</div>
        <p class="task-details">${task.desc}</p>
        <div class="card-footer">
            <span class="effort-badge">
                <span class="effort-icon">⏱</span> ${task.effort}
            </span>
            <span class="effort-badge">#${task.id}</span>
        </div>
    `;

    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);

    return card;
}

function updateColumnCount(colId, count) {
    const col = document.getElementById(colId);
    const badge = col.querySelector('.count-badge');
    badge.textContent = count;

    const limit = WIP_LIMITS[colId];
    if (limit && count >= limit) {
        badge.classList.add('limit-reached');
    } else {
        badge.classList.remove('limit-reached');
    }
}

// --- Drag and Drop Logic ---

let draggedTaskId = null;

function handleDragStart(e) {
    draggedTaskId = this.dataset.id;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
}

function handleDragEnd() {
    this.classList.remove('dragging');
    document.querySelectorAll('.column').forEach(c => c.classList.remove('drag-over'));
}

function setupDragAndDrop() {
    const columns = document.querySelectorAll('.column');

    columns.forEach(column => {
        column.addEventListener('dragover', e => {
            e.preventDefault();
            column.classList.add('drag-over');
        });

        column.addEventListener('dragleave', () => {
            column.classList.remove('drag-over');
        });

        column.addEventListener('drop', e => {
            e.preventDefault();
            const targetColId = column.id;
            moveTask(draggedTaskId, targetColId);
        });
    });
}

// --- Core Kanban Business Rules ---

function moveTask(taskId, targetColId) {
    const task = tasks.find(t => t.id === taskId);
    const sourceColId = task.status;

    if (sourceColId === targetColId) return;

    // Check WIP Limits
    const limit = WIP_LIMITS[targetColId];
    if (limit) {
        const currentCount = tasks.filter(t => t.status === targetColId).length;
        if (currentCount >= limit) {
            showToast(`WIP Limit Reached! Finish work in ${targetColId} first.`);
            return;
        }
    }

    // Record timing if moving to/from statuses
    if (targetColId === 'in-progress' && !task.startedAt) {
        task.startedAt = Date.now();
    }

    if (targetColId === 'done' && task.startedAt) {
        const cycleTime = Math.round((Date.now() - task.startedAt) / 60000); // mins
        metrics.cycleTimes.push(cycleTime);
        metrics.throughput++;
        task.completedAt = Date.now();
    }

    // Update state
    task.status = targetColId;
    saveAndRefresh();
}

function showToast(message) {
    const toast = document.getElementById('notification-toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// --- Metrics and Persistence ---

function saveAndRefresh() {
    localStorage.setItem('kanban-tasks', JSON.stringify(tasks));
    localStorage.setItem('kanban-metrics', JSON.stringify(metrics));
    renderTasks();
    updateMetricsDisplay();
}

function updateMetricsDisplay() {
    const throughputEl = document.getElementById('throughput-value');
    const cycleTimeEl = document.getElementById('cycle-time-value');
    const wipEl = document.getElementById('total-wip-value');

    // Throughput per hour estimation
    const elapsedHrs = (Date.now() - metrics.startTime) / 3600000;
    const throughputRate = elapsedHrs > 0.01 ? (metrics.throughput / elapsedHrs).toFixed(1) : metrics.throughput;

    throughputEl.textContent = throughputRate;

    // Avg Cycle Time
    if (metrics.cycleTimes.length > 0) {
        const avg = metrics.cycleTimes.reduce((a, b) => a + b, 0) / metrics.cycleTimes.length;
        cycleTimeEl.textContent = avg.toFixed(1);
    }

    // Total WIP (In Progress + Testing)
    const currentWip = tasks.filter(t => t.status === 'in-progress' || t.status === 'testing').length;
    wipEl.textContent = currentWip;
}

function startSystemClock() {
    setInterval(() => {
        updateMetricsDisplay();
    }, 10000); // Update metrics every 10s
}

// Run on load
document.addEventListener('DOMContentLoaded', init);
