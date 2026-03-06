const socket = io();

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let myId = null;
let GAME_WIDTH = 800;
let GAME_HEIGHT = 600;
let TILE_SIZE = 20;

let players = {};
let pcServers = [];
let ibmServers = [];
let managers = [];

const keys = {
    up: false,
    down: false,
    left: false,
    right: false
};

// Listeners
document.addEventListener('keydown', (e) => {
    if (e.key === 'w' || e.key === 'ArrowUp') keys.up = true;
    if (e.key === 's' || e.key === 'ArrowDown') keys.down = true;
    if (e.key === 'a' || e.key === 'ArrowLeft') keys.left = true;
    if (e.key === 'd' || e.key === 'ArrowRight') keys.right = true;
    if (e.key === ' ') socket.emit('action');
});

document.addEventListener('keyup', (e) => {
    if (e.key === 'w' || e.key === 'ArrowUp') keys.up = false;
    if (e.key === 's' || e.key === 'ArrowDown') keys.down = false;
    if (e.key === 'a' || e.key === 'ArrowLeft') keys.left = false;
    if (e.key === 'd' || e.key === 'ArrowRight') keys.right = false;
});

// Socket Events
socket.on('init', (data) => {
    myId = data.id;
    GAME_WIDTH = data.GAME_WIDTH;
    GAME_HEIGHT = data.GAME_HEIGHT;
    TILE_SIZE = data.TILE_SIZE;
    pcServers = data.pcServers;
    ibmServers = data.ibmServers;
});

socket.on('state', (state) => {
    players = state.players;
    managers = state.managers;
    
    // Send our inputs
    socket.emit('move', keys);
});

socket.on('serverDecommissioned', (id) => {
    const s = pcServers.find(s => s.id === id);
    if (s) s.active = false;
});

socket.on('ibmServerAdded', (server) => {
    ibmServers.push(server);
});

// Render Loop
function draw() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Draw grid background
    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    for (let x = 0; x < GAME_WIDTH; x += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, GAME_HEIGHT);
        ctx.stroke();
    }
    for (let y = 0; y < GAME_HEIGHT; y += TILE_SIZE) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(GAME_WIDTH, y);
        ctx.stroke();
    }

    // Draw PC Servers
    ctx.fillStyle = '#888';
    for (let s of pcServers) {
        if (s.active) {
            ctx.fillRect(s.x, s.y, TILE_SIZE, TILE_SIZE);
            ctx.strokeStyle = '#222';
            ctx.strokeRect(s.x, s.y, TILE_SIZE, TILE_SIZE);
        }
    }

    // Draw IBM Servers
    ctx.fillStyle = '#0055aa';
    for (let s of ibmServers) {
        ctx.fillRect(s.x, s.y, TILE_SIZE * 2, TILE_SIZE * 2);
        ctx.strokeStyle = '#fff';
        ctx.strokeRect(s.x, s.y, TILE_SIZE * 2, TILE_SIZE * 2);
        ctx.fillStyle = '#fff';
        ctx.font = '10px monospace';
        ctx.fillText('IBM', s.x + 4, s.y + 14);
        ctx.fillStyle = '#0055aa'; // reset
    }

    // Draw Players
    for (let id in players) {
        const p = players[id];
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, TILE_SIZE, TILE_SIZE);
        
        // Draw player number
        ctx.fillStyle = '#ffffff';
        ctx.font = '12px sans-serif';
        ctx.fillText(p.number, p.x + 4, p.y + 15);
        
        // Highlight self
        if (id === myId) {
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x, p.y, TILE_SIZE, TILE_SIZE);
            
            // Update UI Score
            document.getElementById('score').innerText = p.score;
        }
    }
    document.getElementById('ibm-count').innerText = ibmServers.length;

    // Draw Managers
    ctx.fillStyle = '#ff3333';
    for (let m of managers) {
        ctx.beginPath();
        ctx.arc(m.x + TILE_SIZE/2, m.y + TILE_SIZE/2, TILE_SIZE/2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#000';
        ctx.font = '12px sans-serif';
        ctx.fillText('M', m.x + 6, m.y + 15);
        ctx.fillStyle = '#ff3333';
    }

    requestAnimationFrame(draw);
}

draw();
