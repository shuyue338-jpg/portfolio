import './stage-touch.css';
import { advanceDampedSpring } from './damped-spring.js';

const fields = ['x', 'y', 'z', 'tiltX', 'tiltY', 'light'];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function photoBox(image) {
  const style = getComputedStyle(image);
  let x = parseFloat(style.paddingLeft) || 0;
  let y = parseFloat(style.paddingTop) || 0;
  let width = image.clientWidth - x - (parseFloat(style.paddingRight) || 0);
  let height = image.clientHeight - y - (parseFloat(style.paddingBottom) || 0);
  const naturalWidth = image.naturalWidth || Number(image.getAttribute('width'));
  const naturalHeight = image.naturalHeight || Number(image.getAttribute('height'));
  if (style.objectFit === 'contain' && naturalWidth && naturalHeight) {
    const scale = Math.min(width / naturalWidth, height / naturalHeight);
    x += (width - naturalWidth * scale) / 2;
    y += (height - naturalHeight * scale) / 2;
    width = naturalWidth * scale;
    height = naturalHeight * scale;
  }
  return { x, y, width, height };
}

function glowFor(element, image) {
  const glow = document.createElement('span');
  glow.className = image ? 'stage-touch-glow stage-touch-paper' : 'stage-touch-glow stage-touch-rim';
  glow.setAttribute('aria-hidden', 'true');
  element.append(glow);
  return {
    element, image, glow, u: .5, v: .5, pushX: 0, pushY: 0,
    motion: Object.fromEntries(fields.map(field => [field, { position: 0, velocity: 0 }])),
  };
}

function glassPoint(element, event) {
  const box = element.getBoundingClientRect();
  const x = clamp(event.clientX - box.left, 0, box.width);
  const y = clamp(event.clientY - box.top, 0, box.height);
  const edge = Math.min(x, box.width - x, y, box.height - y);
  return [edge === x ? 0 : edge === box.width - x ? 1 : x / box.width,
    edge === y ? 0 : edge === box.height - y ? 1 : y / box.height];
}

function surfacePose(surface, touched) {
  if (!touched) return {};
  const speed = Math.min(1, Math.hypot(surface.pushX, surface.pushY) / 18);
  if (!surface.image) return { light: .58 + speed * .35 };
  const x = surface.u - .5;
  const y = surface.v - .5;
  return {
    x: clamp(surface.pushX * .67 + x * 3, -13, 13),
    y: clamp(surface.pushY * .62 + y * 3, -12, 12),
    z: -9 - speed * 12,
    tiltX: clamp(-y * 6 - surface.pushY * .19, -6, 6),
    tiltY: clamp(x * 6 + surface.pushX * .19, -6, 6),
    light: .42 + speed * .5,
  };
}

function paint(surface) {
  const value = field => surface.motion[field].position;
  if (surface.image) {
    const angle = Math.hypot(value('tiltX'), value('tiltY'));
    if (angle > .001) surface.element.style.setProperty('--touch-rotation', `${value('tiltX') / angle} ${value('tiltY') / angle} 0 ${angle}deg`);
    else surface.element.style.removeProperty('--touch-rotation');
    surface.element.style.setProperty('--touch-translate', `${value('x')}px ${value('y')}px ${value('z')}px`);
  }
  paintGlow(surface, value('light'));
}

function paintGlow(surface, light) {
  surface.glow.style.setProperty('--touch-spot', `${surface.u * 100}% ${surface.v * 100}%`);
  surface.glow.style.opacity = light;
}

function clearSurface(surface) {
  surface.element.style.removeProperty('--touch-rotation');
  surface.element.style.removeProperty('--touch-translate');
  surface.glow.style.removeProperty('opacity');
  for (const field of fields) {
    surface.motion[field].position = 0;
    surface.motion[field].velocity = 0;
  }
  surface.pushX = surface.pushY = 0;
}

