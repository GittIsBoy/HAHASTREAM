import { useEffect, useRef, useState } from 'react';
import type { GameType, PublicOverlaySnapshot } from '../types/hahastream';
import { readStoredOverlaySnapshot } from '../lib/bridge';
import { OverlayRenderer } from './OverlayRenderer';

type LinkState = 'connecting' | 'live' | 'reconnecting' | 'unauthorized' | 'stopped';

export function OverlayPage() {
  const params = new URLSearchParams(window.location.search);
  const gameParam = (params.get('game') === 'valorant' ? 'valorant' : 'mlbb') as GameType;
  const token = params.get('token') || '';

  const [snapshot, setSnapshot] = useState<PublicOverlaySnapshot | null>(() =>
    readStoredOverlaySnapshot(gameParam)
  );
  const [linkState, setLinkState] = useState<LinkState>('connecting');
  const [testPing, setTestPing] = useState(false);
  const retryTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.body.classList.add('overlay-route');
    return () => document.body.classList.remove('overlay-route');
  }, []);

  useEffect(() => {
    let active = true;
    let attempt = 0;
    let socket: WebSocket | null = null;

    const triggerPing = () => {
      setTestPing(true);
      if (pingTimerRef.current) window.clearTimeout(pingTimerRef.current);
      pingTimerRef.current = window.setTimeout(() => setTestPing(false), 1200);
    };

    let bc: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      bc = new BroadcastChannel('hahastream-overlay-sync');
      bc.onmessage = (event) => {
        const data = event.data as {
          type?: string;
          gameType?: GameType;
          payload?: PublicOverlaySnapshot;
        };
        if (data?.payload && (!data.gameType || data.gameType === gameParam)) {
          setSnapshot(data.payload);
          setLinkState('live');
          if (data.type === 'test_ping') triggerPing();
        }
      };
    }

    const fetchInitialHttp = async () => {
      if (!token) return;
      try {
        const res = await fetch(
          `/api/overlay/state?token=${encodeURIComponent(token)}&game=${encodeURIComponent(gameParam)}`,
          { cache: 'no-store' }
        );
        if (res.status === 401) {
          if (active) setLinkState('unauthorized');
          return;
        }
        if (res.status === 503) {
          if (active) setLinkState('stopped');
          return;
        }
        if (res.ok) {
          const data = (await res.json()) as { payload?: PublicOverlaySnapshot };
          if (active && data.payload && data.payload.gameType === gameParam) {
            setSnapshot(data.payload);
          }
        }
      } catch {
        // WS reconnect handles transient issues
      }
    };

    const connectWs = () => {
      if (!active || !token) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws/overlay?token=${encodeURIComponent(token)}&game=${encodeURIComponent(gameParam)}`;
      try {
        socket = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        if (!active) return;
        attempt = 0;
        setLinkState('live');
      };

      socket.onmessage = (event) => {
        if (!active) return;
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            payload?: PublicOverlaySnapshot;
          };
          if (msg.payload && msg.payload.gameType === gameParam) {
            setSnapshot(msg.payload);
            if (msg.type === 'test_ping') triggerPing();
          }
        } catch {
          // ignore malformed frames
        }
      };

      socket.onclose = (ev) => {
        if (!active) return;
        if (ev.code === 4001) {
          setLinkState('unauthorized');
          return;
        }
        if (ev.code === 1012) {
          setLinkState('stopped');
          scheduleReconnect();
          return;
        }
        setLinkState('reconnecting');
        scheduleReconnect();
      };
    };

    const scheduleReconnect = () => {
      if (!active) return;
      attempt += 1;
      const delay = Math.min(8000, 600 * Math.pow(1.6, attempt));
      retryTimerRef.current = window.setTimeout(connectWs, delay);
    };

    fetchInitialHttp().then(connectWs);

    const heartbeat = window.setInterval(() => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'ping' }));
      }
    }, 15_000);

    return () => {
      active = false;
      window.clearInterval(heartbeat);
      if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
      if (pingTimerRef.current) window.clearTimeout(pingTimerRef.current);
      socket?.close();
      bc?.close();
    };
  }, [gameParam, token]);

  if (linkState === 'unauthorized') {
    return (
      <div className="p-4">
        <div className="inline-flex items-center px-3.5 py-2 rounded-[10px] bg-[#13151a]/95 border border-loss/40 font-mono text-[12px] text-loss">
          Overlay token invalid or revoked — copy a fresh URL from HAHASTREAM
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="p-4">
        <div className="inline-flex items-center px-3.5 py-2 rounded-[10px] bg-[#13151a]/90 border border-white/10 font-mono text-[12px] text-ink-secondary">
          Waiting for {gameParam.toUpperCase()} state…
        </div>
      </div>
    );
  }

  const warning =
    linkState === 'stopped' ? 'Server stopped' : linkState === 'reconnecting' ? 'Reconnecting' : null;

  return (
    <div className="p-4 bg-transparent min-h-screen">
      <OverlayRenderer snapshot={snapshot} isTestPing={testPing} connectionWarning={warning} />
    </div>
  );
}
