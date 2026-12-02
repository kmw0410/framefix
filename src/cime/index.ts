import { readSettings, normalize, type Settings } from '../shared/settings';
import { selectCimeQuality } from './quality';

let settings: Settings | undefined;
let previousVideo: HTMLVideoElement | null = null;
let route = '';
let lastAttempt = 0;
let attempts = 0;
let enforcedLabel = '';
let previousGuest: boolean | null = null;

function reset() { lastAttempt = 0; attempts = 0; enforcedLabel = ''; }
function isGuest() {
  return !!document.querySelector('a[href="/auth/login"], button[class*="editor_login_txt"]');
}

function tick() {
  if (!settings?.cimeEnabled || document.hidden) return;
  const guest = isGuest();
  if (previousGuest !== guest) { previousGuest = guest; reset(); }
  const videos = [...document.querySelectorAll<HTMLVideoElement>('.video-js video.vjs-tech')]
    .filter(video => !video.ended && video.getClientRects().length > 0);
  if (videos.length !== 1) return;
  const video = videos[0];
  if (video !== previousVideo || location.pathname !== route) {
    previousVideo = video; route = location.pathname; reset();
  }
  if (Date.now() - lastAttempt < 3000 || attempts >= 5) return;
  const player = video.closest('.video-js');
  const settingsButton = player?.querySelector<HTMLElement>('.vjs-settings-open');
  if (!settingsButton) return;
  const resolution = document.querySelector<HTMLElement>('[data-rune="ContextMenuButtonView"][class*="resolution_menu"]');
  const detail = document.querySelector<HTMLElement>('[data-rune="PlayerSettingDetailView"]');
  const items = [...(detail?.querySelectorAll<HTMLElement>('[data-rune="ContextMenuButtonView"][layout="Check-PrimaryLabel"][primaryvalue]') ?? [])];
  if (items.length) {
    const label = selectCimeQuality(items.map(item => item.getAttribute('primaryvalue') ?? ''), guest);
    const target = items.find(item => item.getAttribute('primaryvalue') === label);
    if (!target) return;
    if (target.hasAttribute('checked')) { enforcedLabel = label!; attempts = 0; return; }
    lastAttempt = Date.now(); attempts++;
    target.click();
    enforcedLabel = label!;
    return;
  }
  if (resolution) {
    if (enforcedLabel && resolution.getAttribute('primaryvalue') === enforcedLabel) { attempts = 0; return; }
    lastAttempt = Date.now(); attempts++;
    resolution.click();
    return;
  }
  if (enforcedLabel) return;
  lastAttempt = Date.now(); attempts++;
  settingsButton.click();
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.settings?.newValue) return;
  settings = normalize(changes.settings.newValue);
  reset(); tick();
});
document.addEventListener('loadedmetadata', () => { reset(); tick(); }, true);
document.addEventListener('resize', () => { reset(); tick(); }, true);
document.addEventListener('visibilitychange', tick);
void readSettings().then(value => { settings = value; tick(); });
setInterval(tick, 1500);
