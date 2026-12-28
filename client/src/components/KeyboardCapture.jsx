import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { keyboardIsUp } from '../viewport.js';
import { Btn, Icon } from './ui.jsx';

// Campo que muestra lo que se escribe en el PC y permite corregirlo. Se compara el texto antes y
// después de cada cambio, así funcionan también el autocorrector, el dictado y las correcciones a
// mitad de frase: se borra con Retroceso desde el final hasta el cambio y se vuelve a escribir el resto.
// Solo vale mientras el cursor del PC siga al final del texto; si algo puede moverlo, se llama a reset().
const SENTINEL = '\u200b'; // carácter invisible: siempre hay algo que borrar con el campo vacío
const MAX_CHARS = 300; // corregir el principio manda un Retroceso por carácter y el servidor admite 400 por segundo
const KEEP_CHARS = 200;
const OPENING_MS = 900; // lo que tarda el teclado de iOS en subir, con margen
const RISEN_MS = 600; // desde aquí, si ya se ve entero, perder el foco es que lo han cerrado con ✓
const CHUNK = 400; // el servidor recorta los textos de más de 500

const SPECIAL_KEYS = {
  Escape: 'escape',
  Tab: 'tab',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Delete: 'delete',
  Home: 'home',
  End: 'end',
  PageUp: 'pageup',
  PageDown: 'pagedown',
};

const KeyboardCapture = forwardRef(function KeyboardCapture({ send, active, onActiveChange }, ref) {
  const area = useRef(null);
  const prev = useRef('');
  const openedAt = useRef(-Infinity); // cuándo se pidió abrir; -Infinity si ya no hay que protegerlo
  const reopening = useRef(false);
  const [empty, setEmpty] = useState(true);

  // Deja el texto en el campo, con el carácter invisible delante, y ajusta el alto.
  const put = (text, caret = text.length) => {
    const el = area.current;
    el.value = SENTINEL + text;
    // Sin foco no se toca la selección: en iOS puede dárselo al campo.
    if (document.activeElement === el) el.setSelectionRange(caret + 1, caret + 1);
    prev.current = text;
    fit();
  };

  const fit = () => {
    const el = area.current;
    const from = el.offsetHeight;
    el.style.height = 'auto';
    const to = el.scrollHeight;
    // Se parte del alto anterior para que el cambio de línea se anime (de «auto» no hay transición).
    el.style.height = `${from}px`;
    if (from !== to) el.getBoundingClientRect();
    el.style.height = `${to}px`;
    setEmpty(!prev.current);
  };

  const reset = () => put('');

  const opening = () => performance.now() - openedAt.current < OPENING_MS;

  const close = () => {
    openedAt.current = -Infinity;
    area.current.blur();
  };

  // Si algo quita el foco mientras el teclado sube y nadie ha pedido cerrarlo, se recupera una vez.
  const onBlur = () => {
    if (reopening.current) return;
    const risen = performance.now() - openedAt.current > RISEN_MS && keyboardIsUp();
    const cut = opening() && !risen;
    openedAt.current = -Infinity;
    if (!cut) return onActiveChange(false);
    setTimeout(() => {
      const el = area.current;
      if (!el) return;
      if (document.activeElement !== el) el.focus();
      if (document.activeElement !== el) onActiveChange(false);
    });
  };

  useImperativeHandle(ref, () => ({
    // Debe llamarse dentro del gesto del usuario o iOS no saca el teclado.
    open() {
      const el = area.current;
      // Un segundo toque mientras sube no debe soltar el foco: cortaría la apertura.
      if (document.activeElement === el && opening()) return;
      openedAt.current = performance.now();
      // Si conserva el foco sin teclado, volver a enfocarlo no haría nada: hay que soltarlo antes.
      if (document.activeElement === el) {
        reopening.current = true;
        el.blur();
        reopening.current = false;
      }
      el.focus();
      reset();
    },
    close,
    reset() {
      if (prev.current) reset();
    },
  }));

  // Al salir de la app iOS quita el teclado pero deja el foco en el campo: se suelta para que, al volver,
  // el primer toque lo abra en vez de cerrarlo.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && close();
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, []);

  const onInput = () => {
    const el = area.current;
    const text = el.value.replaceAll(SENTINEL, '');
    // Por caracteres completos, para no partir los emojis.
    const before = [...prev.current];
    const now = [...text];
    let p = 0;
    while (p < before.length && p < now.length && before[p] === now[p]) p++;

    // Retroceso con el campo vacío: borra lo que hubiera antes en el PC.
    const removed = !before.length && !now.length ? 1 : before.length - p;
    for (let i = 0; i < removed; i++) send({ type: 'key', name: 'backspace' });

    // Los saltos de línea (al pegar) son Enter; el resto, texto.
    now.slice(p).join('').split(/(\n)/).forEach((part) => {
      if (part === '\n') send({ type: 'key', name: 'enter' });
      else {
        const chars = [...part];
        for (let i = 0; i < chars.length; i += CHUNK) send({ type: 'text', text: chars.slice(i, i + CHUNK).join('') });
      }
    });

    if (text.includes('\n')) reset();
    else if (now.length > MAX_CHARS) put(now.slice(-KEEP_CHARS).join(''));
    // Solo se reescribe el campo si falta el carácter invisible: hacerlo siempre cortaría el dictado.
    else if (!el.value.startsWith(SENTINEL)) put(text, el.value.slice(0, el.selectionStart).replaceAll(SENTINEL, '').length);
    else {
      prev.current = text;
      fit();
    }
  };

  const onKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    // Enter se envía aparte: con el cursor a mitad del texto no debe partirlo en dos.
    const name = e.key === 'Enter' ? 'enter' : SPECIAL_KEYS[e.key];
    if (name) {
      e.preventDefault();
      send({ type: 'key', name });
      reset();
    }
  };

  // Siempre montado, aunque no se vea: iOS solo saca el teclado si el campo ya existe al tocar.
  return (
    <div className={`kbd-banner ${active ? 'on' : ''}`}>
      <div className="kbd-head">
        <Icon name="keyboard" /> <span>Escribiendo en el PC</span>
        <Btn label="Cerrar" className="small" disabled={!active} onRelease={close} />
      </div>
      <div className="kbd-field">
        {empty && <span aria-hidden="true">Escribe en el PC</span>}
        <textarea
          ref={area}
          rows={1}
          tabIndex={-1}
          defaultValue={SENTINEL}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="send"
          aria-label="Texto que se escribe en el PC"
          onInput={onInput}
          onKeyDown={onKeyDown}
          onFocus={() => onActiveChange(true)}
          onBlur={onBlur}
        />
      </div>
    </div>
  );
});

export default KeyboardCapture;
