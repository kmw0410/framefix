import { t, setLanguage } from '../i18n';
import { createQualityPicker } from './quality-picker';
import { readSettings, type Settings } from '../shared/settings';
import { MAX_BACKUP_BYTES, parseBackup, serializeBackup } from '../shared/backup';
const importButton = document.querySelector<HTMLButtonElement>('#import-settings')!;
const exportButton = document.querySelector<HTMLButtonElement>('#export-settings')!;
const disclaimerOpen = document.querySelector<HTMLButtonElement>('#disclaimer-open')!;
const disclaimerBack = document.querySelector<HTMLButtonElement>('#disclaimer-back')!;
const disclaimerPanel = document.querySelector<HTMLElement>('#disclaimer-panel')!;
const main = document.querySelector<HTMLElement>('main')!;
const footer = document.querySelector<HTMLElement>('footer')!;
const fileInput = document.querySelector<HTMLInputElement>('#settings-file')!;
let importing = false;
let site = 'youtube';
const volume = document.querySelector<HTMLInputElement>('#max-volume')!;
const sites = [...document.querySelectorAll<HTMLButtonElement>('[data-site]')];
const languages = [...document.querySelectorAll<HTMLButtonElement>('[data-language]')];
const picker = createQualityPicker(value => { settings.quality = value; save(); });
const enabled = document.querySelector<HTMLInputElement>('#enabled')!;
const enabledState = document.querySelector<HTMLElement>('#enabled-state')!;
const enhanced = document.querySelector<HTMLInputElement>('#enhanced')!;
const status = document.querySelector<HTMLElement>('#status')!;
const themes = [...document.querySelectorAll<HTMLButtonElement>('[data-theme]')];
let settings: Settings;
let saving = Promise.resolve();
function translate() {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(el => el.textContent = t(el.dataset.i18n!));
  themes.forEach(button => { button.title = t(`theme_${button.dataset.theme}`); button.setAttribute('aria-label', button.title); });
}
function render() {
  setLanguage(settings.language);
  translate();
  languages.forEach(button => {
    button.disabled = importing;
    button.setAttribute('aria-pressed', String(button.dataset.language === settings.language));
  });
  document.documentElement.dataset.theme = settings.theme;
  enabled.checked = site === 'youtube' ? settings.enabled : site === 'chzzk' ? settings.chzzkEnabled : settings.cimeEnabled;
  sites.forEach(button => { button.disabled = importing; button.setAttribute('aria-pressed', String(button.dataset.site === site)); });
  document.querySelector<HTMLElement>('.quality-section')!.hidden = site !== 'youtube';
  document.querySelector<HTMLElement>('.bitrate-section')!.hidden = site !== 'youtube';
  document.querySelector<HTMLElement>('#chzzk-settings')!.hidden = site !== 'chzzk';
  document.querySelector<HTMLElement>('#cime-settings')!.hidden = site !== 'cime';
  volume.checked = settings.chzzkMaxVolume;
  volume.disabled = importing;
  enabled.disabled = importing;
  enabledState.textContent = enabled.checked ? 'ON' : 'OFF';
  enabled.setAttribute('aria-label', t('extensionEnabled'));
  document.querySelector('#quality-hint')!.textContent = t(settings.enabled ? 'fixedHint' : 'disabledHint');
  picker.update(settings.quality, importing || !settings.enabled);
  importButton.disabled = importing;
  exportButton.disabled = importing;
  themes.forEach(button => button.disabled = importing);
  enhanced.checked = settings.preferEnhancedBitrate;
  enhanced.disabled = importing || !settings.enabled;
  themes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.theme === settings.theme)));
}
function save() {
  render();
  const snapshot = { ...settings };
  status.textContent = t('saving');
  saving = saving.then(() => chrome.storage.local.set({ settings: snapshot }))
    .then(() => { status.textContent = t('saved'); })
    .catch(() => { status.textContent = t('saveError'); });
}
async function importFile() {
  const file = fileInput.files?.[0];
  fileInput.value = '';
  if (!file) return;
  importing = true;
  render();
  try {
    // Complete pending edits before replacing settings, and keep controls locked until committed.
    await saving;
    status.textContent = t('importing');
    if (file.size > MAX_BACKUP_BYTES) throw new Error('importTooLarge');
    const next = parseBackup(await file.text());
    try { await chrome.storage.local.set({ settings: next }); }
    catch { throw new Error('saveError'); }
    settings = next;
    setLanguage(settings.language);
    status.textContent = t('importSuccess');
  } catch (error) {
    const key = error instanceof Error && ['importVersion', 'importTooLarge', 'saveError'].includes(error.message) ? error.message : 'importInvalid';
    status.textContent = t(key);
  } finally {
    importing = false;
    render();
  }
}
function exportFile() {
  const url = URL.createObjectURL(new Blob([serializeBackup(settings)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'framefix-settings.json';
  document.body.append(link);
  link.click();
  link.remove();
  // Leave time for the browser to start the download before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
async function init() {
  translate();
  enhanced.setAttribute('aria-describedby','enhanced-hint');
  settings = await readSettings();
  const selectedSite = (await chrome.storage.local.get('selectedSite')).selectedSite;
  site = typeof selectedSite === 'string' && ['youtube', 'chzzk', 'cime'].includes(selectedSite) ? selectedSite : 'youtube';
  sites.forEach(button => button.addEventListener('click', () => { site = button.dataset.site!; void chrome.storage.local.set({ selectedSite: site }); render(); }));
  disclaimerOpen.addEventListener('click', () => {
    main.hidden = true; footer.hidden = true; disclaimerPanel.hidden = false;
    disclaimerOpen.setAttribute('aria-expanded', 'true');
    disclaimerBack.focus();
  });
  const closeDisclaimer = () => {
    disclaimerPanel.hidden = true; main.hidden = false; footer.hidden = false;
    disclaimerOpen.setAttribute('aria-expanded', 'false');
    disclaimerOpen.focus();
  };
  disclaimerBack.addEventListener('click', closeDisclaimer);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !disclaimerPanel.hidden) { event.preventDefault(); closeDisclaimer(); }
  });
  volume.addEventListener('change', () => { settings.chzzkMaxVolume = volume.checked; save(); });
  themes.forEach(button => button.disabled = false);
  render();
  status.textContent = t('saved');
  languages.forEach(button => button.addEventListener('click', () => { settings.language = button.dataset.language as Settings['language']; save(); }));
  importButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => { void importFile(); });
  exportButton.addEventListener('click', exportFile);
  enabled.addEventListener('change', () => { if (site === 'youtube') settings.enabled = enabled.checked; else if (site === 'chzzk') settings.chzzkEnabled = enabled.checked; else settings.cimeEnabled = enabled.checked; save(); });
  enhanced.addEventListener('change', () => { settings.preferEnhancedBitrate = enhanced.checked; save(); });
  themes.forEach(button => button.addEventListener('click', () => { settings.theme = button.dataset.theme as Settings['theme']; save(); }));
}
void init().catch(() => status.textContent = t('loadError'));
