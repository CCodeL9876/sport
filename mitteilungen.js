// Mitteilungen auf diesem Gerät (Web Push), geschaltet auf der Seite «Ich». Ein Abo gilt für Fussball und Basketball: Das Gerät meldet
// sich mit dem Profil bei der Funktion «fussball» an (Tabelle el_fb_push), der Service Worker (sw.js) zeigt die Meldungen.
// Welche Arten kommen, steht pro Gerät auf dem Server (push-prefs). iPhone: nur in der App vom Home-Bildschirm.
import { VAPID_PUBLIC } from './config.js';
import * as konto from './profil.js';

const ROOT = new URL('./', import.meta.url).href;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const abo = async () => (await navigator.serviceWorker.getRegistration(ROOT))?.pushManager.getSubscription();
// Warum es hier nicht geht; leer = geht
export function blocked() {
  if (!supported()) return /iphone|ipad/i.test(navigator.userAgent) && !standalone() ? 'Mitteilungen gehen nur in der App vom Home-Bildschirm.' : 'Dieser Browser kann keine Mitteilungen empfangen.';
  return Notification.permission === 'denied' ? 'Blockiert. Erlaube Mitteilungen in den Einstellungen deines Geräts.' : '';
}
export async function isOn() {
  try { return !blocked() && Notification.permission === 'granted' && Boolean(await abo()); } catch { return false; }
}
// Ein- oder ausschalten → { on, text } (text = Meldung für die Person)
export async function turn(on) {
  if (blocked()) return { on: false, text: blocked() };
  try {
    const reg = await navigator.serviceWorker.register(`${ROOT}sw.js`, { scope: ROOT });
    await navigator.serviceWorker.ready;
    const cur = await reg.pushManager.getSubscription();
    if (!on) {
      if (cur) { await konto.pushCall({ kind: 'push-unsub', endpoint: cur.endpoint }); await cur.unsubscribe(); }
      return { on: false, text: 'Mitteilungen ausgeschaltet.' };
    }
    if ((await Notification.requestPermission()) !== 'granted') return { on: false, text: 'Mitteilungen sind nicht erlaubt.' };
    const key = Uint8Array.from(atob(VAPID_PUBLIC.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const sub = cur || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const r = await konto.pushCall({ kind: 'push-sub', endpoint: sub.endpoint });
    if (!r.ok) return { on: false, text: r.error === 'profil' ? 'Profil nicht gefunden. Bitte neu anmelden.' : 'Anmelden für Mitteilungen hat nicht geklappt.' };
    return { on: true, text: 'Mitteilungen eingeschaltet.' };
  } catch (err) { return { on: await isOn(), text: `Das hat nicht geklappt (${String(err?.message || err).slice(0, 80)}).` }; }
}
// Arten lesen (ohne Angabe) oder setzen: { goal, lineup, phase, quarter, final }; null = Server kennt sie noch nicht oder ist nicht erreichbar
export async function kinds(prefs) {
  try {
    const sub = await abo(); if (!sub) return null;
    const r = await konto.pushCall({ kind: 'push-prefs', endpoint: sub.endpoint, ...(prefs ? { prefs } : {}) });
    return r.ok && r.prefs ? r.prefs : null;
  } catch { return null; }
}
export async function test() {
  const r = await konto.pushCall({ kind: 'push-test' });
  return r.ok ? `Testmeldung an ${r.devices} ${r.devices === 1 ? 'Gerät' : 'Geräte'} gesendet.` : r.error === 'keine Geräte' ? 'Kein Gerät angemeldet. Mitteilungen aus- und wieder einschalten.' : 'Testmeldung hat nicht geklappt.';
}
