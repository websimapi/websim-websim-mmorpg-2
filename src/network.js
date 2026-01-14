// Wraps WebsimSocket to handle networking logic
export class NetworkManager {
    constructor() {
        this.room = new WebsimSocket();
        this.peers = {};
        this.myId = null;
        this.lastUpdate = 0;
        this.updateRate = 50; // ms (20 updates per second max)
    }

    async init() {
        await this.room.initialize();
        this.myId = this.room.clientId;
        
        // Initial peers
        this.syncPeers();

        // Subscribe to changes
        this.room.subscribePresence((presence) => {
            this.syncPeers();
        });

        // Handle chat events
        this.room.onmessage = (event) => {
            const data = event.data;
            if (data.type === 'chat') {
                document.dispatchEvent(new CustomEvent('chat-message', { detail: data }));
            }
        };

        return this.room.peers[this.myId];
    }

    syncPeers() {
        // We just store the reference, the game loop handles interpolation
        this.peers = this.room.presence;
    }

    // Send my position to others
    // We only send X, Y, and AnimState to save bandwidth
    sendUpdate(state) {
        const now = Date.now();
        if (now - this.lastUpdate > this.updateRate) {
            this.room.updatePresence(state);
            this.lastUpdate = now;
        }
    }

    sendChat(message) {
        this.room.send({
            type: 'chat',
            message: message,
            sender: this.room.peers[this.myId].username,
            timestamp: Date.now()
        });
    }

    getPeerInfo(id) {
        return this.room.peers[id] || { username: 'Unknown', avatarUrl: null };
    }
}