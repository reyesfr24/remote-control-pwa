// iOS da a veces a la app instalada una altura más corta que la pantalla: le resta la barra de estado,
// aunque la app ya se dibuja por debajo de ella, y queda una franja vacía abajo. Si la diferencia es
// justo esa, --app-h lleva la altura real y styles.css la usa. En los demás casos no se toca nada.
const root = document.documentElement;
let fixedWidth = 0;

function fitScreen() {
  if (!navigator.standalone) return;
  const { clientWidth: width, clientHeight: height } = root;
  const long = Math.max(screen.width, screen.height);
  const short = Math.min(screen.width, screen.height);
  const portrait = matchMedia('(orientation: portrait)').matches;
  const full = portrait ? long : short;
  const missing = full - height;
  const statusBar = parseFloat(getComputedStyle(root).getPropertyValue('--safe-t')) || 0;

  if (Math.abs(width - (portrait ? short : long)) <= 1 && missing >= -1 && missing <= statusBar + 1) {
    root.style.setProperty('--app-h', `${full}px`);
    fixedWidth = width;
  } else if (width !== fixedWidth) {
    // Con el mismo ancho solo puede ser el teclado: la altura no debe saltar.
    root.style.removeProperty('--app-h');
  }
}

fitScreen();
for (const event of ['load', 'pageshow', 'resize']) window.addEventListener(event, fitScreen);

// iOS no encoge la página al sacar el teclado: lo dibuja encima, con su barra de flechas y «hecho», y
// no dice cuánto ocupa hasta que ha terminado de subir. Para que la app se mueva a la vez que él se usa
// la última altura medida (o una estimación la primera vez) y, si al final no coincide, se corrige.
const KB_KEY = 'mandopc.keyboard';
const MIN_KEYBOARD = 150; // menos que eso son las barras de Safari o un teclado físico
const visual = window.visualViewport;
let typing = false;
let settle = 0;
let noKeyboard = 0;
let closing = 0;
let watch = 0;

const covered = () => (visual ? Math.round(document.body.clientHeight - visual.offsetTop - visual.height) : 0);

export const keyboardIsUp = () => covered() > MIN_KEYBOARD;

function savedHeight() {
  try {
    return Number(localStorage.getItem(KB_KEY)) || 0;
  } catch {
    return 0;
  }
}

// La zona de abajo se va y el touchpad se queda como está. Solo se acorta si el teclado llega a taparlo.
function makeRoom(height) {
  const deck = document.querySelector('.phone-deck');
  if (!deck) return;
  const padding = parseFloat(getComputedStyle(deck.closest('.app')).paddingBottom);
  root.style.setProperty('--deck-shift', `${Math.max(0, Math.round(height - padding - deck.offsetHeight))}px`);
  root.classList.add('kb-open');
}

function measure() {
  const height = covered();
  if (!typing || height <= MIN_KEYBOARD) return;
  clearTimeout(noKeyboard);
  makeRoom(height);
  try {
    localStorage.setItem(KB_KEY, height);
  } catch {}
}

// Red de seguridad: si el teclado estaba y desaparece sin que el campo pierda el foco, se avisa con onGone.
// Al reabrirlo deprisa hay un hueco mientras baja el anterior: por eso se espera y se confirma dos veces.
function watchKeyboard(onGone) {
  const start = performance.now();
  let seen = false;
  let missing = 0;
  watch = setInterval(() => {
    if (keyboardIsUp()) {
      seen = true;
      missing = 0;
    } else if (seen && performance.now() - start > 1200 && ++missing === 2) {
      clearInterval(watch);
      onGone();
    }
  }, 200);
}

export function setTyping(on, onGone) {
  // La barra superior vuelve justo donde estaba «Cerrar»: un segundo toque no debe abrir Energía.
  clearTimeout(closing);
  root.classList.toggle('kb-closing', typing && !on);
  closing = setTimeout(() => root.classList.remove('kb-closing'), 400);

  typing = on;
  clearTimeout(settle);
  clearTimeout(noKeyboard);
  clearInterval(watch);
  if (!on) return root.classList.remove('kb-open');
  watchKeyboard(onGone);
  makeRoom(savedHeight() || document.body.clientHeight * 0.42);
  // Con un teclado físico no sale el de iOS: se devuelve la zona de abajo.
  noKeyboard = setTimeout(() => {
    if (covered() > MIN_KEYBOARD) measure();
    else root.classList.remove('kb-open');
  }, 1500);
  settle = setTimeout(measure, 600);
}

// Solo cuenta el tamaño final, no los intermedios mientras sube.
visual?.addEventListener('resize', () => {
  clearTimeout(settle);
  settle = setTimeout(measure, 80);
});
