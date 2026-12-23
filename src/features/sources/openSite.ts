/** Opens an address the way every web link in the App opens (`features/browser/BrowserBridge.tsx` listens) */
export const openSite = (url: string) => void document.dispatchEvent(new CustomEvent('cluaiz:open-browser', { cancelable: true, detail: { url } }));
