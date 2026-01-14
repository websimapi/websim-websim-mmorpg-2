// Linear interpolation
export function lerp(start, end, t) {
    return start * (1 - t) + end * t;
}

// Clamp value
export function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

// Check if mobile
export function isMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

// Generate a random color for players without avatars
export function stringToColor(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00ffffff).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
}