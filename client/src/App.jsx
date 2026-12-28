import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BrowserCard, KeysCard, MediaCard, PlayerKeys, VolumeCard } from './components/Controls.jsx';
import KeyboardCapture from './components/KeyboardCapture.jsx';
import Pairing from './components/Pairing.jsx';
import PowerSheet, { formatLeft, useNow } from './components/PowerSheet.jsx';
import { ShortcutEditor, ShortcutGrid } from './components/Shortcuts.jsx';
import Touchpad from './components/Touchpad.jsx';
import { Btn, List, Modal, Row, SwitchRow } from './components/ui.jsx';
import { Remote, loadToken, saveToken } from './remote.js';
import { setTyping } from './viewport.js';

const PREFS_KEY = 'mandopc.prefs';
const DEFAULT_PREFS = { sensitivity: 1.4, scrollSensitivity: 1, dim: false, theme: 'auto' };

function loadPrefs() {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return DEFAULT_PREFS;
  }
}

// Órdenes que no cambian dónde se está escribiendo en el PC.
const KEEPS_TEXT = new Set(['move', 'scroll', 'volume', 'media', 'up', 'timer.set', 'timer.cancel', 'shortcuts.save']);

const SHEET_OUT_MS = 300; // --sheet-out de styles.css más un margen para que la animación acabe

const THEMES = { auto: 'Automático', light: 'Claro', dark: 'Oscuro' };
const CONN_LABEL = { connecting: 'Conectando…', online: 'Conectado', offline: 'Sin conexión', unauthorized: 'No autorizado' };

// Móvil en vertical: touchpad arriba, reproducción y volumen abajo, el resto en el panel «Más».
const PHONE_QUERY = '(max-width: 600px) and (orientation: portrait)';

function useMatchMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

function StatusBar({ conn, host, latency, status, timer, onPower, onSettings, onDim, dim, onMore }) {
  const now = useNow(!!timer);
  const timerBtn = timer && (
    <Btn className="timer-pill" icon="timer" label={formatLeft(timer.endsAt - now)} title="Temporizador" onPress={onPower} />
  );
  return (
    <header className="topbar">
      <div className={`conn conn-${conn}`}>
        <h1>{host || 'Mando PC'}</h1>
        <p>
          <span className="dot" />
          <span role="status">{CONN_LABEL[conn]}</span>
          {/* En el móvil no caben el nombre, la cápsula y el temporizador: este ocupa el sitio de la latencia. */}
          {onMore && timerBtn}
          {conn === 'online' && latency != null && !(onMore && timer) && <span>· {latency} ms</span>}
        </p>
      </div>
      {!onMore && (
        <div className="now-playing" title={status?.title}>
          <span className={`eq ${status?.playing ? 'on' : ''}`} aria-label={status?.playing ? 'Sonando' : 'En silencio'}>
            <i />
            <i />
            <i />
          </span>
          <span className="np-text">
            <b>{status?.title || 'Sin ventana activa'}</b>
            {status?.process && <small>{status.process}</small>}
          </span>
        </div>
      )}
      {!onMore && timerBtn}
      <div className="toolbar">
        {onMore ? (
          <Btn icon="apps" className="ghost round" title="Más controles" onPress={onMore} />
        ) : (
          <Btn icon="dim" className={`ghost round ${dim ? 'on' : ''}`} title="Atenuar la app" onPress={onDim} />
        )}
        <Btn icon="settings" className="ghost round" title="Ajustes" onPress={onSettings} />
        <Btn icon="power" className="ghost round power-trigger" title="Energía" onPress={onPower} />
      </div>
    </header>
  );
}

