const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

app.use(express.static('public'));

const PORT = process.env.PORT || 3000;

// Game State
const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
const TILE_SIZE = 20;

let players = {};
let pcServers = [];
let ibmServers = [];
let managers = [];
let playerCounter = 1;

const TOTAL_PC_SERVERS = 300;
const PC_SERVERS_PER_IBM = 100;

// Initialize PC Servers randomly
for (let i = 0; i < TOTAL_PC_SERVERS; i++) {
    pcServers.push({
        id: i,
        x: Math.floor(Math.random() * (GAME_WIDTH / TILE_SIZE)) * TILE_SIZE,
        y: Math.floor(Math.random() * (GAME_HEIGHT / TILE_SIZE)) * TILE_SIZE,
        active: true
    });
}

// Initialize Managers
const NUM_MANAGERS = 5;
for (let i = 0; i < NUM_MANAGERS; i++) {
    managers.push({
        id: i,
        x: Math.floor(Math.random() * (GAME_WIDTH / TILE_SIZE)) * TILE_SIZE,
        y: Math.floor(Math.random() * (GAME_HEIGHT / TILE_SIZE)) * TILE_SIZE,
        speed: 2,
        direction: Math.random() * Math.PI * 2
    });
}

io.on('connection', (socket) => {
    console.log(`Player connected: ${socket.id}`);
    
    // Create new player
    players[socket.id] = {
        x: 50,
        y: 50,
        score: 0,
        color: '#0066cc',
        number: playerCounter++
    };

    // Send initial state to the new player
    socket.emit('init', {
        id: socket.id,
        GAME_WIDTH,
        GAME_HEIGHT,
        TILE_SIZE,
        pcServers,
        ibmServers
    });

    socket.on('move', (dir) => {
        const p = players[socket.id];
        const speed = 5;
        if (dir.up && p.y > 0) p.y -= speed;
        if (dir.down && p.y < GAME_HEIGHT - TILE_SIZE) p.y += speed;
        if (dir.left && p.x > 0) p.x -= speed;
        if (dir.right && p.x < GAME_WIDTH - TILE_SIZE) p.x += speed;
    });

    socket.on('action', () => {
        const p = players[socket.id];
        // Try to decommission a server
        let decommissioned = false;
        
        for (let s of pcServers) {
            if (s.active) {
                // Distance check
                const dx = s.x - p.x;
                const dy = s.y - p.y;
                if (Math.sqrt(dx*dx + dy*dy) < TILE_SIZE * 1.5) {
                    s.active = false;
                    p.score += 1;
                    decommissioned = true;
                    
                    if (p.score % PC_SERVERS_PER_IBM === 0) {
                        // Place an IBM Server!
                        ibmServers.push({
                            x: p.x,
                            y: p.y
                        });
                    }
                    
                    io.emit('serverDecommissioned', s.id);
                    if (p.score % PC_SERVERS_PER_IBM === 0) {
                        io.emit('ibmServerAdded', ibmServers[ibmServers.length - 1]);
                    }
                    break;
                }
            }
        }
    });

    socket.on('disconnect', () => {
        console.log(`Player disconnected: ${socket.id}`);
        delete players[socket.id];
    });
});

// Game Loop: Update managers and broadcast state
setInterval(() => {
    // Move managers
    for (let m of managers) {
        // Simple random wandering with occasional direction change
        if (Math.random() < 0.05) {
            m.direction += (Math.random() - 0.5) * Math.PI;
        }
        
        m.x += Math.cos(m.direction) * m.speed;
        m.y += Math.sin(m.direction) * m.speed;
        
        // Bounce off walls
        if (m.x < 0 || m.x > GAME_WIDTH - TILE_SIZE) {
            m.direction = Math.PI - m.direction;
            m.x = Math.max(0, Math.min(m.x, GAME_WIDTH - TILE_SIZE));
        }
        if (m.y < 0 || m.y > GAME_HEIGHT - TILE_SIZE) {
            m.direction = -m.direction;
            m.y = Math.max(0, Math.min(m.y, GAME_HEIGHT - TILE_SIZE));
        }

        // Check collision with players
        for (let id in players) {
            const p = players[id];
            const dx = p.x - m.x;
            const dy = p.y - m.y;
            if (Math.sqrt(dx*dx + dy*dy) < TILE_SIZE) {
                // Manager caught player! Reset player position and maybe take a penalty
                p.x = 50;
                p.y = 50;
                // Optional: p.score = Math.max(0, p.score - 5);
            }
        }
    }

    // Broadcast state
    io.emit('state', {
        players,
        managers
    });
}, 1000 / 60); // 60 FPS

http.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
