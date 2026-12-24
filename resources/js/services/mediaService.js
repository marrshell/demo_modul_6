import apiClient from './apiClient';

export async function fetchMedia(searchTitle = '') {
    const params = {};
    if (searchTitle.trim()) {
        params.title = searchTitle.trim();
    }
    const response = await apiClient.get('/media', { params });
    return response.data?.data ?? [];
}

export async function createCreatorMedia({ title, type, genre, thumbnailFile }) {
    const formData = new FormData();
    formData.append('title', title);
    formData.append('type', type);
    formData.append('genre', genre);
    if (thumbnailFile) {
        formData.append('thumbnail', thumbnailFile);
    }

    const response = await apiClient.post('/creator/media', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
}

export async function updateCreatorMedia(id, { title, type, genre, thumbnailFile }) {
    const formData = new FormData();
    formData.append('_method', 'PATCH');
    formData.append('title', title);
    formData.append('type', type);
    formData.append('genre', genre);
    if (thumbnailFile) {
        formData.append('thumbnail', thumbnailFile);
    }

    const response = await apiClient.post(`/creator/media/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
}

export async function deleteCreatorMedia(id) {
    const response = await apiClient.delete(`/creator/media/${id}`);
    return response.data;
}

export async function fetchUserMedia(userId) {
    const response = await apiClient.get(`/users/${userId}/media`);
    return response.data?.data ?? [];
}

export async function attachUserMedia(userId, mediaId) {
    const response = await apiClient.post(`/users/${userId}/media/${mediaId}`);
    return response.data;
}

export async function detachUserMedia(userId, mediaId) {
    const response = await apiClient.delete(`/users/${userId}/media/${mediaId}`);
    return response.data;
}
