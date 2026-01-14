import { lerp, stringToColor } from './utils.js';

export class Player {
    constructor(id, isLocal, startX, startY) {
        this.id = id;
        this.isLocal = isLocal;
        this.x = startX || 2000;
        this.y = startY || 2000;
        this.targetX = this.x;
        this.targetY = this.y;
        this.speed = 300; // pixels per second
        this.radius = 20;
        this.username = "Player";
        this.avatarUrl = null;
        
        // Visuals
        this.color = stringToColor(id);
        this.sprite = new Image();
        this.sprite.src = 'player.png';
        
        // Animation
        this.frame = 0;
        this.frameCount = 4; // Assuming 4 frames in sprite sheet
        this.frameTimer = 0;
        this.isMoving = false;
        this.direction = 1; // 1 right, -1 left
    }

    update(dt, input) {
        if (this.isLocal) {
            // Local prediction
            let dx = 0;
            let dy = 0;

            if (input.keys['w'] || input.keys['arrowup']) dy = -1;
            if (input.keys['s'] || input.keys['arrowdown']) dy = 1;
            if (input.keys['a'] || input.keys['arrowleft']) dx = -1;
            if (input.keys['d'] || input.keys['arrowright']) dx = 1;

            if (input.joystick) {
                dx = input.joystick.x;
                dy = input.joystick.y;
            }

            // Normalize diagonal
            if (dx !== 0 || dy !== 0) {
                const len = Math.sqrt(dx*dx + dy*dy);
                // If joystick, length might be < 1, so we clamp max speed but allow slow walking
                const scale = (len > 1) ? 1/len : 1; 
                dx *= scale;
                dy *= scale;
                this.isMoving = true;
            } else {
                this.isMoving = false;
            }

            this.x += dx * this.speed * dt;
            this.y += dy * this.speed * dt;

            // Direction for sprite flipping
            if (dx > 0) this.direction = 1;
            if (dx < 0) this.direction = -1;

            // World bounds
            this.x = Math.max(this.radius, Math.min(4000 - this.radius, this.x));
            this.y = Math.max(this.radius, Math.min(4000 - this.radius, this.y));

        } else {
            // Remote interpolation
            // The alpha 0.1 is a simple smoothing factor. 
            // For better results we'd use time-based interpolation, but simple lerp works well for this scale.
            const smoothFactor = 10 * dt; // Adjust for frame rate
            this.x = lerp(this.x, this.targetX, Math.min(smoothFactor, 1));
            this.y = lerp(this.y, this.targetY, Math.min(smoothFactor, 1));
            
            const dist = Math.sqrt(Math.pow(this.targetX - this.x, 2) + Math.pow(this.targetY - this.y, 2));
            this.isMoving = dist > 2; // Threshold for animation

            if (this.targetX > this.x + 1) this.direction = 1;
            if (this.targetX < this.x - 1) this.direction = -1;
        }

        // Animation update
        if (this.isMoving) {
            this.frameTimer += dt;
            if (this.frameTimer > 0.15) {
                this.frame = (this.frame + 1) % this.frameCount;
                this.frameTimer = 0;
            }
        } else {
            this.frame = 0;
        }
    }

    draw(ctx, camera) {
        // Culling: check if player is visible
        if (
            this.x + this.radius < camera.x ||
            this.x - this.radius > camera.x + camera.width ||
            this.y + this.radius < camera.y ||
            this.y - this.radius > camera.y + camera.height
        ) {
            return; // Don't draw off-screen players
        }

        const screenX = Math.round(this.x - camera.x);
        const screenY = Math.round(this.y - camera.y);

        // Draw shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(screenX, screenY + 15, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw sprite or fallback circle
        // Assuming sprite is 32x32 frames, scale to 64x64
        const spriteSize = 32;
        const drawSize = 64;
        
        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.scale(this.direction, 1); // Flip horizontally if moving left
        // Draw centered
        ctx.drawImage(
            this.sprite,
            this.frame * spriteSize, 0, spriteSize, spriteSize,
            -drawSize/2, -drawSize/2 - 10, drawSize, drawSize // Offset Y to stand on shadow
        );
        ctx.restore();

        // Draw Name
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'white';
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 3;
        ctx.strokeText(this.username, screenX, screenY - 45);
        ctx.fillText(this.username, screenX, screenY - 45);
    }
}