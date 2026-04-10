import { create } from 'zustand';

// Event Bus
type EventCallback = (data?: any) => void;

class EventBus {
  private listeners: Record<string, EventCallback[]> = {};

  on(event: string, callback: EventCallback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);
  }

  off(event: string, callback: EventCallback) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }

  emit(event: string, data?: any) {
    if (!this.listeners[event]) return;
    this.listeners[event].forEach(cb => cb(data));
  }
}

export const eventBus = new EventBus();

// Data Store
interface AppState {
  isFiring: boolean;
  setFiring: (firing: boolean) => void;
  projectiles: any[];
  addProjectile: (p: any) => void;
  removeProjectile: (id: string) => void;
  explosions: any[];
  addExplosion: (e: any) => void;
  removeExplosion: (id: string) => void;
}

export const useStore = create<AppState>((set) => ({
  isFiring: false,
  setFiring: (firing) => set({ isFiring: firing }),
  projectiles: [],
  addProjectile: (p) => set((state) => ({ projectiles: [...state.projectiles, p] })),
  removeProjectile: (id) => set((state) => ({ projectiles: state.projectiles.filter(p => p.id !== id) })),
  explosions: [],
  addExplosion: (e) => set((state) => ({ explosions: [...state.explosions, e] })),
  removeExplosion: (id) => set((state) => ({ explosions: state.explosions.filter(e => e.id !== id) })),
}));
