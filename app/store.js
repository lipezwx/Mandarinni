// Small choices kept on this device, on the web and in the desktop app (character, music player, durations).
// Never throws: in a private window or with a full disk, a choice just isn't remembered.
export const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem('mandarinni:' + key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('mandarinni:' + key, JSON.stringify(value)); } catch {} }
};
