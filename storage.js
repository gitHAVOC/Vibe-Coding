// Embedded previews can disable persistent storage.
const memory = new Map();
export const storage = {
  getItem(key) {
    try {
      return window.localStorage.getItem(key) ?? memory.get(key);
    } catch {
      return memory.get(key);
    }
  },
  setItem(key, value) {
    memory.set(key, value);
    try {
      window.localStorage.setItem(key, value);
    } catch {}
  },
  removeItem(key) {
    memory.delete(key);
    try {
      window.localStorage.removeItem(key);
    } catch {}
  },
};
