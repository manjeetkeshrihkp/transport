// ==========================================================================
// NestStation - Application State & Logic
// ==========================================================================

// Global state variables
let rooms = [
    { id: 'A1', name: 'Pod A1', type: 'Resting Pod', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'A2', name: 'Pod A2', type: 'Resting Pod', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'A3', name: 'Pod A3', type: 'Resting Pod', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'A4', name: 'Pod A4', type: 'Resting Pod', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'A5', name: 'Pod A5', type: 'Resting Pod', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'A6', name: 'Pod A6', type: 'Resting Pod', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'B1', name: 'Cabin B1', type: 'Baby Feeding Cabin', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'B2', name: 'Cabin B2', type: 'Baby Feeding Cabin', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'B3', name: 'Cabin B3', type: 'Baby Feeding Cabin', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'B4', name: 'Cabin B4', type: 'Baby Feeding Cabin', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'C1', name: 'Suite C1', type: 'Family Suite', status: 'Available', occupant: null, cleaningTimeRemaining: 0 },
    { id: 'C2', name: 'Suite C2', type: 'Family Suite', status: 'Available', occupant: null, cleaningTimeRemaining: 0 }
];

let serviceRequests = [];
let totalFamiliesServedToday = 14; // Start stats with simulated count
let currentRating = 4;             // Default feedback rating
let activeCheckoutRoomId = null;   // Tracker for currently checking out room

// Accelerated simulation scale: 1 stay hour = 60 seconds (for visual demonstration)
const SIMULATION_SCALE_FACTOR = 60; 
const CLEANING_DURATION_SECONDS = 30; // 30 seconds cleaning time

// Seed initial state so dashboard doesn't look empty when first opened
function seedInitialData() {
    // Occupied room: Pod A2
    rooms[1].status = 'Occupied';
    rooms[1].occupant = {
        parentName: 'Meera Nair',
        contact: '9823456789',
        pnr: '2345678901',
        childrenCount: 1,
        stayDurationHours: 2,
        totalSeconds: 2 * SIMULATION_SCALE_FACTOR,
        secondsRemaining: 78, // 78 seconds left
        checkedInTime: new Date(Date.now() - 42 * 1000), // checked in 42s ago
        amenities: ['Crib / Baby Cot', 'Feeding Bottle Warmer']
    };

    // Occupied room: Suite C1
    rooms[10].status = 'Occupied';
    rooms[10].occupant = {
        parentName: 'Rohan Deshmukh',
        contact: '9812233445',
        pnr: '4561237890',
        childrenCount: 2,
        stayDurationHours: 4,
        totalSeconds: 4 * SIMULATION_SCALE_FACTOR,
        secondsRemaining: 210, 
        checkedInTime: new Date(Date.now() - 30 * 1000),
        amenities: ['Baby Stroller', 'Baby Formula & Hot Water']
    };

    // Cleaning room: Cabin B1
    rooms[6].status = 'Cleaning';
    rooms[6].cleaningTimeRemaining = 18; // 18 seconds remaining

    // Service Requests logs
    serviceRequests = [
        {
            id: 'REQ-101',
            roomName: 'Pod A2',
            item: 'Diapering Kit (Diapers + Wipes)',
            timestamp: new Date(Date.now() - 5 * 60 * 1000), // 5 min ago
            status: 'Completed'
        },
        {
            id: 'REQ-102',
            roomName: 'Suite C1',
            item: 'Baby Formula & Hot Water',
            timestamp: new Date(Date.now() - 2 * 60 * 1000), // 2 min ago
            status: 'Pending'
        }
    ];

    totalFamiliesServedToday = 16; // Incremented by check-ins
}

// ==========================================================================
// Initialization & Navigation
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    seedInitialData();
    initApp();
});