function SettingsSheet({ prefs, setPrefs, onClose, onUnpair }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <Modal title="Ajustes" onClose={onClose}>
      <h3 className="section-title">Apariencia</h3>
      <div className="segmented" role="group" aria-label="Apariencia">
        {Object.entries(THEMES).map(([id, label]) => (
          <button key={id} type="button" className={prefs.theme === id ? 'on' : ''} aria-pressed={prefs.theme === id} onClick={() => setPrefs({ ...prefs, theme: id })}>
            {label}
          </button>
        ))}
      </div>
      <List>
        <SwitchRow icon="dim" tint="#5e5ce6" label="Atenuar la app" checked={prefs.dim} onChange={(dim) => setPrefs({ ...prefs, dim })} />
      </List>
      <h3 className="section-title">Velocidad del panel táctil</h3>
      <div className="list">
        <label className="range-row">
          <span>Cursor</span>
          <input className="slider" style={{ '--fill-to': `${((prefs.sensitivity - 0.5) / 2.5) * 100}%` }} type="range" min="0.5" max="3" step="0.1" value={prefs.sensitivity} onChange={(e) => setPrefs({ ...prefs, sensitivity: Number(e.target.value) })} />
          <b>{prefs.sensitivity.toFixed(1)}</b>
        </label>
        <label className="range-row">
          <span>Desplazamiento</span>
          <input className="slider" style={{ '--fill-to': `${((prefs.scrollSensitivity - 0.3) / 2.7) * 100}%` }} type="range" min="0.3" max="3" step="0.1" value={prefs.scrollSensitivity} onChange={(e) => setPrefs({ ...prefs, scrollSensitivity: Number(e.target.value) })} />
          <b>{prefs.scrollSensitivity.toFixed(1)}</b>
        </label>
      </div>
      <p className="note">
        Limitación de Windows: si la ventana activa se ejecuta como administrador, el ratón y el teclado del mando no le llegan.
      </p>
      <List>
        <Row icon="reload" tint="#3b74de" label="Recargar app" onClick={() => location.reload()} />
        <Row
          icon="trash"
          tint="#e5342b"
          className={`destructive ${confirm ? 'armed' : ''}`}
          label={confirm ? 'Pulsa otra vez para olvidar este PC' : 'Olvidar este PC'}
          hint={confirm ? 'Para confirmar' : 'Tendrás que volver a emparejarlo.'}
          chevron={!confirm}
          onClick={() => (confirm ? onUnpair() : setConfirm(true))}
        />
      </List>
    </Modal>
  );
}

// Panel del móvil con lo que no cabe en pantalla: accesos, teclas y navegador.
function MoreSheet({ shortcuts, send, kbActive, onKeyboard, onEditShortcuts, onClose }) {
  return (
    <Modal title="Más controles" onClose={onClose}>
      <PlayerKeys send={send} />
      <ShortcutGrid shortcuts={shortcuts} send={send} onEdit={onEditShortcuts} onOpened={onClose} />
      <KeysCard send={send} onKeyboard={onKeyboard} keyboardActive={kbActive} />
      <BrowserCard send={send} />
    </Modal>
  );
}

