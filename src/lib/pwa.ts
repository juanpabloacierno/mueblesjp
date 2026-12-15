import { useEffect, useState } from 'react';

/**
 * App instalable y sin conexión: registra el service worker (solo en el build publicado),
 * avisa cuando hay una versión nueva y maneja el botón "Instalar app".
 */

/** Evento de instalación de Chrome/Edge/Android (no está en los tipos del DOM). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<(available: boolean) => void>();
const emitInstall = () => installListeners.forEach((cb) => cb(deferredPrompt !== null));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    // Se guarda para mostrar nuestro propio botón en vez de la barra del navegador.
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    emitInstall();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    emitInstall();
  });
}

/** Avisa si se puede ofrecer "Instalar app" (y cada vez que cambia). Devuelve la función para dejar de escuchar. */
export function onInstallAvailable(cb: (available: boolean) => void): () => void {
  installListeners.add(cb);
  cb(deferredPrompt !== null);
  return () => {
    installListeners.delete(cb);
  };
}

/** Muestra el diálogo de instalación del navegador. Verdadero si la instalaron. */
export async function promptInstall(): Promise<boolean> {
  const e = deferredPrompt;
  if (!e) return false;
  deferredPrompt = null;
  emitInstall();
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

/** La app está abierta como aplicación instalada (no en una pestaña). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** Hook: hay un ofrecimiento de instalación disponible. */
export function useInstallAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => onInstallAvailable(setAvailable), []);
  return available;
}

let waitingWorker: ServiceWorker | null = null;
let updateRequested = false;
let registered = false;

/**
 * Registra el service worker. `onUpdate` se llama una vez cuando hay una versión nueva lista
 * (para mostrar "Hay una versión nueva: Recargar"). No hace nada en desarrollo ni en la versión
 * de un solo archivo.
 */
export function registerServiceWorker(onUpdate: () => void): void {
  if (registered || !import.meta.env.PROD || __SINGLE_FILE__ || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  registered = true;
  let notified = false;
  const notify = (worker: ServiceWorker | null) => {
    // Sin controlador es la primera instalación: no hay nada que actualizar.
    if (!worker || !navigator.serviceWorker.controller) return;
    waitingWorker = worker;
    if (!notified) {
      notified = true;
      onUpdate();
    }
  };

  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      if (reg.waiting) notify(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') notify(reg.waiting ?? worker);
        });
      });
      // Busca versiones nuevas al volver a la pestaña y cada hora.
      const check = () => reg.update().catch(() => undefined);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
      setInterval(check, 60 * 60 * 1000);
    })
    .catch(() => undefined);

  // El service worker también avisa por mensaje cuando una versión nueva queda esperando.
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'mueblesjp:update-ready') {
      navigator.serviceWorker.getRegistration().then((reg) => notify(reg?.waiting ?? null));
    }
  });

  // Cuando la versión nueva toma el control (porque el usuario la aceptó), se recarga.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!updateRequested) return;
    updateRequested = false;
    location.reload();
  });
}

/** Pasa a la versión nueva (la que avisó `onUpdate`) y recarga la página. */
export function applyUpdate(): void {
  updateRequested = true;
  if (waitingWorker) waitingWorker.postMessage('SKIP_WAITING');
  else location.reload();
}
