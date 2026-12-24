import axios from 'axios';
import { API_BASE_URL, STORAGE_KEYS } from '../config/api';

const apiClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    },
});

// Attach JWT Bearer token to every request when available
apiClient.interceptors.request.use((config) => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

/**
 * Normalize Axios errors into a consistent structure:
 * { status, message, errors }
 */
export function parseApiError(error) {
    if (error.response) {
        const { status, data } = error.response;
        const validationErrors = data?.errors && typeof data.errors === 'object' ? data.errors : {};
        let message = data?.message || `Permintaan gagal (HTTP ${status}).`;

        if (status === 401 && !data?.message) {
            message = 'Sesi tidak valid atau sudah berakhir. Silakan login kembali.';
        } else if (status === 403 && !data?.message) {
            message = 'Anda tidak memiliki hak akses untuk melakukan aksi ini.';
        } else if (status === 422 && !data?.message) {
            const firstFieldErrors = Object.values(validationErrors)[0];
            message = Array.isArray(firstFieldErrors) && firstFieldErrors[0]
                ? firstFieldErrors[0]
                : 'Data yang dikirim tidak valid (HTTP 422).';
        }

        return {
            status,
            message,
            errors: validationErrors,
        };
    }

    if (error.request) {
        return {
            status: 0,
            message: 'Tidak dapat terhubung ke server API. Periksa koneksi atau konfigurasi VITE_API_BASE_URL.',
            errors: {},
        };
    }

    return {
        status: 0,
        message: error.message || 'Terjadi kesalahan yang tidak diketahui.',
        errors: {},
    };
}

export default apiClient;
