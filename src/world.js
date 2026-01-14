// Manages the game world (background, tiles)
export class World {
    constructor(ctx) {
        this.ctx = ctx;
        this.tileSize = 64;
        this.width = 4000; // Virtual pixels
        this.height = 4000;
        this.tileImg = new Image();
        this.tileImg.src = 'grass_tile.png';
        this.loaded = false;
        this.tileImg.onload = () => { this.loaded = true; };
    }

    draw(camera) {
        if (!this.loaded) return;

        // Calculate visible tile range (Culling / AOI optimization)
        const startCol = Math.floor(camera.x / this.tileSize);
        const endCol = startCol + (camera.width / this.tileSize) + 1;
        const startRow = Math.floor(camera.y / this.tileSize);
        const endRow = startRow + (camera.height / this.tileSize) + 1;

        // Draw only visible tiles
        for (let c = startCol; c <= endCol; c++) {
            for (let r = startRow; r <= endRow; r++) {
                this.ctx.drawImage(
                    this.tileImg,
                    Math.round(c * this.tileSize - camera.x),
                    Math.round(r * this.tileSize - camera.y),
                    this.tileSize,
                    this.tileSize
                );
            }
        }
        
        // Draw world borders
        this.ctx.strokeStyle = '#ff0000';
        this.ctx.lineWidth = 5;
        this.ctx.strokeRect(-camera.x, -camera.y, this.width, this.height);
    }
}