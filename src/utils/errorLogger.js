import { push } from 'firebase/database';
import { beerpongRef } from '../config/firebase';

/**
 * Log an error to Firebase at /beerpong/errors/.
 * Silently fails if Firebase write fails (to avoid error loops).
 */
export function logErrorToFirebase(error, context = {}) {
  try {
    const entry = {
      message: error?.message || String(error),
      stack: error?.stack || null,
      context: context.source || null,
      component_stack: context.componentStack || null,
      url: window.location.href,
      user_agent: navigator.userAgent,
      timestamp: Date.now(),
    };
    push(beerpongRef('errors'), entry).catch(() => {});
  } catch (_) {
    // Never throw from the error logger
  }
}

/**
 * Install global handlers for uncaught errors and unhandled rejections.
 */
export function installGlobalErrorHandlers() {
  window.addEventListener('error', (event) => {
    logErrorToFirebase(event.error || event.message, { source: 'window.onerror' });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
    logErrorToFirebase(error, { source: 'unhandledrejection' });
  });
}
