import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { newer } from './version.js';

const URL = import.meta.env.VITE_UPDATE_URL || 'https://api.github.com/repos/abdulrahman0000123/khatmat-alsohba/releases/latest';
const Updater = registerPlugin('Updater');

let last = 0;
// أحدث نسخة منشورة لو أحدث من اللي على الموبايل. من غير نت أو مع أي عطل بيرجّع null ونجرّب في الفتحة الجاية
export async function check() {
  if (!Capacitor.isNativePlatform() || Date.now() - last < 36e5) return null;
  try {
    const r = await fetch(URL, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) return null;
    const { tag_name: tag, assets } = await r.json(), apk = assets.find(a => a.name === 'khatmat-alsohba.apk');
    last = Date.now();
    return apk && newer(tag, (await App.getInfo()).version) ? { version: tag.replace(/^v/, ''), url: apk.browser_download_url, mb: Math.ceil(apk.size / 1048576) } : null;
  } catch { return null; }
}
export const ERRORS = {
  DENIED: 'اسمح لختمة الصحبة بتثبيت التطبيقات، وبعدين دوس حدّث تاني',
  STORAGE: 'مفيش مساحة كفاية على الموبايل',
  DOWNLOAD: 'التحميل وقف. اتأكد من النت وجرّب تاني',
  INSTALL: 'النسخة الجديدة ماتثبّتتش، جرّب تاني',
};
export async function install(url, onProgress) {
  const l = await Updater.addListener('progress', p => onProgress(p.percent));
  try { await Updater.install({ url }); } finally { l.remove(); }
}
export const cancel = () => Updater.cancel();
