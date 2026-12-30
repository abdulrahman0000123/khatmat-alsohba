import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';

export const isNative = Capacitor.isNativePlatform();

export async function setup({ onResume, onBack, onReminder }) {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) onResume(); });
  addEventListener('online', onResume);
  if (!isNative) return;
  SystemBars.setStyle({ style: SystemBarsStyle.Dark }).catch(() => {}); // أيقونات فاتحة فوق الأخضر
  LocalNotifications.addListener('localNotificationActionPerformed', onReminder);
  App.addListener('backButton', () => { if (!onBack()) App.exitApp(); });
  await LocalNotifications.createChannel({ id: 'wird', name: 'تذكيرات الورد', importance: 4, visibility: 1 });
}

// المصحف خلفيته فاتحة في الوضع النهاري، فأيقونات الموبايل تبقى غامقة
const phoneDark = matchMedia('(prefers-color-scheme: dark)');
let theme = 'auto', reading = false, awake = null;
const bars = () => {
  const dark = theme === 'auto' ? phoneDark.matches : theme === 'dark';
  document.documentElement.toggleAttribute('data-dark', dark);
  if (!isNative) return;
  const light = reading && !dark;
  SystemBars.setStyle({ style: light ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(() => {});
};
phoneDark.addEventListener('change', bars);
export function setTheme(t) { theme = document.documentElement.dataset.theme = t; bars(); }
// الشاشة ماتطفيش وسط القراءة. أندرويد بيلغيها لما التطبيق يستخبى، فبنطلبها تاني لما يرجع
async function keepAwake() {
  if (reading && !document.hidden) awake = await navigator.wakeLock?.request('screen').catch(() => null);
  if (!reading) { awake?.release(); awake = null; }
}
document.addEventListener('visibilitychange', keepAwake);
export function readerMode(open) { reading = open; bars(); keepAwake(); }

export async function askPermission() {
  if (!isNative) return true;
  let p = await LocalNotifications.checkPermissions();
  if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
  return p.display === 'granted';
}
export const hasPermission = async () => !isNative || (await LocalNotifications.checkPermissions()).display === 'granted';

let last = '', queue = Promise.resolve();
export function schedule(list) {
  if (!isNative) return queue;
  const sig = JSON.stringify(list);
  if (sig === last) return queue;
  last = sig;
  return queue = queue.then(async () => {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(n => ({ id: n.id })) });
    if (!await hasPermission()) { last = ''; return; } // نعيد المحاولة لو الإذن اتفتح من إعدادات الموبايل
    if (list.length)
      await LocalNotifications.schedule({ notifications: list.map(n => ({ id: n.id, title: n.title, body: n.body, ...(n.more && { largeBody: n.more }), channelId: 'wird', schedule: { at: new Date(n.at), allowWhileIdle: true } })) });
  }).catch(e => { last = ''; console.error('schedule', e); });
}
export const resetSchedule = () => { last = ''; };

// CheerWorker.java بيقرا القيم دي عشان يجيب التشجيع والتطبيق مقفول
let told = '';
export async function shareWithWorker(values) {
  const sig = JSON.stringify(values);
  if (!isNative || sig === told) return;
  told = sig;
  for (const [key, value] of Object.entries(values)) await (value ? Preferences.set({ key, value }) : Preferences.remove({ key }));
}
