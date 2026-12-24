import apiClient from './apiClient';
import { STORAGE_KEYS } from '../config/api';

export function getStoredToken() {
    return localStorage.getItem(STORAGE_KEYS.TOKEN);
}

export function getStoredUser() {
    const raw = localStorage.getItem(STORAGE_KEYS.USER);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

export function saveSession(token, user) {
    if (token) {
        localStorage.setItem(STORAGE_KEYS.TOKEN, token);
    }
    if (user) {
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    }
}

export function clearSession() {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
}

export async function register(payload) {
    const response = await apiClient.post('/auth/register', payload);
    const token = response.data?.token?.access_token;
    const user = response.data?.user;
    saveSession(token, user);
    return response.data;
}

export async function login(payload) {
    const response = await apiClient.post('/auth/login', payload);
    const token = response.data?.token?.access_token;
    const user = response.data?.user;
    saveSession(token, user);
    return response.data;
}

export async function fetchMe() {
    const response = await apiClient.get('/auth/me');
    const user = response.data?.user;
    if (user) {
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    }
    return user;
}

export async function logout() {
    try {
        const response = await apiClient.post('/auth/logout');
        return response.data;
    } finally {
        clearSession();
    }
}