export default function App() {
  const [token, setToken] = useState(loadToken);
  const [conn, setConn] = useState('connecting');
  const [hello, setHello] = useState(null);
  const [shortcuts, setShortcuts] = useState([]);
  const [status, setStatus] = useState(null);
  const [volume, setVolume] = useState({ level: null, muted: false });
  const [timer, setTimer] = useState(null);
  const [latency, setLatency] = useState(null);
  const [toast, setToast] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [sheetClosing, setSheetClosing] = useState(false);
  const sheetTimer = useRef(0);
  const [kbActive, setKbActive] = useState(false);
  const [prefs, setPrefsState] = useState(loadPrefs);
  const isPhone = useMatchMedia(PHONE_QUERY);
  const remote = useRef(null);
  const kb = useRef(null);
  const toastTimer = useRef(0);

  const setPrefs = (p) => {
    setPrefsState(p);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch {}
    window.applyTheme(p.theme); // definida en index.html, para que el tema esté puesto antes de pintar
  };

  const showToast = useCallback((message, kind = 'info') => {
    setToast({ message, kind });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    if (!token) return;
    const r = new Remote(token, (msg) => {
      switch (msg.type) {
        case 'conn':
          setConn(msg.state);
          break;
        case 'hello':
          setHello(msg);
          setShortcuts(msg.shortcuts);
          setTimer(msg.timer);
          if (msg.status) {
            setStatus(msg.status);
            setVolume({ level: msg.status.level, muted: msg.status.muted });
          }
          break;
        case 'status':
          setStatus(msg.status);
          setVolume({ level: msg.status.level, muted: msg.status.muted });
          break;
        case 'volume':
          setVolume({ level: msg.level, muted: msg.muted });
          break;
        case 'shortcuts':
          setShortcuts(msg.shortcuts);
          break;
        case 'timer':
          setTimer(msg.timer);
          break;
        case 'latency':
          setLatency(msg.ms);
          break;
        case 'toast':
          showToast(msg.message);
          break;
        case 'error':
          showToast(msg.message, 'error');
          break;
      }
    });
    remote.current = r;
    return () => r.close();
  }, [token, showToast]);

  const sendRaw = useCallback((msg) => {
    if (!remote.current?.send(msg) && msg.type !== 'move' && msg.type !== 'scroll') showToast('Sin conexión con el PC', 'error');
  }, [showToast]);

  // Un clic o una tecla pueden mover el cursor del PC: lo ya escrito deja de poder corregirse desde el móvil.
  const send = useCallback((msg) => {
    sendRaw(msg);
    if (!KEEPS_TEXT.has(msg.type)) kb.current?.reset();
  }, [sendRaw]);

  // Tras un corte no se sabe qué llegó al PC, así que se empieza de cero.
  useEffect(() => kb.current?.reset(), [conn]);

  useLayoutEffect(() => {
    setTyping(kbActive && isPhone, () => {
      kb.current?.close();
      setKbActive(false);
    });
  }, [kbActive, isPhone]);

  const onSeek = useCallback((dir) => send({ type: 'seek', dir }), [send]);

  const openSheet = (name) => {
    clearTimeout(sheetTimer.current);
    setSheetClosing(false);
    setSheet(name);
  };

  // El panel sigue montado mientras se anima la salida (.sheet-closing en styles.css).
  const closeSheet = () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return openSheet(null);
    setSheetClosing(true);
    clearTimeout(sheetTimer.current);
    sheetTimer.current = setTimeout(() => openSheet(null), SHEET_OUT_MS);
  };

  const unpair = () => {
    remote.current?.close();
    saveToken(null);
    setToken(null);
    openSheet(null);
  };

  if (!token || conn === 'unauthorized') {
    return (
      <Pairing
        reason={conn === 'unauthorized' ? 'El PC ya no reconoce este dispositivo. Vuelve a emparejarlo.' : ''}
        onPaired={(t) => {
          saveToken(t);
          setConn('connecting');
          setToken(t);
        }}
      />
    );
  }

  // En el móvil estos botones solo se ven sin teclado (al salir los tapa), así que siempre lo abren, aunque
  // el campo conserve el foco. Se cierra con «Cerrar» o desde el propio teclado.
  const kbToggles = kbActive && !isPhone;
  const toggleKeyboard = () => (kbToggles ? kb.current.close() : kb.current.open());
  const toggleDim = () => setPrefs({ ...prefs, dim: !prefs.dim });
  const touchpad = <Touchpad send={send} sensitivity={prefs.sensitivity} scrollSensitivity={prefs.scrollSensitivity} onSeek={onSeek} />;
  const media = <MediaCard phone={isPhone} status={status} send={send} seekSeconds={hello?.seekSeconds ?? 10} />;

  return (
    <div className={`app ${isPhone ? 'phone' : ''} ${prefs.dim ? 'dim' : ''} ${conn !== 'online' ? 'disconnected' : ''} ${conn === 'connecting' ? 'connecting' : ''} ${sheetClosing ? 'sheet-closing' : ''}`}>
      {/* En el móvil, el campo de escritura sustituye a la barra superior. Va fuera de los dos diseños para
          que no se vuelva a montar (y pierda el foco) al girarlo. */}
      <div className="app-head">
        <StatusBar
          conn={conn}
          host={hello?.host}
          latency={latency}
          status={status}
          timer={timer}
          dim={prefs.dim}
          onDim={toggleDim}
          onPower={() => openSheet('power')}
          onSettings={() => openSheet('settings')}
          onMore={isPhone ? () => openSheet('more') : null}
        />
        <KeyboardCapture ref={kb} send={sendRaw} active={kbActive} onActiveChange={setKbActive} />
      </div>

      {isPhone ? (
        <main className="phone-layout">
          {/* Los botones van fuera del touchpad (hermanos, no hijos) para que tocarlos no haga clic en el PC. */}
          <div className="pad-wrap">
            {touchpad}
            <div className="pad-caption" aria-hidden="true">
              Desliza para mover · Toca para hacer clic
            </div>
          </div>
          <div className="phone-deck">
            <div className="pad-tools">
              <Btn
                icon="minimize"
                label="Minimizar"
                title="Minimizar la ventana de la pantalla"
                onPress={() => send({ type: 'window.minimize' })}
              />
              <Btn icon="gestures" label="Gestos" onPress={() => openSheet('gestures')} />
              <Btn
                icon="keyboard"
                className="kbd-fab"
                label="Teclado"
                onRelease={toggleKeyboard}
              />
            </div>
            {media}
            <VolumeCard send={send} level={volume.level} muted={volume.muted} compact />
          </div>
        </main>
      ) : (
      <main className="layout">
        <aside className="col col-left">
          <ShortcutGrid shortcuts={shortcuts} send={send} onEdit={() => openSheet('shortcuts')} />
          <KeysCard send={send} onKeyboard={toggleKeyboard} keyboardActive={kbActive} />
          <BrowserCard send={send} />
        </aside>

        {/* Clic y clic derecho: un toque con uno o dos dedos en el touchpad. */}
        <section className="col col-center">{touchpad}</section>

        <aside className="col col-right">
          {media}
          <VolumeCard send={send} level={volume.level} muted={volume.muted} />
        </aside>
      </main>
      )}

      {!isPhone && conn !== 'online' && (
        <div className="offline-banner">
          <span className="spinner" /> {CONN_LABEL[conn]} — reintentando…
        </div>
      )}
      {toast && <div className={`toast ${toast.kind}`}>{toast.message}</div>}

      {sheet === 'gestures' && (
        <Modal title="Gestos del panel táctil" onClose={closeSheet}>
          <dl className="gesture-list">
            <dt>Un dedo</dt><dd>Desliza para mover el cursor. Toca para hacer clic.</dd>
            <dt>Dos dedos</dt><dd>Desliza para desplazarte por la página. Toca para hacer clic derecho.</dd>
            <dt>Arrastrar</dt><dd>Toca dos veces y mantén el dedo apoyado en el segundo toque mientras lo mueves.</dd>
            <dt>Tres dedos</dt><dd>Desliza a izquierda o derecha para retroceder o avanzar en el vídeo.</dd>
          </dl>
        </Modal>
      )}
      {sheet === 'more' && (
        <MoreSheet
          shortcuts={shortcuts}
          send={send}
          kbActive={kbToggles}
          // El teclado se abre dentro del toque (si no, iOS no lo saca) y el panel se cierra para escribir.
          onKeyboard={() => {
            toggleKeyboard();
            closeSheet();
          }}
          onEditShortcuts={() => openSheet('shortcuts')}
          onClose={closeSheet}
        />
      )}
      {sheet === 'power' && <PowerSheet send={send} timer={timer} onClose={closeSheet} />}
      {sheet === 'shortcuts' && <ShortcutEditor shortcuts={shortcuts} send={send} onClose={closeSheet} />}
      {sheet === 'settings' && <SettingsSheet prefs={prefs} setPrefs={setPrefs} onClose={closeSheet} onUnpair={unpair} />}
    </div>
  );
}