function initApp() {
    // 1. Initial renders
    updateClock();
    renderStats();
    renderRoomsGrid();
    renderAlertsStream();
    renderActiveStaysBoard();
    renderRequestLogTable();

    // 2. Setup system clocks & countdown timers
    setInterval(updateClock, 1000);
    setInterval(updateTimers, 1000);

    // 3. Tab Navigation Event Listeners
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetTab = btn.getAttribute('data-tab');
            switchTab(targetTab);
        });
    });

    // 4. Form Submission
    const checkinForm = document.getElementById('checkin-form');
    if (checkinForm) {
        checkinForm.addEventListener('submit', handleCheckinSubmit);
    }

    // 5. Service request submission
    const serviceForm = document.getElementById('service-request-form');
    if (serviceForm) {
        serviceForm.addEventListener('submit', handleServiceRequestSubmit);
    }

    // Re-initialize Lucide Icons
    lucide.createIcons();
}

// Switch dashboard tabs
function switchTab(tabId) {
    // Update active nav button
    const navButtons = document.querySelectorAll('.nav-btn');
    navButtons.forEach(btn => {
        if (btn.getAttribute('data-tab') === tabId) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Update active view content
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(content => {
        content.classList.remove('active');
        content.style.display = 'none';
    });

    const activeView = document.getElementById(`${tabId}-view`);
    if (activeView) {
        activeView.style.display = 'block';
        setTimeout(() => activeView.classList.add('active'), 50);
    }

    // Specific refresh actions when tab changes
    if (tabId === 'active-stays') {
        renderActiveStaysBoard();
    } else if (tabId === 'support') {
        renderRequestLogTable();
    } else if (tabId === 'dashboard') {
        renderRoomsGrid();
        renderAlertsStream();
    }
}

// Clock updates
function updateClock() {
    const timeSpan = document.getElementById('current-time');
    if (timeSpan) {
        const now = new Date();
        timeSpan.textContent = now.toTimeString().split(' ')[0];
    }
}

// ==========================================================================
// Renders & UI Refresh
// ==========================================================================

function renderStats() {
    const totalCount = rooms.length;
    const occupiedCount = rooms.filter(r => r.status === 'Occupied').length;
    const availableCount = rooms.filter(r => r.status === 'Available').length;

    document.getElementById('stat-total').textContent = totalCount;
    document.getElementById('stat-available').textContent = availableCount;
    document.getElementById('stat-occupied').textContent = occupiedCount;
    document.getElementById('stat-served').textContent = totalFamiliesServedToday;

    // Badges update
    document.getElementById('active-stays-badge').textContent = occupiedCount;
    
    const pendingRequests = serviceRequests.filter(r => r.status === 'Pending').length;
    document.getElementById('alerts-badge').textContent = pendingRequests;
    document.getElementById('alerts-badge').style.display = pendingRequests > 0 ? 'inline-block' : 'none';
    document.getElementById('requests-count').textContent = `${pendingRequests} Pending`;
}

// Render Rooms Grid (Dashboard overview)
function renderRoomsGrid() {
    const grid = document.getElementById('rooms-grid');
    if (!grid) return;

    grid.innerHTML = '';

    rooms.forEach(room => {
        const roomDiv = document.createElement('div');
        roomDiv.className = `room-item status-${room.status.toLowerCase()}`;
        
        let detailsHTML = '';
        if (room.status === 'Occupied' && room.occupant) {
            const minLeft = Math.ceil(room.occupant.secondsRemaining / 60);
            detailsHTML = `
                <div class="room-meta">
                    <i data-lucide="user"></i>
                    <span>${room.occupant.parentName}</span>
                </div>
                <div class="room-timer">
                    <i data-lucide="hourglass"></i>
                    <span>${minLeft}m left</span>
                </div>
            `;
        } else if (room.status === 'Cleaning') {
            detailsHTML = `
                <div class="cleaning-label">
                    <i data-lucide="refresh-cw"></i>
                    <span>Sanitizing... ${room.cleaningTimeRemaining}s</span>
                </div>
            `;
        } else {
            detailsHTML = `
                <div class="room-meta" style="color: var(--color-success)">
                    <i data-lucide="shield-check" style="color: var(--color-success)"></i>
                    <span>Ready</span>
                </div>
            `;
        }

        roomDiv.innerHTML = `
            <div class="room-head">
                <span class="room-id">${room.id}</span>
                <span class="room-badge">${room.status}</span>
            </div>
            <span class="room-type">${room.type}</span>
            ${detailsHTML}
        `;

        // Click handler
        roomDiv.addEventListener('click', () => {
            handleRoomClick(room);
        });

        grid.appendChild(roomDiv);
    });

    lucide.createIcons();
}

// Render Dashboard Active requests (alerts feed)
function renderAlertsStream() {
    const stream = document.getElementById('alerts-stream');
    if (!stream) return;

    const pendingReqs = serviceRequests.filter(r => r.status === 'Pending');
    
    if (pendingReqs.length === 0) {
        stream.innerHTML = `
            <div class="empty-state">
                <i data-lucide="check-circle"></i>
                <p>All requested amenities are delivered. Lounge operating smoothly!</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    stream.innerHTML = '';
    pendingReqs.forEach(req => {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert-item';
        
        // Priority high if it contains emergency or diaper kit
        if (req.item.includes('First Aid') || req.item.includes('Diaper')) {
            alertDiv.classList.add('priority-high');
        }

        const minsAgo = Math.round((Date.now() - req.timestamp) / 60000);
        const timeText = minsAgo <= 0 ? 'Just now' : `${minsAgo}m ago`;

        alertDiv.innerHTML = `
            <div class="alert-icon-wrap">
                <i data-lucide="bell"></i>
            </div>
            <div class="alert-content">
                <div class="alert-text"><strong>${req.roomName}</strong> requested: ${req.item}</div>
                <div class="alert-time"><i data-lucide="clock"></i><span>${timeText}</span></div>
            </div>
            <button class="alert-resolve-btn" onclick="resolveRequest('${req.id}')">Deliver</button>
        `;
        stream.appendChild(alertDiv);
    });

    lucide.createIcons();
}

// Render Active Accommodation Cards Board
function renderActiveStaysBoard() {
    const listContainer = document.getElementById('active-stays-list');
    if (!listContainer) return;

    const occupiedRooms = rooms.filter(r => r.status === 'Occupied');

    if (occupiedRooms.length === 0) {
        listContainer.innerHTML = `
            <div class="empty-state-large">
                <div class="empty-icon-circle">
                    <i data-lucide="home"></i>
                </div>
                <h3>No Active Families Currently Registered</h3>
                <p>To check in families, use the "New Check-In" portal or click an available pod in the dashboard room grid.</p>
                <button class="btn-primary" onclick="switchTab('check-in')">Go to Check-In Form</button>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    listContainer.innerHTML = '';
    occupiedRooms.forEach(room => {
        const stay = room.occupant;
        const percentLeft = (stay.secondsRemaining / stay.totalSeconds) * 100;
        const minLeft = Math.ceil(stay.secondsRemaining / 60);
        
        const card = document.createElement('div');
        card.className = 'stay-card';
        card.setAttribute('data-room-id', room.id);

        const amenitiesList = stay.amenities.length > 0 
            ? stay.amenities.map(a => `<li>• ${a}</li>`).join('')
            : '<li>• Standard Welcome Pack</li>';

        card.innerHTML = `
            <div class="stay-header">
                <div class="stay-room-info">
                    <h4>${room.name}</h4>
                    <span class="stay-room-type">${room.type}</span>
                </div>
                <span class="stay-pnr-badge">PNR: ${stay.pnr}</span>
            </div>

            <div class="stay-parent-details">
                <div class="stay-parent-name">${stay.parentName}</div>
                <div class="stay-kids-count">
                    <i data-lucide="baby"></i>
                    <span>${stay.childrenCount} Infant(s) • Tel: ${stay.contact}</span>
                </div>
                <ul class="stay-amenities-sublist" style="margin-top: 0.5rem; font-size: 0.75rem; color: var(--color-text-muted); list-style: none;">
                    ${amenitiesList}
                </ul>
            </div>

            <div class="stay-timer-section">
                <div class="stay-timer-labels">
                    <span class="stay-time-left">
                        <i data-lucide="hourglass"></i>
                        <span>${minLeft} mins left</span>
                    </span>
                    <span class="stay-time-total">${stay.stayDurationHours}h stay</span>
                </div>
                <div class="progress-bar-bg">
                    <div class="progress-bar-fill" id="pb-${room.id}" style="width: ${percentLeft}%"></div>
                </div>
            </div>

            <div class="stay-actions">
                <button class="btn-card-action" onclick="openRequestServiceModal('${room.id}', '${room.name}')">
                    <i data-lucide="package"></i> Service
                </button>
                <button class="btn-card-action checkout-btn" onclick="openCheckoutModal('${room.id}')">
                    <i data-lucide="log-out"></i> Checkout
                </button>
            </div>
        `;
        listContainer.appendChild(card);
    });

    lucide.createIcons();
}

// Render request logs (Table view under support)
function renderRequestLogTable() {
    const tbody = document.getElementById('request-log-body');
    if (!tbody) return;

    if (serviceRequests.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--color-text-muted);">No services logged today yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = '';
    // Display newest first
    const sortedRequests = [...serviceRequests].reverse();

    sortedRequests.forEach(req => {
        const tr = document.createElement('tr');
        
        const dateStr = req.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        
        const badgeClass = req.status === 'Pending' ? 'pending' : 'completed';
        const badgeIcon = req.status === 'Pending' ? 'clock' : 'check-circle';
        
        let actionHTML = '';
        if (req.status === 'Pending') {
            actionHTML = `<button class="btn-small-primary" onclick="resolveRequest('${req.id}')">Deliver</button>`;
        } else {
            actionHTML = `<span style="font-size: 0.8rem; color: var(--color-success); font-weight: 700;">Delivered</span>`;
        }

        tr.innerHTML = `
            <td><strong>${req.roomName}</strong></td>
            <td>${req.item}</td>
            <td>${dateStr}</td>
            <td>
                <span class="status-row-badge ${badgeClass}">
                    <i data-lucide="${badgeIcon}"></i>
                    <span>${req.status}</span>
                </span>
            </td>
            <td>${actionHTML}</td>
        `;
        tbody.appendChild(tr);
    });

    lucide.createIcons();
}

// ==========================================================================
// Handlers & Core Logic Processes
// ==========================================================================

// Room card clicks on dashboard
function handleRoomClick(room) {
    if (room.status === 'Available') {
        // Redirect to New Check-In & preselect class preference
        switchTab('check-in');
        const select = document.getElementById('roomTypePreference');
        if (select) {
            select.value = room.type;
        }
        showToast(`Selected empty ${room.name}. Please fill registration.`, 'info');
    } else if (room.status === 'Occupied') {
        // Go to Active Stays and focus/scroll to card
        switchTab('active-stays');
        setTimeout(() => {
            const card = document.querySelector(`.stay-card[data-room-id="${room.id}"]`);
            if (card) {
                card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                card.style.borderColor = 'var(--color-primary)';
                card.style.boxShadow = '0 0 15px var(--color-primary)';
                setTimeout(() => {
                    card.style.borderColor = '';
                    card.style.boxShadow = '';
                }, 2000);
            }
        }, 150);
    } else if (room.status === 'Cleaning') {
        showToast(`${room.name} is currently being sanitized. Please wait.`, 'clock');
    }
}

// Submit Parent Check-In Registration Form
function handleCheckinSubmit(e) {
    e.preventDefault();

    const parentName = document.getElementById('parentName').value.trim();
    const contact = document.getElementById('contactNo').value.trim();
    const pnr = document.getElementById('pnrNo').value.trim();
    const childrenCount = parseInt(document.getElementById('childrenCount').value);
    const stayDuration = parseInt(document.getElementById('stayDuration').value);
    const roomPreference = document.getElementById('roomTypePreference').value;

    // Gather chosen items
    const amenities = [];
    const checkboxes = document.querySelectorAll('.amenity-item:checked');
    checkboxes.forEach(cb => {
        amenities.push(cb.value);
    });

    // Match first vacant room of preferred type
    let matchedRoom = rooms.find(r => r.type === roomPreference && r.status === 'Available');

    // Fallback: search for ANY vacant room if preferred type is full
    if (!matchedRoom) {
        matchedRoom = rooms.find(r => r.status === 'Available');
    }

    if (!matchedRoom) {
        showToast("Error: Lounge is full! No rooms/pods currently available.", "alert-triangle");
        return;
    }

    // Allocate room
    matchedRoom.status = 'Occupied';
    matchedRoom.occupant = {
        parentName: parentName,
        contact: contact,
        pnr: pnr,
        childrenCount: childrenCount,
        stayDurationHours: stayDuration,
        totalSeconds: stayDuration * SIMULATION_SCALE_FACTOR,
        secondsRemaining: stayDuration * SIMULATION_SCALE_FACTOR,
        checkedInTime: new Date(),
        amenities: amenities
    };

    // Log items as service request if selected
    amenities.forEach(item => {
        serviceRequests.push({
            id: `REQ-${Math.floor(Math.random() * 900) + 100}`,
            roomName: matchedRoom.name,
            item: item,
            timestamp: new Date(),
            status: 'Pending'
        });
    });

    // Reset Form
    e.target.reset();
    
    // Increment Stats
    totalFamiliesServedToday++;
    showToast(`Checked in ${parentName} -> Assigned ${matchedRoom.name}`, "check");

    // Redirect
    renderStats();
    switchTab('dashboard');
}

// Live simulation clock ticks (reduces occupant time, counts down cleaning)
function updateTimers() {
    let statsChanged = false;

    rooms.forEach(room => {
        if (room.status === 'Occupied' && room.occupant) {
            room.occupant.secondsRemaining--;
            
            // UI updates for timers (if views are active)
            const pb = document.getElementById(`pb-${room.id}`);
            if (pb) {
                const percent = (room.occupant.secondsRemaining / room.occupant.totalSeconds) * 100;
                pb.style.width = `${percent}%`;
            }

            // Expiry Check
            if (room.occupant.secondsRemaining <= 0) {
                // Checkout family automatically
                showToast(`Stay ended for ${room.occupant.parentName} in ${room.name}.`, 'bell');
                
                // Switch to cleaning mode
                room.status = 'Cleaning';
                room.cleaningTimeRemaining = CLEANING_DURATION_SECONDS;
                room.occupant = null;
                statsChanged = true;
            }
        } 
        
        else if (room.status === 'Cleaning') {
            room.cleaningTimeRemaining--;
            if (room.cleaningTimeRemaining <= 0) {
                room.status = 'Available';
                showToast(`${room.name} has been sanitized and is now available.`, 'check-circle-2');
                statsChanged = true;
            }
        }
    });

    if (statsChanged) {
        renderStats();
    }
    
    // Always refresh active room displays
    const activeTab = document.querySelector('.nav-btn.active').getAttribute('data-tab');
    if (activeTab === 'dashboard') {
        renderRoomsGrid();
        renderAlertsStream();
    } else if (activeTab === 'active-stays') {
        renderActiveStaysBoard();
    }
}

// Deliver / Complete a service request
function resolveRequest(reqId) {
    const reqIndex = serviceRequests.findIndex(r => r.id === reqId);
    if (reqIndex !== -1) {
        serviceRequests[reqIndex].status = 'Completed';
        showToast(`Delivered item to ${serviceRequests[reqIndex].roomName}`, "check-circle-2");
        
        renderStats();
        
        // Refresh active views
        const activeTab = document.querySelector('.nav-btn.active').getAttribute('data-tab');
        if (activeTab === 'dashboard') {
            renderAlertsStream();
        } else if (activeTab === 'support') {
            renderRequestLogTable();
        }
    }
}

// Open Service Request Modal (triggered from Active Stays card)
function openRequestServiceModal(roomId, roomName) {
    const modal = document.getElementById('service-modal');
    if (!modal) return;

    document.getElementById('modal-room-id').value = roomId;
    document.getElementById('modal-room-label').value = roomName;

    modal.classList.add('active');
}

function closeServiceModal() {
    const modal = document.getElementById('service-modal');
    if (modal) modal.classList.remove('active');
}

// Submit manual service request
function handleServiceRequestSubmit(e) {
    e.preventDefault();

    const roomId = document.getElementById('modal-room-id').value;
    const room = rooms.find(r => r.id === roomId);
    if (!room) return;

    const item = document.getElementById('modal-amenity-select').value;

    serviceRequests.push({
        id: `REQ-${Math.floor(Math.random() * 900) + 100}`,
        roomName: room.name,
        item: item,
        timestamp: new Date(),
        status: 'Pending'
    });

    showToast(`Requested ${item} for ${room.name}`, "bell");
    closeServiceModal();
    renderStats();
    
    // Refresh current board
    const activeTab = document.querySelector('.nav-btn.active').getAttribute('data-tab');
    if (activeTab === 'active-stays') {
        renderActiveStaysBoard();
    }
}

// Open Support view manual request button
function openManualRequestModal() {
    // Pick the first occupied room, or show warning if none
    const occupied = rooms.find(r => r.status === 'Occupied');
    if (!occupied) {
        showToast("Error: No occupied rooms to deliver supplies to.", "alert-triangle");
        return;
    }
    openRequestServiceModal(occupied.id, occupied.name);
}

// ==========================================================================
// Check-Out Process Logic
// ==========================================================================

function openCheckoutModal(roomId) {
    const room = rooms.find(r => r.id === roomId);
    if (!room || !room.occupant) return;

    activeCheckoutRoomId = roomId;

    document.getElementById('checkout-room-id').textContent = room.name;
    document.getElementById('checkout-room-type').textContent = room.type;
    document.getElementById('checkout-parent-name').textContent = room.occupant.parentName;
    document.getElementById('checkout-pnr').textContent = room.occupant.pnr;
    document.getElementById('checkout-duration').textContent = `${room.occupant.stayDurationHours} Hours`;
    
    const suppliesText = room.occupant.amenities.length > 0 
        ? room.occupant.amenities.join(', ')
        : 'Standard lounge pack';
    document.getElementById('checkout-supplies').textContent = suppliesText;

    // Reset ratings & note
    setRating(4);
    document.getElementById('checkout-feedback-notes').value = '';

    const modal = document.getElementById('checkout-modal');
    if (modal) modal.classList.add('active');
}

function closeCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    if (modal) modal.classList.remove('active');
    activeCheckoutRoomId = null;
}

function setRating(ratingValue) {
    currentRating = ratingValue;
    const ratingButtons = document.querySelectorAll('.rating-btn');
    ratingButtons.forEach((btn, idx) => {
        if (idx + 1 === ratingValue) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function confirmCheckOut() {
    if (!activeCheckoutRoomId) return;

    const room = rooms.find(r => r.id === activeCheckoutRoomId);
    if (!room) return;

    const parentName = room.occupant ? room.occupant.parentName : "Family";

    // Release room and start sanitization
    room.status = 'Cleaning';
    room.cleaningTimeRemaining = CLEANING_DURATION_SECONDS;
    room.occupant = null;

    closeCheckoutModal();
    showToast(`Check-out completed for ${parentName}. Cleaning started.`, "check");

    renderStats();
    
    // Switch to active stays or dashboard
    const activeTab = document.querySelector('.nav-btn.active').getAttribute('data-tab');
    if (activeTab === 'active-stays') {
        renderActiveStaysBoard();
    } else if (activeTab === 'dashboard') {
        renderRoomsGrid();
        renderAlertsStream();
    }
}

// ==========================================================================
// Toast Helpers
// ==========================================================================

function showToast(message, iconName = 'info') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');

    if (!toast) return;

    toastMessage.textContent = message;
    
    // Change icon dynamically
    toastIcon.setAttribute('data-lucide', iconName);
    lucide.createIcons();

    // Show toast
    toast.classList.add('active');

    // Auto close
    setTimeout(() => {
        toast.classList.remove('active');
    }, 3500);
}
