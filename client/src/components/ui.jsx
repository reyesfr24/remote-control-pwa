import { useEffect, useRef, useState } from 'react';

// Iconos de trazo (24x24) dibujados a mano para no depender de librerías.
const PATHS = {
  gestures: 'M8 13V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v5a8 8 0 0 1-8 8c-3 0-5-1.6-6.5-4l-3.1-5a1.8 1.8 0 0 1 2.8-2.2L8 13Z',
  seekBack: 'M12 5a8.6 8.6 0 1 1-6.4 2.9M12 2 9 5l3 3',
  seekForward: 'M12 5a8.6 8.6 0 1 0 6.4 2.9M12 2l3 3-3 3',
  play: 'M7 5v14l11-7z',
  playpause: 'M5 5v14l8-7zM15 5v14M19 5v14',
  back10: 'M11 7 6 12l5 5M18 7l-5 5 5 5',
  fwd10: 'M13 7l5 5-5 5M6 7l5 5-5 5',
  prev: 'M18 6 9 12l9 6zM6 6v12',
  next: 'M6 6l9 6-9 6zM18 6v12',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  volume: 'M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  keyboard: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  power: 'M12 3v8M6.3 7.3a8 8 0 1 0 11.4 0',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  monitorOff: 'M3 5h18v11H3zM8 20h8M12 16v4M3 3l18 18',
  restart: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  settings: 'M10.3 5.2L10.6 2.7L13.4 2.7L13.7 5.2L15.6 6.0L17.6 4.4L19.6 6.4L18.0 8.4L18.8 10.3L21.3 10.6L21.3 13.4L18.8 13.7L18.0 15.6L19.6 17.6L17.6 19.6L15.6 18.0L13.7 18.8L13.4 21.3L10.6 21.3L10.3 18.8L8.4 18.0L6.4 19.6L4.4 17.6L6.0 15.6L5.2 13.7L2.7 13.4L2.7 10.6L5.2 10.3L6.0 8.4L4.4 6.4L6.4 4.4L8.4 6.0zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  apps: 'M5.5 4h3A1.5 1.5 0 0 1 10 5.5v3A1.5 1.5 0 0 1 8.5 10h-3A1.5 1.5 0 0 1 4 8.5v-3A1.5 1.5 0 0 1 5.5 4zM15.5 4h3A1.5 1.5 0 0 1 20 5.5v3a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 14 8.5v-3A1.5 1.5 0 0 1 15.5 4zM5.5 14h3a1.5 1.5 0 0 1 1.5 1.5v3A1.5 1.5 0 0 1 8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3A1.5 1.5 0 0 1 5.5 14zM15.5 14h3a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a1.5 1.5 0 0 1-1.5-1.5v-3a1.5 1.5 0 0 1 1.5-1.5z',
  close: 'M6 6l12 12M18 6 6 18',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  left: 'M19 12H5M11 6l-6 6 6 6',
  right: 'M5 12h14M13 6l6 6-6 6',
  navBack: 'M15 6l-6 6 6 6',
  navFwd: 'M9 6l6 6-6 6',
  closeTab: 'M3 7h8l2-3h8v16H3zM10 11l4 4M14 11l-4 4',
  timer: 'M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  enter: 'M20 5v7a3 3 0 0 1-3 3H5M9 11l-4 4 4 4',
  tv: 'M3 6h18v12H3zM8 21h8',
  dim: 'M12 3v2M12 19v2M5 12H3M21 12h-2M7 7 5.6 5.6M18.4 18.4 17 17M7 17l-1.4 1.4M18.4 5.6 17 7M12 16a4 4 0 1 0 0-8z',
  dblclick: 'M8 3v3M3 8h3M5 5l2 2M10 10l10 4-4 2-2 4z',
  mouseLeft: 'M7 4h10a2 2 0 0 1 2 2v12a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5V6a2 2 0 0 1 2-2zM12 4v7M5 11h14',
  desktop: 'M3 4h18v12H3zM8 20h8M12 16v4',
  minimize: 'M3 4h18v16H3zM8 15h8',
  zoomIn: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M11 8v6M8 11h6',
  zoomOut: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5M8 11h6',
  reload: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  subtitles: 'M3 5h18v14H3zM7 15h4M13 15h4M7 11h10',
};

// Rellenos, como los controles de reproducción de Apple.
const FILLED = new Set(['play', 'playpause', 'prev', 'next']);

export function Icon({ name, size = 22 }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={FILLED.has(name) ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name] || ''} />
    </svg>
  );
}

// Tras cada toque iOS genera un clic, y no siempre deja anularlo (p. ej. mientras el teclado se está
// cerrando). Si llega tarde quitaría el foco al campo o pulsaría otra vez, así que se descarta.
function dropGhostClick() {
  const drop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'click') end();
  };
  const end = () => {
    clearTimeout(timer);
    for (const type of ['mousedown', 'mouseup', 'click']) window.removeEventListener(type, drop, true);
    window.removeEventListener('touchstart', end, true);
  };
  for (const type of ['mousedown', 'mouseup', 'click']) window.addEventListener(type, drop, true);
  window.addEventListener('touchstart', end, true); // un toque nuevo ya es del usuario
  const timer = setTimeout(end, 700);
}

