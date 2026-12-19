import Peer, { type DataConnection } from 'peerjs';
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  roomCodeToPeerId,
  type PvpInputState,
  type PvpLoadout,
  type PvpMatchState,
} from './pvpLogic';

export type PvpNetRole = 'host' | 'guest';

export type PvpConnectionStatus =
  | 'idle'
  | 'creating'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'disconnected';

export type PvpWireMessage =
  | { type: 'lobby:hello'; loadout: PvpLoadout }
  | { type: 'lobby:state'; hostLoadout: PvpLoadout; guestLoadout: PvpLoadout | null; noCheatsOnly: boolean }
  | { type: 'match:start'; hostLoadout: PvpLoadout; guestLoadout: PvpLoadout; santaTheme: boolean }
  | { type: 'match:input'; input: PvpInputState }
  | { type: 'match:action'; action: 'roll' | 'ability'; input: PvpInputState }
  | { type: 'match:snapshot'; state: PvpMatchState }
  | { type: 'match:rematch_ready'; side: 'host' | 'guest' }
  | { type: 'lobby:return' };

export interface PvpNetCallbacks {
  onStatus: (status: PvpConnectionStatus, detail?: string) => void;
  onMessage: (msg: PvpWireMessage) => void;
  onPeerClose: () => void;
}

export class PvpNetworkClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  public role: PvpNetRole | null = null;
  public roomCode = '';
  private callbacks: PvpNetCallbacks;
  private destroyed = false;

  constructor(callbacks: PvpNetCallbacks) {
    this.callbacks = callbacks;
  }

  public host(attempt = 0): void {
    this.cleanup();
    this.destroyed = false;
    this.role = 'host';
    const code = generateRoomCode();
    this.roomCode = code;
    this.callbacks.onStatus('creating', `Opening room ${code}...`);

    const peerId = roomCodeToPeerId(code);
    const peer = new Peer(peerId, {
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.destroyed) return;
      this.callbacks.onStatus('waiting', code);
    });

    peer.on('connection', (incoming) => {
      if (this.destroyed) {
        incoming.close();
        return;
      }
      if (this.conn && this.conn.open) {
        // Already paired with an opponent — keep room strictly 1v1
        incoming.close();
        return;
      }
      this.attachConnection(incoming);
    });

    peer.on('error', (err) => {
      if (this.destroyed) return;
      const errType = (err as { type?: string }).type;
      if (errType === 'unavailable-id' && attempt < 4) {
        this.host(attempt + 1);
        return;
      }
      this.callbacks.onStatus('error', err.message || 'Could not create room.');
    });

    peer.on('disconnected', () => {
      if (this.destroyed) return;
      // Attempt silent signaling reconnect if peer stays alive
      try {
        if (this.peer && !this.peer.destroyed) this.peer.reconnect();
      } catch {
        // ignore
      }
    });
  }

  public join(rawCode: string): void {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      this.callbacks.onStatus('error', 'Enter a 4-letter room code.');
      return;
    }
    this.cleanup();
    this.destroyed = false;
    this.role = 'guest';
    this.roomCode = code;
    this.callbacks.onStatus('connecting', `Joining ${code}...`);

    const peer = new Peer({
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    });
    this.peer = peer;

    peer.on('open', () => {
      if (this.destroyed) return;
      const conn = peer.connect(roomCodeToPeerId(code), { reliable: true });
      this.attachConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.destroyed) return;
      const errType = (err as { type?: string }).type;
      if (errType === 'peer-unavailable') {
        this.callbacks.onStatus('error', `Room "${code}" not found. Check the code and host status.`);
      } else {
        this.callbacks.onStatus('error', err.message || 'Connection failed.');
      }
    });
  }

  private attachConnection(conn: DataConnection): void {
    this.conn = conn;
    conn.on('open', () => {
      if (this.destroyed) return;
      this.callbacks.onStatus('connected', this.roomCode);
    });
    conn.on('data', (data) => {
      if (this.destroyed) return;
      if (data && typeof data === 'object' && 'type' in data) {
        this.callbacks.onMessage(data as PvpWireMessage);
      }
    });
    conn.on('close', () => {
      if (this.destroyed) return;
      this.conn = null;
      this.callbacks.onStatus('disconnected', 'Opponent left the duel.');
      this.callbacks.onPeerClose();
    });
    conn.on('error', () => {
      if (this.destroyed) return;
      this.callbacks.onStatus('error', 'Peer connection error.');
    });
  }

  public send(msg: PvpWireMessage): void {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(msg);
      } catch {
        // Ignore transient WebRTC send errors on close
      }
    }
  }

  public isConnected(): boolean {
    return Boolean(this.conn && this.conn.open);
  }

  public cleanup(): void {
    this.destroyed = true;
    try {
      this.conn?.close();
    } catch {
      // ignore
    }
    this.conn = null;
    try {
      this.peer?.destroy();
    } catch {
      // ignore
    }
    this.peer = null;
  }
}
