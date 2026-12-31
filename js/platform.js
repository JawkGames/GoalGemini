// Platform detection (Native Capacitor app vs Browser) & Fullscreen management
export const Platform = {
  isNativeApp() {
    try {
      if (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function') {
        return window.Capacitor.isNativePlatform();
      }
      if (window.Capacitor && window.Capacitor.platform && window.Capacitor.platform !== 'web') {
        return true;
      }
      if (window.cordova || /; wv\)/i.test(navigator.userAgent)) {
        return true;
      }
    } catch (_) {}
    return false;
  },

  shouldShowFullscreenButton() {
    return !this.isNativeApp();
  },

  isFullscreen() {
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  },

  async toggleFullscreen() {
    if (this.isNativeApp()) return;
    try {
      if (!this.isFullscreen()) {
        const el = document.documentElement;
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
        if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock('landscape').catch(() => {});
        }
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      }
    } catch (_) {}
  },

  initKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyO' && !e.repeat) {
        this.toggleFullscreen();
      }
    });
  }
};