export function mountStageTouch(art) {
  const enabled = matchMedia('(width > 760px) and (any-hover: hover) and (any-pointer: fine)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const images = new Map([...art.querySelectorAll('.floating-media > img')].map(image => [image, glowFor(image.parentElement, image)]));
  const glass = glowFor(art.querySelector('.glass-info'));
  const moving = new Set();
  let contact, previous, lastFrame;
  let frame = 0;

  function sizeGlows() {
    if (!enabled.matches) return;
    for (const [image, surface] of images) {
      const box = photoBox(image);
      surface.box = box;
      Object.assign(surface.glow.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
    }
  }

  function tick(now) {
    frame = 0;
    const seconds = lastFrame ? Math.min((now - lastFrame) / 1000, .04) : 1 / 60;
    lastFrame = now;
    let pending = false;
    for (const surface of moving) {
      const decay = Math.exp(-18 * seconds);
      surface.pushX *= decay;
      surface.pushY *= decay;
      const touched = surface === contact;
      const pose = surfacePose(surface, touched);
      let changing = touched && Math.hypot(surface.pushX, surface.pushY) > .08;
      for (const field of fields) {
        const target = pose[field] ?? 0;
        const motion = advanceDampedSpring(surface.motion[field], target, seconds, touched ? 24 : 15);
        const threshold = field === 'light' ? .004 : .035;
        if (Math.abs(motion.position - target) > threshold || Math.abs(motion.velocity) > threshold * 3) changing = true;
        surface.motion[field] = motion;
      }
      if (!touched && !changing) {
        clearSurface(surface);
        moving.delete(surface);
      } else paint(surface);
      pending ||= changing;
    }
    if (pending) frame = requestAnimationFrame(tick);
    else lastFrame = undefined;
  }

  function wake() {
    if (!moving.size) return;
    if (reducedMotion.matches) {
      for (const surface of moving) {
        if (surface === contact) paintGlow(surface, surface.image ? .52 : .70);
        else {
          clearSurface(surface);
          moving.delete(surface);
        }
      }
    } else if (!frame) frame = requestAnimationFrame(tick);
  }

  function release() {
    contact = previous = undefined;
    wake();
  }

  function onMove(event) {
    if (!enabled.matches || event.pointerType === 'touch') return;
    if (event.buttons) { release(); return; }
    const elapsed = previous ? event.timeStamp - previous.time : 0;
    const speedScale = elapsed > 0 && elapsed < 100 ? 16 / Math.max(8, elapsed) : 0;
    const dx = previous ? clamp((event.clientX - previous.x) * speedScale, -20, 20) : 0;
    const dy = previous ? clamp((event.clientY - previous.y) * speedScale, -20, 20) : 0;
    previous = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    const surface = images.get(event.target);
    const box = surface?.box;
    contact = undefined;
    if (box && box.width > 0 && box.height > 0) {
      const u = (event.offsetX - box.x) / box.width;
      const v = (event.offsetY - box.y) / box.height;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) {
        [surface.u, surface.v] = [u, v];
        contact = surface;
      }
    } else if (glass.element.contains(event.target)) {
      [glass.u, glass.v] = glassPoint(glass.element, event);
      contact = glass;
    }
    if (contact) {
      contact.pushX = dx;
      contact.pushY = dy;
      moving.add(contact);
    }
    wake();
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = contact = previous = undefined;
    for (const surface of moving) clearSurface(surface);
    moving.clear();
    sizeGlows();
  }

  const sizeObserver = new ResizeObserver(sizeGlows);
  for (const image of images.keys()) sizeObserver.observe(image);
  sizeGlows();
  enabled.addEventListener('change', reset);
  reducedMotion.addEventListener('change', reset);
  art.addEventListener('load', sizeGlows, true);
  art.addEventListener('pointermove', onMove, { passive: true });
  art.addEventListener('pointerleave', release);
  art.addEventListener('pointerdown', release);
  window.addEventListener('blur', release);
  return () => {
    cancelAnimationFrame(frame);
    sizeObserver.disconnect();
    enabled.removeEventListener('change', reset);
    reducedMotion.removeEventListener('change', reset);
    art.removeEventListener('load', sizeGlows, true);
    art.removeEventListener('pointermove', onMove);
    art.removeEventListener('pointerleave', release);
    art.removeEventListener('pointerdown', release);
    window.removeEventListener('blur', release);
    for (const surface of [...images.values(), glass]) {
      clearSurface(surface);
      surface.glow.remove();
    }
  };
}