// Botón táctil: dispara al tocar (sin esperar al "click") y, con `repeat`, repite mientras se mantiene.
// `onRelease`, en su lugar, dispara al levantar el dedo. Es para lo que saca o quita el teclado: iOS solo lo
// abre con seguridad en ese momento y, si el botón se ha movido, el clic que genera después caería en otra
// parte y quitaría el foco. Por eso se anula o, si no se puede, se descarta.
export function Btn({ onPress, onRelease, repeat = false, className = '', icon, label, title, children, disabled, style }) {
  const timers = useRef({});
  const scrolled = useRef(false);
  const press = useRef(onPress);
  press.current = onPress;

  useEffect(() => () => stop(), []);

  function stop() {
    clearTimeout(timers.current.delay);
    clearInterval(timers.current.interval);
  }

  function down(e) {
    if (disabled) return;
    e.preventDefault();
    scrolled.current = false;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    press.current?.();
    if (repeat && onPress) {
      stop();
      timers.current.delay = setTimeout(() => {
        timers.current.interval = setInterval(() => press.current?.(), 110);
      }, 420);
    }
  }

  return (
    <button
      type="button"
      className={`btn ${className}`}
      onPointerDown={down}
      onTouchEnd={
        onRelease &&
        ((e) => {
          if (e.cancelable) e.preventDefault();
          dropGhostClick();
          if (!disabled && !scrolled.current) onRelease();
        })
      }
      onClick={onRelease}
      onPointerUp={stop}
      onPointerCancel={() => {
        scrolled.current = true; // el toque ha acabado desplazando la hoja: no es una pulsación
        stop();
      }}
      onLostPointerCapture={stop}
      onContextMenu={(e) => e.preventDefault()}
      disabled={disabled}
      title={title || label}
      aria-label={title || label}
      style={style}
    >
      {icon && <Icon name={icon} />}
      {label && <span className="btn-label">{label}</span>}
      {children}
    </button>
  );
}

export function Card({ title, children, className = '', action }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-head">
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

// Lista agrupada al estilo de iOS. Las filas usan `onClick` y no `onPointerDown` como `Btn`:
// ocupan todo el ancho y, si no, empezar a desplazar la hoja sobre una de ellas la activaría.
export function List({ children }) {
  return <div className="list">{children}</div>;
}

export function Row({ icon, tint, label, hint, detail, className = '', chevron = true, ...props }) {
  return (
    <button type="button" className={`row ${className}`} {...props}>
      <span className="row-icon" style={{ '--tint': tint }}>
        <Icon name={icon} size={20} />
      </span>
      <span className="row-text">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </span>
      {detail && <span className="row-detail">{detail}</span>}
      {chevron && <Icon name="navFwd" size={16} />}
    </button>
  );
}

export function SwitchRow({ icon, tint, label, checked, onChange }) {
  return (
    <label className="row">
      <span className="row-icon" style={{ '--tint': tint }}>
        <Icon name={icon} size={20} />
      </span>
      <span className="row-text">{label}</span>
      <input className="switch" type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

// Indica si queda contenido por encima o por debajo de lo visible, para difuminar ese borde.
function useScrollEdges(ref) {
  const [edges, setEdges] = useState('');
  useEffect(() => {
    const el = ref.current;
    const update = () => {
      const above = el.scrollTop > 4;
      const below = el.scrollHeight - el.clientHeight - el.scrollTop > 4;
      setEdges(`${above ? 'more-above' : ''} ${below ? 'more-below' : ''}`);
    };
    // El contenido cambia de alto sin avisar (p. ej. al desplegar «Más»): se vigila cada bloque.
    const sizes = new ResizeObserver(update);
    const watch = () => {
      sizes.disconnect();
      for (const node of [el, ...el.children]) sizes.observe(node);
    };
    const blocks = new MutationObserver(watch);
    watch();
    blocks.observe(el, { childList: true });
    el.addEventListener('scroll', update, { passive: true });
    return () => {
      sizes.disconnect();
      blocks.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, [ref]);
  return edges;
}

export function Modal({ title, onClose, children, wide }) {
  const sheet = useRef(null);
  const drag = useRef(null);
  const body = useRef(null);
  const edges = useScrollEdges(body);

  // En el móvil la hoja se cierra arrastrando la cabecera hacia abajo, como en iOS.
  const onDown = (e) => {
    if (e.target.closest('button') || !sheet.current.closest('.phone')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, dy: 0 };
    sheet.current.style.transition = 'none';
  };
  const onMove = (e) => {
    if (!drag.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    sheet.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const onUp = (e) => {
    if (!drag.current) return;
    const close = e.type === 'pointerup' && drag.current.dy > 90;
    drag.current = null;
    if (close) return onClose();
    sheet.current.style.transition = '';
    sheet.current.style.transform = '';
  };

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={sheet} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={title}>
        <header className="modal-head" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <h2>{title}</h2>
          <Btn icon="close" className="round modal-close" title="Cerrar" onPress={onClose} />
        </header>
        <div ref={body} className={`modal-body ${edges}`}>{children}</div>
      </div>
    </div>
  );
}
