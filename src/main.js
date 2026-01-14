import { NetworkManager } from './network.js';
import { World } from './world.js';
import { Player } from './player.js';
import { isMobile } from './utils.js';
import nipplejs from 'nipplejs';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const debugEl = document.getElementById('debug-info');
const playerCountEl = document.getElementById('player-count');
const chatMsgsEl = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');

// Game State
const network = new NetworkManager();
const players = new Map(); // id -> Player instance
let localPlayerId = null;
let world = null;

// Input State
const input = {
    keys: {},
    joystick: null
};

// Camera
const camera = { x: 0, y: 0, width: 800, height: 600 };

// Audio Context
let audioCtx;
let footstepBuffer;

async function initAudio() {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const response = await fetch('footstep.mp3');
    const arrayBuffer = await response.arrayBuffer();
    footstepBuffer = await audioCtx.decodeAudioData(arrayBuffer);
}

function playFootstep() {
    if (!audioCtx || !footstepBuffer) return;
    if (Math.random() > 0.1) return; // Don't play every frame/frequently
    
    // Simple throttling handled by probability or timer in real game
    // For this demo, we'll rely on the visual loop to not spam this function
    const source = audioCtx.createBufferSource();
    source.buffer = footstepBuffer;
    source.connect(audioCtx.destination);
    source.start(0);
}


async function main() {
    resize();
    window.addEventListener('resize', resize);

    // Setup Inputs
    window.addEventListener('keydown', e => {
        if (document.activeElement === chatInput) return;
        input.keys[e.key.toLowerCase()] = true;
    });
    window.addEventListener('keyup', e => {
        input.keys[e.key.toLowerCase()] = false;
        if (e.key === 'Enter' && document.activeElement !== chatInput) {
            chatInput.focus();
        }
    });

    // Mobile controls
    if (isMobile()) {
        document.getElementById('mobile-controls').style.display = 'block';
        const manager = nipplejs.create({
            zone: document.getElementById('joystick-zone'),
            mode: 'dynamic',
            color: 'white'
        });

        manager.on('move', (evt, data) => {
            if (data.vector) {
                input.joystick = { x: data.vector.x, y: -data.vector.y }; // Invert Y for canvas coords
            }
        });
        manager.on('end', () => {
            input.joystick = null;
        });
    }

    // Chat
    chatInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
            const msg = chatInput.value.trim();
            if (msg) {
                network.sendChat(msg);
                chatInput.value = '';
                chatInput.blur();
            }
        }
    });

    document.addEventListener('chat-message', (e) => {
        addChatMessage(e.detail);
    });

    // Init Network
    debugEl.innerText = 'Connecting to server...';
    try {
        const myInfo = await network.init();
        localPlayerId = network.myId;
        
        world = new World(ctx);

        // Init local player
        const startX = Math.random() * 500 + 1750; // Spawn near center
        const startY = Math.random() * 500 + 1750;
        
        const me = new Player(localPlayerId, true, startX, startY);
        me.username = myInfo.username;
        me.avatarUrl = myInfo.avatarUrl;
        players.set(localPlayerId, me);
        
        // Initial presence update
        network.sendUpdate({
            x: me.x,
            y: me.y,
            username: me.username
        });

        debugEl.innerText = `Connected as ${me.username}`;
        initAudio().catch(() => {}); // Audio might fail if no interaction, that's ok

        requestAnimationFrame(loop);

    } catch (err) {
        debugEl.innerText = 'Connection failed. Reload to try again.';
        console.error(err);
    }
}

let lastTime = 0;
function loop(timestamp) {
    const dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
}

function update(dt) {
    // 1. Sync Network Peers
    const peers = network.peers;
    const currentPeerIds = Object.keys(peers);
    
    // Add new players
    currentPeerIds.forEach(id => {
        if (!players.has(id)) {
            // New player
            const p = new Player(id, id === localPlayerId);
            const info = network.getPeerInfo(id);
            p.username = info.username;
            p.avatarUrl = info.avatarUrl;
            
            // Set initial pos if available
            if (peers[id].x !== undefined) {
                p.x = peers[id].x;
                p.y = peers[id].y;
                p.targetX = p.x;
                p.targetY = p.y;
            }
            players.set(id, p);
            addSystemMessage(`${p.username} joined.`);
        } else {
            // Update existing remote player target
            const p = players.get(id);
            if (!p.isLocal) {
                const data = peers[id];
                if (data.x !== undefined) {
                    p.targetX = data.x;
                    p.targetY = data.y;
                }
            }
        }
    });

    // Remove disconnected players
    for (const [id, p] of players) {
        if (!peers[id] && id !== localPlayerId) { // WebsimSocket sometimes keeps self in presence?
            // Actually, network.peers is the source of truth for presence
            // If id is not in currentPeerIds, they left
             if (!currentPeerIds.includes(id) && id !== localPlayerId) {
                players.delete(id);
                addSystemMessage(`${p.username} left.`);
            }
        }
    }

    // 2. Update all entities
    for (const player of players.values()) {
        player.update(dt, input);
    }

    // 3. Send Network Update
    const me = players.get(localPlayerId);
    if (me) {
        network.sendUpdate({
            x: Math.round(me.x), // Round to integer to save bandwidth/bytes
            y: Math.round(me.y)
        });

        // Camera follow
        camera.x = me.x - camera.width / 2;
        camera.y = me.y - camera.height / 2;
        
        // Clamp camera to world
        camera.x = Math.max(0, Math.min(world.width - camera.width, camera.x));
        camera.y = Math.max(0, Math.min(world.height - camera.height, camera.y));
        
        // Audio
        if (me.isMoving && Math.random() < 0.05) {
             playFootstep();
        }
    }

    playerCountEl.innerText = `Online: ${players.size}`;
}

function draw() {
    // Clear
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (!world) return;

    // Draw World
    world.draw(camera);

    // Draw Players (Sorted by Y for crude depth sorting)
    const sortedPlayers = Array.from(players.values()).sort((a, b) => a.y - b.y);
    for (const p of sortedPlayers) {
        p.draw(ctx, camera);
    }
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    camera.width = canvas.width;
    camera.height = canvas.height;
}

function addChatMessage(data) {
    const el = document.createElement('div');
    el.className = 'chat-msg';
    
    const time = new Date(data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    el.innerHTML = `<span style="opacity:0.6; font-size: 0.8em;">[${time}]</span> <span class="name">${data.sender}:</span> ${escapeHtml(data.message)}`;
    
    chatMsgsEl.appendChild(el);
    chatMsgsEl.scrollTop = chatMsgsEl.scrollHeight;
}

function addSystemMessage(msg) {
    const el = document.createElement('div');
    el.className = 'chat-msg';
    el.style.color = '#fbbf24';
    el.style.fontStyle = 'italic';
    el.innerText = msg;
    chatMsgsEl.appendChild(el);
    chatMsgsEl.scrollTop = chatMsgsEl.scrollHeight;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.innerText = text;
    return div.innerHTML;
}

main();