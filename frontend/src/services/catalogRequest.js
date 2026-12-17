import axios from '../axios';
import { getToken } from '../utils/token';

const pending = new Map();
const cancelled = () => Object.assign(new Error('Request cancelled'), { name: 'AbortError', code: 'ERR_CANCELED' });

// Share in-flight reads and a single short-lived startup preload, scoped to
// the current account. Later visits fetch again and mutations can bypass older reads.
export function readRequest(url, { params = {}, signal, fresh = false, preload = false, anonymous = false } = {}) {
    if (signal?.aborted) return Promise.reject(cancelled());
    const key = JSON.stringify([url, anonymous ? null : getToken(), Object.entries(params).filter(([, value]) => value !== undefined).sort(([a], [b]) => a.localeCompare(b))]);
    let entry = fresh ? undefined : pending.get(key);
    const evict = () => {
        clearTimeout(entry.preloadTimer);
        entry.preloadTimer = undefined;
        if (pending.get(key) === entry) pending.delete(key);
    };
    if (!entry) {
        const controller = new AbortController();
        entry = { controller, subscribers: new Set() };
        pending.set(key, entry);
        entry.request = Promise.resolve().then(() => axios.get(url, { params, signal: controller.signal, ...(anonymous ? { skipAuth: true } : {}) }));
        entry.request.then(() => { if (!entry.preloadTimer) evict(); }, evict);
    }
    if (preload) {
        entry.preloadTimer ??= setTimeout(() => {
            evict();
            if (!entry.subscribers.size) entry.controller.abort();
        }, 5000);
        return entry.request;
    }
    if (entry.preloadTimer) {
        clearTimeout(entry.preloadTimer);
        entry.preloadTimer = undefined;
        entry.request.then(evict, evict);
    }
    return new Promise((resolve, reject) => {
        const subscriber = {};
        entry.subscribers.add(subscriber);
        let settled = false;
        const finish = (callback, value) => {
            if (settled) return;
            settled = true;
            signal?.removeEventListener('abort', onAbort);
            entry.subscribers.delete(subscriber);
            callback(value);
        };
        const onAbort = () => {
            finish(reject, cancelled());
            // StrictMode remounts synchronously: let the new subscriber keep the request alive.
            Promise.resolve().then(() => {
                if (!entry.subscribers.size) {
                    if (pending.get(key) === entry) pending.delete(key);
                    entry.controller.abort();
                }
            });
        };
        signal?.addEventListener('abort', onAbort, { once: true });
        entry.request.then((value) => finish(resolve, value), (error) => finish(reject, error));
    });
}

export const readCatalog = readRequest;
// Shared, cacheable storefront data that is identical for every visitor.
export const readPublic = (url, options = {}) => readRequest(url, { ...options, anonymous: true });
