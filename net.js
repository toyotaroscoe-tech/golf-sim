// WebSocket client for the local bridge, with auto-reconnect.
import { normalizeShot } from './telemetry.js';

export function connectBridge({ onShot, onStatus, onError }) {
  const url = location.protocol === 'file:' ? 'ws://localhost:8080' : `ws://${location.host}`;
  let delay = 500;
  const seen = [];
  const open = () => {
    const ws = new WebSocket(`${url}/?role=viewer`);
    ws.onopen = () => { delay = 500; onStatus(true); };
    ws.onclose = () => { onStatus(false); setTimeout(open, delay); delay = Math.min(delay * 2, 5000); };
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'ack') return;
        const shot = normalizeShot(msg);
        if (seen.includes(shot.shotId)) return;
        seen.push(shot.shotId);
        if (seen.length > 50) seen.shift();
        onShot(shot);
      } catch (e) { onError(e.message); }
    };
  };
  open();
}
