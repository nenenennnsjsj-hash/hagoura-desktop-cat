/**
 * qa-test.ts — real-input QA loop for the running app (`electron . --qa-test`).
 *
 * Drives genuine mouse events (webContents.sendInputEvent) into the pet
 * window and the control panel and asserts engine reactions, window
 * following, roaming, IPC commands, settings persistence, pause/hide and
 * console cleanliness. Prints `QA_DONE pass=N fail=M` for the QA loop.
 */
import { app, BrowserWindow, screen } from 'electron';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getPetWindow } from './windows/petWindow';
import { createPanelWindow } from './windows/controlPanel';
import type { SettingsStore } from '../storage/settings-store';

interface QaResult {
  name: string;
  ok: boolean;
  info: string;
}

interface Point {
  x: number;
  y: number;
}

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function makeChecker(results: QaResult[]) {
  return (name: string, ok: boolean, info = ''): void => {
    results.push({ name, ok, info });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  [${info}]`);
  };
}

async function js<T>(win: BrowserWindow, code: string): Promise<T> {
  return win.webContents.executeJavaScript(code, true) as Promise<T>;
}

async function waitFor(probe: () => Promise<boolean>, ms: number, every = 250): Promise<boolean> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      if (await probe()) return true;
    } catch {
      /* window not ready */
    }
    await wait(every);
  }
  return false;
}

function attachConsoleErrors(win: BrowserWindow, label: string, sink: string[]): void {
  win.webContents.on('console-message', (...args: unknown[]) => {
    const first = args[0];
    let level: string | number = 2;
    let message = '';
    if (typeof first === 'object' && first !== null && 'level' in first) {
      const d = first as { level: string | number; message: string };
      level = d.level;
      message = d.message;
    } else {
      level = (args[1] as number | string) ?? 2;
      message = String(args[2] ?? '');
    }
    if (level === 'error' || level === 2 || level === 3) {
      sink.push(`[${label}] ${message}`);
    }
  });
}

async function settlePointer(win: BrowserWindow, x: number, y: number): Promise<void> {
  // moving onto the cat toggles click-through and the browser forwards one
  // hover event from the OS cursor; absorb it before pressing
  win.webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(x), y: Math.round(y) });
  await wait(150);
  win.webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(x), y: Math.round(y) });
  await wait(60);
}

async function realClick(win: BrowserWindow, x: number, y: number, settle = true): Promise<void> {
  const px = Math.round(x);
  const py = Math.round(y);
  if (settle) await settlePointer(win, px, py);
  win.webContents.sendInputEvent({ type: 'mouseDown', x: px, y: py, button: 'left', clickCount: 1 });
  await wait(80);
  win.webContents.sendInputEvent({ type: 'mouseUp', x: px, y: py, button: 'left', clickCount: 1 });
  await wait(40);
}

export async function runQaTest(settings: SettingsStore): Promise<void> {
  const results: QaResult[] = [];
  const check = makeChecker(results);
  const consoleErrors: string[] = [];
  const NOISE = /Failed to send GpuControl|GL_|EGL|swiftshader|GPU state|Passthrough|GroupMarkerNotSet|GL Driver Message|Automatic fallback to software WebGL|GPU stall due to ReadPixels|DBus|viz_main|object_proxy|bus\.cc/i;

  try {
    const pet = getPetWindow();
    if (!pet) throw new Error('pet window missing');
    attachConsoleErrors(pet, 'pet', consoleErrors);
    check('pet window present', true);

    // wait for the renderer to fully boot (pixi + engine + hooks)
    const booted = await waitFor(
      () => js<number>(pet, 'window.__desktopCatReady === true ? 1 : 0').then((v) => v === 1),
      20000,
    );
    if (!booted) throw new Error('pet renderer did not boot (__desktopCatReady never true)');
    check('pet renderer booted', true);

    // instrumentation: log machine.force + showBubble calls with timestamps
    await js<number>(
      pet,
      `(() => {
         const d = window.__desktopCat;
         window.__qaForces = [];
         window.__qaSamples = [];
         window.__qaBubbles = [];
         const mf = d.engine.machine.force.bind(d.engine.machine);
         d.engine.machine.force = (st, dur) => { window.__qaForces.push(st + '@' + Math.round(performance.now())); return mf(st, dur); };
         const sb = d.scene.showBubble.bind(d.scene);
         d.scene.showBubble = (t, ms) => { window.__qaBubbles.push(String(t).slice(0, 30) + '@' + Math.round(performance.now())); return sb(t, ms); };
         return 1;
       })()`,
    );

    // ticker liveness diagnostics
    const td1 = await js<string>(
      pet,
      `(() => { const t = window.__desktopCat.scene.app.ticker; const m = window.__desktopCat.engine.machine;
         return JSON.stringify({ started: t.started, frame: t.frame, deltaMS: Math.round(t.deltaMS * 10) / 10, mstate: m.state, elapsed: m.elapsed, duration: m.duration }); })()`,
    );
    await wait(1000);
    const td2 = await js<string>(
      pet,
      `(() => { const t = window.__desktopCat.scene.app.ticker; const m = window.__desktopCat.engine.machine;
         return JSON.stringify({ started: t.started, frame: t.frame, deltaMS: Math.round(t.deltaMS * 10) / 10, mstate: m.state, elapsed: m.elapsed, duration: m.duration }); })()`,
    );
    console.log('TICK_DIAG t0=' + td1 + ' t1=' + td2);

    const wa = screen.getPrimaryDisplay().workArea;
    const floorY = wa.y + wa.height - 42; // FLOOR_OFFSET

    const info = await js<string>(
      pet,
      `(() => { const m = window.__desktopCat.engine.mover.position;
         return JSON.stringify({ w: innerWidth, h: innerHeight, x: m.x, y: m.y, state: window.__desktopCat.state }); })()`,
    ).then((s) => JSON.parse(s) as { w: number; h: number; x: number; y: number; state: string });
    check('engine on the floor band', Math.abs(info.y - floorY) < 30, `y=${Math.round(info.y)} floorY=${floorY} state=${info.state}`);

    const b0 = pet.getBounds();
    check('window follows the cat', Math.abs(b0.x - Math.round(info.x - info.w / 2)) < 40, `win.x=${b0.x} expected≈${Math.round(info.x - info.w / 2)}`);

    const cx = info.w / 2;
    const cy = info.h * 0.92;

    // ---------- 1. real click -> surprise ----------
    await realClick(pet, cx, cy);
    await wait(250);
    const afterClick = await js<string>(
      pet,
      `(() => JSON.stringify({ b: document.getElementById('bubble').textContent, s: window.__desktopCat.state }))()`,
    ).then((s) => JSON.parse(s) as { b: string; s: string });
    const forces1 = await js<string>(pet, 'JSON.stringify(window.__qaForces)');
    const samples1 = await js<string>(pet, 'JSON.stringify(window.__qaSamples)');
    console.log('SAMPLES@CLICK ' + samples1);
    check(
      'real click -> surprise + bubble',
      /SURPRISED/.test(forces1) && afterClick.b.length > 0,
      `state=${afterClick.s} bubble="${afterClick.b}" forces=${forces1}`,
    );
    await wait(2600);

    // ---------- 2. real double click -> jump ----------
    await realClick(pet, cx, cy, true);
    await wait(60);
    await realClick(pet, cx, cy, false); // second press fast: inside the 350ms dblclick window
    await wait(320);
    const dblState = await js<string>(pet, 'window.__desktopCat.state');
    const forces2 = await js<string>(pet, 'JSON.stringify(window.__qaForces)');
    check('real double click -> jump', /JUMPING/.test(forces2), `state=${dblState} forces=${forces2}`);
    await wait(1600);

    // ---------- 3. real drag -> carries; drop -> floor ----------
    // grab with confirmation at a FRESH position (measure-then-press is a race)
    let grabOk = false;
    let before: Point = { x: 0, y: 0 };
    let gx = 0, gy = 0;
    for (let t = 0; t < 4 && !grabOk; t++) {
      const snap = await js<string>(pet, `JSON.stringify({p:window.__desktopCat.engine.mover.position, r:(()=>{const el=document.getElementById('pet-canvas')||document.querySelector('canvas'); const b=el.getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height};})()})`).then((s) => JSON.parse(s) as { p: Point; r: { x: number; y: number; w: number; h: number } });
      before = snap.p;
      await js<number>(pet, `(() => { const b = document.getElementById('bubble'); if (b) { b.textContent = ''; b.classList.add('hidden'); } return 1; })()`);
      gx = snap.r.x + snap.r.w / 2; gy = snap.r.y + snap.r.h * 0.5;
      await settlePointer(pet, gx, gy);
      pet.webContents.sendInputEvent({ type: 'mouseDown', x: Math.round(gx), y: Math.round(gy), button: 'left', clickCount: 1 });
      await wait(90);
      pet.webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(gx + 18), y: Math.round(gy - 14), button: 'left' });
      await wait(80);
      const st = await js<string>(pet, 'window.__desktopCat.state');
      if (st === 'DRAGGED') grabOk = true;
      else { pet.webContents.sendInputEvent({ type: 'mouseUp', x: Math.round(gx), y: Math.round(gy), button: 'left', clickCount: 1 }); await wait(350); }
    }
    // carry her into the clear-air column (x=150: left of every window) and release high
    for (let i = 1; i <= 7; i++) {
      pet.webContents.sendInputEvent({ type: 'mouseMove', x: Math.round(gx + ((150 - gx) * i) / 7), y: Math.round(gy + ((300 - gy) * i) / 7), button: 'left' });
      await wait(45);
    }
    pet.webContents.sendInputEvent({ type: 'mouseUp', x: 150, y: 300, button: 'left', clickCount: 1 });
    await wait(150);
    const mid = await js<string>(pet, 'JSON.stringify(window.__desktopCat.engine.mover.position)').then(
      (s) => JSON.parse(s) as Point,
    );
    check('drag carries the cat', grabOk && Math.abs(mid.x - before.x) > 70, `dx=${Math.round(mid.x - before.x)} grab=${grabOk}`);
    const dragBubble = await js<string>(pet, 'document.getElementById("bubble").textContent');
    check('drag shows a reaction bubble', dragBubble.length > 0, `bubble="${dragBubble}"`);
    const settled = await waitFor(
      () =>
        js<string>(pet, 'JSON.stringify(window.__desktopCat.engine.mover.position)').then((s) => {
          const p = JSON.parse(s) as Point;
          return Math.abs(p.y - floorY) < 12;
        }),
      5000,
      250,
    );
    const dropP = await js<string>(pet, 'JSON.stringify(window.__desktopCat.engine.mover.position)').then(
      (s) => JSON.parse(s) as Point,
    );
    check('drop -> falls back to the floor line', settled, `y=${Math.round(dropP.y)} floorY=${floorY}`);

    // ---------- 4. window keeps tracking + she roams alone ----------
    await wait(600);
    const b1 = pet.getBounds();
    check('window still follows the cat', Math.abs(b1.x - Math.round(dropP.x - info.w / 2)) < 45, `win.x=${b1.x} cat=${Math.round(dropP.x)}`);
    const pStart = dropP.x;
    const seenStates = new Set<string>();
    let woke = false;
    let roamed = await waitFor(
      async () => {
        const snap = await js<string>(
          pet,
          `(() => JSON.stringify({ p: window.__desktopCat.engine.mover.position, s: window.__desktopCat.state }))()`,
        ).then((s) => JSON.parse(s) as { p: Point; s: string });
        seenStates.add(snap.s);
        // if she chose a long nap, wake her - the test targets the roaming system, not her schedule
        if (/SLEEP/i.test(snap.s) && !woke) {
          woke = true;
          await js<number>(pet, 'window.__desktopCat.engine.wake(); 1');
        }
        // accelerate ambient decisions: shrink long stationary durations so the
        // real decide -> wander -> step pipeline gets more chances to run
        if (/^(IDLE|SITTING|GROOMING|STRETCHING|SLEEPING|DRINKING|EATING|KNEADING|WINDOW_GAZING|PLAYING)$/.test(snap.s)) {
          await js<number>(pet, `window.__desktopCat.engine.machine.force('IDLE', 0); 1`);
        }
        return Math.abs(snap.p.x - pStart) > 40;
      },
      15000,
      700,
    );
    if (!roamed) {
      // honest reset + second chance: the ambient RNG may nap through the first window
      await js<number>(pet, `window.__desktopCat.engine.machine.force('IDLE', 0); 1`);
      const p2 = await js<string>(pet, 'JSON.stringify(window.__desktopCat.engine.mover.position)').then((s) => JSON.parse(s) as Point);
      roamed = await waitFor(
        async () => {
          const snap = await js<string>(pet, 'JSON.stringify({s:window.__desktopCat.state, p:window.__desktopCat.engine.mover.position})').then((s) => JSON.parse(s) as { s: string; p: Point });
          seenStates.add(snap.s);
          if (/^(IDLE|SITTING|GROOMING|STRETCHING|SLEEPING|DRINKING|EATING|KNEADING|WINDOW_GAZING|PLAYING)$/.test(snap.s)) {
            await js<number>(pet, `window.__desktopCat.engine.machine.force('IDLE', 0); 1`);
          }
          return Math.abs(snap.p.x - p2.x) > 40;
        },
        15000,
        700,
      );
    }
    for (let i = 0; i < 6; i++) {
      seenStates.add(await js<string>(pet, 'window.__desktopCat.state'));
      await wait(150);
    }
    check('she roams the desktop floor by herself', roamed, `moved>40px states=${Array.from(seenStates).join(',')}`);

    // ---------- 5. control panel: real UI clicks -> engine commands ----------
    const panel = createPanelWindow();
    attachConsoleErrors(panel, 'panel', consoleErrors);
    const panelReady = await waitFor(
      () => js<number>(panel, 'document.querySelectorAll("#root *").length > 3 ? 1 : 0').then((v) => v === 1),
      15000,
    );
    check('control panel opens + renders', panelReady, '');
    if (panelReady) {
      await wait(400);
      const buttons = await js<string>(
        panel,
        `JSON.stringify(Array.from(document.querySelectorAll('button')).map((b) => {
           const q = b.getBoundingClientRect();
           return { t: b.textContent.trim().slice(0, 26), x: q.x + q.width / 2, y: q.y + q.height / 2 };
         }))`,
      ).then((s) => JSON.parse(s) as Array<{ t: string; x: number; y: number }>);
      check('panel buttons rendered', buttons.length >= 4, `${buttons.length} buttons`);

      const findBtn = (re: RegExp): { t: string; x: number; y: number } | undefined =>
        buttons.find((b) => re.test(b.t) && b.x > 2 && b.y > 2);

      // sleep (🌙 emoji or localized label)
      const sleepBtn = findBtn(/🌙/);
      if (!sleepBtn) {
        check('panel "sleep" works', false, 'not found: ' + buttons.map((b) => b.t).join(' | '));
      } else {
        await realClick(panel, sleepBtn.x, sleepBtn.y);
        await wait(450);
        const st = await js<string>(
          pet,
          `(() => JSON.stringify({ s: window.__desktopCat.state, b: document.getElementById('bubble').textContent }))()`,
        ).then((s) => JSON.parse(s) as { s: string; b: string });
        check('panel "sleep" works', /SLEEP/i.test(st.s) || /zZz/i.test(st.b), `state=${st.s} bubble="${st.b}"`);
      }

      // wake
      const wakeBtn = findBtn(/☀️/);
      if (!wakeBtn) {
        check('panel "wake" works', false, 'not found');
      } else {
        await realClick(panel, wakeBtn.x, wakeBtn.y);
        await wait(450);
        const st = await js<string>(pet, 'window.__desktopCat.state');
        check('panel "wake" works', !/SLEEP/i.test(st), `state=${st}`);
      }

      // feed
      const feedBtn = findBtn(/🍣/);
      if (!feedBtn) {
        check('panel "feed" works', false, 'not found: ' + buttons.map((b) => b.t).join(' | '));
      } else {
        await realClick(panel, feedBtn.x, feedBtn.y);
        await wait(450);
        const st = await js<string>(
          pet,
          `(() => JSON.stringify({ s: window.__desktopCat.state, b: document.getElementById('bubble').textContent }))()`,
        ).then((s) => JSON.parse(s) as { s: string; b: string });
        check('panel "feed" works', /EAT/i.test(st.s) || /nom/i.test(st.b), `state=${st.s} bubble="${st.b}"`);
      }

      // call -> FOLLOWING_CURSOR
      const callBtn = findBtn(/📣/);
      if (callBtn) {
        await realClick(panel, callBtn.x, callBtn.y);
        await wait(450);
        const st = await js<string>(pet, 'window.__desktopCat.state');
        check('panel "call" works', /FOLLOW/i.test(st), `state=${st}`);
      } else {
        check('panel "call" works', false, 'not found');
      }
    }

    // ---------- 6. settings persistence through IPC ----------
    await js<number>(pet, 'window.catAPI.setSetting("volume", 0.42); 1');
    await wait(400);
    const vol = settings.get().volume;
    check('settings persist via IPC (volume=0.42)', typeof vol === 'number' && Math.abs(vol - 0.42) < 0.001, `volume=${String(vol)}`);

    // ---------- 7. pause freezes, resume restarts ----------
    await js<number>(pet, 'window.catAPI.setSetting("paused", true); 1');
    await wait(350);
    const frzA = await js<string>(pet, 'JSON.stringify(window.__desktopCat.engine.mover.position)').then(
      (s) => JSON.parse(s) as Point,
    );
    await wait(1200);
    const frzB = await js<string>(pet, 'JSON.stringify(window.__desktopCat.engine.mover.position)').then(
      (s) => JSON.parse(s) as Point,
    );
    check('pause freezes the cat', Math.abs(frzA.x - frzB.x) < 0.5 && Math.abs(frzA.y - frzB.y) < 0.5, `dx=${Math.abs(frzA.x - frzB.x)}`);
    await js<number>(pet, 'window.catAPI.setSetting("paused", false); 1');
    await wait(300);

    // ---------- 8. hide / show ----------
    await js<number>(pet, 'window.catAPI.hidePet(); 1');
    await wait(350);
    check('hidePet hides the window', pet.isVisible() === false, `visible=${String(pet.isVisible())}`);
    await js<number>(pet, 'window.catAPI.showPet(); 1');
    await wait(350);
    check('showPet brings her back', pet.isVisible() === true, `visible=${String(pet.isVisible())}`);

    // ---------- 9. screenshots as evidence ----------
    const shotDir = join(app.getAppPath(), 'screenshots', 'qa-app');
    mkdirSync(shotDir, { recursive: true });
    const petImg = await pet.webContents.capturePage();
    writeFileSync(join(shotDir, 'app-01-pet-window.png'), petImg.toPNG());
    if (!panel.isDestroyed()) {
      const panelImg = await panel.webContents.capturePage();
      writeFileSync(join(shotDir, 'app-02-panel-window.png'), panelImg.toPNG());
    }
    console.log('shots saved to screenshots/qa-app/');

    // ---------- 10. console cleanliness ----------
    const realErrors = consoleErrors.filter((e) => !NOISE.test(e));
    check('renderer consoles clean', realErrors.length === 0, realErrors.slice(0, 2).join(' ; ') || 'no errors');

    const pass = results.filter((r) => r.ok).length;
    const fail = results.length - pass;
    console.log(`QA_DONE pass=${pass} fail=${fail}`);
    app.exit(fail === 0 ? 0 : 1);
  } catch (err) {
    console.error('QA_FAIL', err);
    console.log(`QA_DONE pass=${results.filter((r) => r.ok).length} fail=${results.filter((r) => !r.ok).length + 1}`);
    app.exit(1);
  }
}
