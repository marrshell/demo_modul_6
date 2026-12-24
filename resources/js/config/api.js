/**
 * Centralized API configuration.
 * Reads VITE_API_BASE_URL from Vite environment variables,
 * falling back to the current origin's /api path when not set.
 */
const rawBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();

export const API_BASE_URL = (
    rawBaseUrl && rawBaseUrl.length > 0
        ? rawBaseUrl
        : `${window.location.origin}/api`
).replace(/\/+$/, '');

export const STORAGE_KEYS = {
    TOKEN: 'flipplay_jwt_token',
    USER: 'flipplay_user',
};
