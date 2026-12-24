import './bootstrap';
import { parseApiError } from './services/apiClient';
import {
    clearSession,
    fetchMe,
    getStoredToken,
    getStoredUser,
    login,
    logout,
    register,
} from './services/authService';
import {
    attachUserMedia,
    createCreatorMedia,
    deleteCreatorMedia,
    detachUserMedia,
    fetchMedia,
    fetchUserMedia,
    updateCreatorMedia,
} from './services/mediaService';

const state = {
    view: getViewFromHash(),
    sidebarOpen: false,
    user: getStoredUser(),
    token: getStoredToken(),
    media: [],
    collection: [],
    searchQuery: '',
    editingMedia: null,
    studioForm: { title: '', type: 'Movie', genre: '' },
    thumbnailPreviewUrl: null,
    selectedFile: null,

    loading: {
        init: false,
        media: false,
        collection: false,
        auth: false,
        logout: false,
        studioSubmit: false,
        studioDeleteId: null,
        collectionToggleId: null,
    },

    alert: null, // { type: 'success' | 'error' | 'info', message: string }
    formErrors: {}, // { field: [messages] }
};

function getViewFromHash() {
    const hash = window.location.hash.replace(/^#\/?/, '').trim();
    if (['login', 'register', 'studio', 'collection'].includes(hash)) {
        return hash;
    }
    return 'home';
}

function navigate(view) {
    view = guardRoute(view);
    state.view = view;
    state.sidebarOpen = false;
    state.formErrors = {};
    window.location.hash = view === 'home' ? '#/' : `#/${view}`;
    render();
}

function guardRoute(view) {
    if (view !== 'studio') return view;

    if (!state.user || !state.token) {
        setAlert('info', 'Silakan login dengan akun creator untuk membuka Creator Studio.');
        return 'login';
    }

    if (state.user.role !== 'creator') {
        setAlert('error', 'Creator Studio hanya dapat diakses oleh akun dengan role creator.');
        return 'login';
    }

    return view;
}

function syncRouteGuard() {
    const requestedView = state.view;
    state.view = guardRoute(requestedView);
    if (state.view !== requestedView) {
        window.history.replaceState(null, '', `#/${state.view}`);
    }
}

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

let alertTimeoutId = null;

function setAlert(type, message, autoHideMs = 0) {
    if (alertTimeoutId !== null) {
        clearTimeout(alertTimeoutId);
        alertTimeoutId = null;
    }
    state.alert = { type, message };
    if (autoHideMs > 0) {
        alertTimeoutId = setTimeout(() => {
            alertTimeoutId = null;
            state.alert = null;
            document.getElementById('app-alert')?.remove();
        }, autoHideMs);
    }
}

function clearAlert() {
    if (alertTimeoutId !== null) {
        clearTimeout(alertTimeoutId);
        alertTimeoutId = null;
    }
    state.alert = null;
}

function spinnerSvg(sizeClass = 'w-4 h-4') {
    return `<svg class="animate-spin ${sizeClass}" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
    </svg>`;
}

function eyeIconSvg(visible = false) {
    if (visible) {
        return `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
        </svg>`;
    }

    return `<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
        <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>`;
}

function renderFieldErrors(field) {
    const errs = state.formErrors?.[field];
    if (!errs || !errs.length) return '';
    return `<div class="mt-1.5 space-y-0.5">
        ${errs.map((msg) => `<p class="text-xs text-rose-400">${escapeHtml(msg)}</p>`).join('')}
    </div>`;
}

function isMediaInCollection(mediaId) {
    return state.collection.some((item) => item.id === mediaId);
}

async function loadMedia() {
    state.loading.media = true;
    render();
    try {
        state.media = await fetchMedia(state.searchQuery);
    } catch (error) {
        const parsed = parseApiError(error);
        setAlert('error', `Gagal memuat katalog: ${parsed.message}`);
    } finally {
        state.loading.media = false;
        render();
    }
}

async function loadCollection() {
    if (!state.user || !state.token) {
        state.collection = [];
        return;
    }
    state.loading.collection = true;
    render();
    try {
        state.collection = await fetchUserMedia(state.user.id);
    } catch (error) {
        const parsed = parseApiError(error);
        if (parsed.status === 401) {
            handleUnauthorized();
        }
        setAlert('error', `Gagal memuat koleksi: ${parsed.message}`);
    } finally {
        state.loading.collection = false;
        render();
    }
}

function handleUnauthorized() {
    clearSession();
    state.user = null;
    state.token = null;
    state.collection = [];
    state.view = 'login';
    if (window.location.hash !== '#/login') {
        window.location.hash = '#/login';
    }
}

async function initApp() {
    syncRouteGuard();
    state.loading.init = true;
    render();

    if (state.token) {
        try {
            state.user = await fetchMe();
            syncRouteGuard();
        } catch (error) {
            const parsed = parseApiError(error);
            if (parsed.status === 401) {
                handleUnauthorized();
                setAlert('info', 'Sesi Anda telah berakhir. Silakan login kembali.');
            }
        }
    }

    state.loading.init = false;
    await loadMedia();
    if (state.user) {
        await loadCollection();
    }
}

function syncSidebarDom() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const toggleBtn = document.getElementById('btn-toggle-sidebar');
    if (!sidebar || !backdrop || !toggleBtn) return;

    sidebar.classList.toggle('-translate-x-full', !state.sidebarOpen);
    sidebar.classList.toggle('translate-x-0', state.sidebarOpen);
    sidebar.setAttribute('aria-hidden', String(!state.sidebarOpen));

    backdrop.classList.toggle('opacity-0', !state.sidebarOpen);
    backdrop.classList.toggle('pointer-events-none', !state.sidebarOpen);
    backdrop.classList.toggle('opacity-100', state.sidebarOpen);

    toggleBtn.setAttribute('aria-expanded', String(state.sidebarOpen));
    toggleBtn.classList.toggle('border-cyan-500/60', state.sidebarOpen);
    toggleBtn.classList.toggle('text-cyan-300', state.sidebarOpen);
    toggleBtn.classList.toggle('bg-slate-800', state.sidebarOpen);
}

function renderSidebar() {
    const isCreator = state.user?.role === 'creator';

    return `
    <div id="sidebar-backdrop"
        class="fixed inset-0 top-16 z-20 bg-slate-950/70 backdrop-blur-[1px] transition-opacity duration-200 ${state.sidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}">
    </div>

    <aside id="app-sidebar" aria-label="Sidebar navigasi" aria-hidden="${String(!state.sidebarOpen)}"
        class="fixed top-16 left-0 bottom-0 z-30 w-72 bg-slate-950 border-r border-slate-800/80 shadow-2xl shadow-black/60 flex flex-col justify-between transition-transform duration-200 ease-out ${state.sidebarOpen ? 'translate-x-0' : '-translate-x-full'}">
        <div class="p-4 space-y-6 overflow-y-auto">
            ${state.user ? `
                <div class="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                    <div class="flex items-center justify-between gap-2">
                        <p class="text-sm font-semibold text-white truncate">${escapeHtml(state.user.name)}</p>
                        <span class="px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide rounded-md shrink-0 ${isCreator ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'}">
                            ${escapeHtml(state.user.role)}
                        </span>
                    </div>
                    <p class="text-xs text-slate-400 truncate">${escapeHtml(state.user.email)}</p>
                </div>
            ` : `
                <div class="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
                    <p class="text-xs font-semibold text-slate-300">Akun FlipPlay</p>
                    <p class="text-[11px] text-slate-400">Masuk untuk menyimpan koleksi atau mengelola konten Creator Studio.</p>
                </div>
            `}

            <div class="space-y-1">
                <p class="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">Menu</p>
                <button type="button" data-nav="home"
                    class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${state.view === 'home' ? 'bg-slate-800 text-white' : 'text-slate-300 hover:text-white hover:bg-slate-900'}">
                    <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                    </svg>
                    <span>Katalog</span>
                </button>

                ${state.user ? `
                    <button type="button" data-nav="collection"
                        class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${state.view === 'collection' ? 'bg-slate-800 text-white' : 'text-slate-300 hover:text-white hover:bg-slate-900'}">
                        <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
                        </svg>
                        <span>Koleksi Saya</span>
                    </button>
                ` : ''}

                ${isCreator ? `
                    <button type="button" data-nav="studio"
                        class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${state.view === 'studio' ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40' : 'text-indigo-300 hover:bg-indigo-950/60 border border-transparent'}">
                        <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
                        </svg>
                        <span>Creator Studio</span>
                    </button>
                ` : ''}
            </div>
        </div>

        <div class="p-4 border-t border-slate-800/80 space-y-2">
            ${state.user ? `
                <button type="button" data-logout ${state.loading.logout ? 'disabled' : ''}
                    class="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium bg-rose-600/15 text-rose-300 hover:bg-rose-600/25 border border-rose-500/30 transition cursor-pointer disabled:opacity-50">
                    ${state.loading.logout ? `${spinnerSvg('w-4 h-4')} Keluar...` : 'Logout'}
                </button>
            ` : `
                <button type="button" data-nav="login"
                    class="w-full px-3.5 py-2 rounded-xl text-sm font-medium text-center transition cursor-pointer ${state.view === 'login' ? 'bg-slate-800 text-white' : 'bg-slate-900 text-slate-200 hover:bg-slate-800 border border-slate-800'}">
                    Login
                </button>
                <button type="button" data-nav="register"
                    class="w-full px-3.5 py-2 rounded-xl text-sm font-semibold text-center bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition cursor-pointer">
                    Register
                </button>
            `}
        </div>
    </aside>`;
}

function renderNavbar() {
    const isCreator = state.user?.role === 'creator';

    return `
    <header class="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div class="flex items-center gap-3 sm:gap-4 min-w-0">
                <button type="button" id="btn-toggle-sidebar"
                    aria-label="Buka atau tutup sidebar"
                    aria-expanded="${String(state.sidebarOpen)}"
                    aria-controls="app-sidebar"
                    class="w-9 h-9 rounded-lg border flex items-center justify-center transition cursor-pointer shrink-0 ${state.sidebarOpen ? 'border-cyan-500/60 bg-slate-800 text-cyan-300' : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:text-white hover:border-slate-600 hover:bg-slate-800'}">
                    <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                    </svg>
                </button>

                <a href="#/" data-nav="home" class="flex items-center gap-2.5 group shrink-0">
                    <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                        <svg class="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 010 1.972l-11.54 6.347a1.125 1.125 0 01-1.667-.986V5.653z" />
                        </svg>
                    </div>
                    <div>
                        <span class="text-lg font-bold tracking-tight text-white group-hover:text-cyan-300 transition">FlipPlay</span>
                    </div>
                </a>

                <nav class="hidden md:flex items-center gap-1 shrink-0">
                    <button type="button" data-nav="home"
                        class="px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${state.view === 'home' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-900'}">
                        Katalog
                    </button>
                    ${state.user ? `
                        <button type="button" data-nav="collection"
                            class="px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${state.view === 'collection' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-900'}">
                            Koleksi Saya
                        </button>
                    ` : ''}
                    ${isCreator ? `
                        <button type="button" data-nav="studio"
                            class="px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer flex items-center gap-1.5 ${state.view === 'studio' ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40' : 'text-indigo-300 hover:bg-indigo-950/60 border border-transparent'}">
                            <span class="w-2 h-2 rounded-full bg-indigo-400"></span>
                            Creator Studio
                        </button>
                    ` : ''}
                </nav>
            </div>

            <div class="flex items-center gap-3 shrink-0">
                ${state.loading.init ? `
                    <div class="flex items-center gap-2 text-xs text-slate-400">
                        ${spinnerSvg('w-3.5 h-3.5')}
                        <span>Memeriksa sesi...</span>
                    </div>
                ` : !state.user ? `
                    <button type="button" data-nav="login"
                        class="px-3.5 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${state.view === 'login' ? 'bg-slate-800 text-white' : 'text-slate-300 hover:text-white hover:bg-slate-900'}">
                        Login
                    </button>
                    <button type="button" data-nav="register"
                        class="px-4 py-2 rounded-lg text-sm font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition cursor-pointer shadow-md shadow-cyan-500/20">
                        Register
                    </button>
                ` : ''}
            </div>
        </div>
    </header>`;
}

function renderAlert() {
    if (!state.alert) return '';
    const styles = {
        success: 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200',
        error: 'bg-rose-950/90 border-rose-500/50 text-rose-200',
        info: 'bg-slate-900/95 border-cyan-500/50 text-cyan-200',
    };
    const icons = {
        success: `<svg class="w-4 h-4 shrink-0 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>`,
        error: `<svg class="w-4 h-4 shrink-0 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
        </svg>`,
        info: `<svg class="w-4 h-4 shrink-0 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
        </svg>`,
    };
    const cls = styles[state.alert.type] || styles.info;
    const icon = icons[state.alert.type] || icons.info;

    return `
    <div id="app-alert" role="status" aria-live="polite"
        class="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-max max-w-[calc(100vw-2rem)] sm:max-w-lg pointer-events-none">
        <div class="pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border backdrop-blur-md shadow-2xl shadow-black/50 ${cls}">
            <div class="flex items-center gap-2.5 min-w-0">
                ${icon}
                <p class="text-sm font-medium leading-snug">${escapeHtml(state.alert.message)}</p>
            </div>
            <button type="button" id="btn-dismiss-alert"
                class="shrink-0 px-2 py-1 rounded-lg text-xs font-medium opacity-75 hover:opacity-100 hover:bg-white/10 transition cursor-pointer">
                Tutup
            </button>
        </div>
    </div>`;
}

function renderMediaCard(item, { showCollectionButton = true } = {}) {
    const inCollection = isMediaInCollection(item.id);
    const isToggling = state.loading.collectionToggleId === item.id;

    return `
    <article class="group rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 overflow-hidden flex flex-col transition shadow-sm hover:shadow-xl hover:shadow-black/30">
        <div class="relative aspect-video bg-slate-800/80 overflow-hidden">
            ${item.thumbnail_url ? `
                <img src="${escapeHtml(item.thumbnail_url)}" alt="${escapeHtml(item.title)}"
                    class="w-full h-full object-cover group-hover:scale-105 transition duration-300" loading="lazy" />
                <a href="${escapeHtml(item.thumbnail_url)}" target="_blank" rel="noopener noreferrer"
                    class="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-950 text-[11px] font-medium text-cyan-300 border border-slate-700/80 backdrop-blur-sm transition">
                    Buka File
                </a>
            ` : `
                <div class="w-full h-full flex flex-col items-center justify-center text-slate-500 gap-1.5">
                    <svg class="w-8 h-8 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                    </svg>
                    <span class="text-xs">Tanpa Thumbnail</span>
                </div>
            `}
            <span class="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-950/80 text-[11px] font-semibold text-white border border-slate-700/70 backdrop-blur-sm">
                ${escapeHtml(item.type)}
            </span>
        </div>

        <div class="p-4 flex-1 flex flex-col justify-between gap-3">
            <div>
                <h3 class="text-base font-semibold text-white line-clamp-1">${escapeHtml(item.title)}</h3>
                <p class="text-xs text-slate-400 mt-1">Genre: <span class="text-slate-300">${escapeHtml(item.genre)}</span></p>
            </div>

            ${showCollectionButton && state.user ? `
                <button type="button" data-toggle-collection="${item.id}" ${isToggling ? 'disabled' : ''}
                    class="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${inCollection
                        ? 'bg-slate-800 hover:bg-rose-950/70 text-slate-200 hover:text-rose-300 border border-slate-700 hover:border-rose-500/40'
                        : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30'}">
                    ${isToggling ? `${spinnerSvg('w-3.5 h-3.5')} Memproses...` : (inCollection ? 'Hapus dari Koleksi' : '+ Simpan ke Koleksi')}
                </button>
            ` : ''}
        </div>
    </article>`;
}

function renderHomeView() {
    return `
    <section class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
                <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">Katalog FlipPlay</h1>
                <p class="text-sm text-slate-400 mt-1">Jelajahi film, serial, dan konten pilihan dari kreator FlipPlay.</p>
            </div>

            <form id="form-search" class="flex items-center gap-2 w-full sm:w-auto">
                <input type="text" id="input-search" value="${escapeHtml(state.searchQuery)}"
                    placeholder="Cari judul konten..."
                    class="w-full sm:w-64 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500" />
                <button type="submit" ${state.loading.media ? 'disabled' : ''}
                    class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-medium text-white transition cursor-pointer disabled:opacity-50">
                    Cari
                </button>
            </form>
        </div>

        ${state.loading.media ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                ${[1, 2, 3].map(() => `
                    <div class="rounded-2xl bg-slate-900/60 border border-slate-800 overflow-hidden animate-pulse">
                        <div class="aspect-video bg-slate-800"></div>
                        <div class="p-4 space-y-2.5">
                            <div class="h-4 bg-slate-800 rounded w-2/3"></div>
                            <div class="h-3 bg-slate-800 rounded w-1/3"></div>
                        </div>
                    </div>
                `).join('')}
            </div>
        ` : state.media.length === 0 ? `
            <div class="rounded-2xl bg-slate-900/50 border border-slate-800 p-10 text-center">
                <p class="text-slate-300 font-medium">Belum ada konten media ditemukan.</p>
                <p class="text-xs text-slate-500 mt-1">Creator dapat menambahkan konten baru melalui Creator Studio.</p>
            </div>
        ` : `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                ${state.media.map((item) => renderMediaCard(item)).join('')}
            </div>
        `}
    </section>`;
}

function renderLoginView() {
    return `
    <section class="max-w-md mx-auto">
        <div class="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl">
            <h1 class="text-2xl font-bold text-white">Masuk ke FlipPlay</h1>
            <p class="text-sm text-slate-400 mt-1">Login dengan akun Anda untuk mendapatkan token JWT.</p>

            <form id="form-login" class="mt-6 space-y-4">
                <div>
                    <label for="login-email" class="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
                    <input type="email" id="login-email" name="email" required placeholder="nama@example.com"
                        class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500" />
                    ${renderFieldErrors('email')}
                </div>

                <div>
                    <label for="login-password" class="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                    <div class="relative">
                        <input type="password" id="login-password" name="password" required placeholder="••••••••"
                            class="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500" />
                        <button type="button" id="toggle-login-password" aria-label="Tampilkan password" aria-pressed="false"
                            class="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-500 hover:text-cyan-400 transition cursor-pointer">
                            ${eyeIconSvg(false)}
                        </button>
                    </div>
                    ${renderFieldErrors('password')}
                </div>

                <button type="submit" ${state.loading.auth ? 'disabled' : ''}
                    class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition cursor-pointer disabled:opacity-50">
                    ${state.loading.auth ? `${spinnerSvg('w-4 h-4')} Memproses Login...` : 'Login'}
                </button>
            </form>

            <div class="mt-5 pt-5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Belum punya akun?</span>
                <button type="button" data-nav="register" class="text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer">Daftar di sini</button>
            </div>
        </div>
    </section>`;
}

function renderRegisterView() {
    return `
    <section class="max-w-md mx-auto">
        <div class="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-2xl">
            <h1 class="text-2xl font-bold text-white">Daftar Akun Baru</h1>
            <p class="text-sm text-slate-400 mt-1">Pendaftaran publik otomatis mendapatkan role <span class="text-emerald-300 font-medium">user</span>.</p>

            <form id="form-register" class="mt-6 space-y-4">
                <div>
                    <label for="reg-name" class="block text-xs font-medium text-slate-300 mb-1.5">Nama Lengkap</label>
                    <input type="text" id="reg-name" name="name" required placeholder="Nama Anda"
                        class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500" />
                    ${renderFieldErrors('name')}
                </div>

                <div>
                    <label for="reg-email" class="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
                    <input type="email" id="reg-email" name="email" required placeholder="nama@example.com"
                        class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500" />
                    ${renderFieldErrors('email')}
                </div>

                <div>
                    <label for="reg-password" class="block text-xs font-medium text-slate-300 mb-1.5">Password (min. 8 karakter)</label>
                    <input type="password" id="reg-password" name="password" required placeholder="••••••••"
                        class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500" />
                    ${renderFieldErrors('password')}
                </div>

                <div>
                    <label for="reg-password-confirmation" class="block text-xs font-medium text-slate-300 mb-1.5">Konfirmasi Password</label>
                    <input type="password" id="reg-password-confirmation" name="password_confirmation" required placeholder="••••••••"
                        class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-cyan-500" />
                </div>

                <button type="submit" ${state.loading.auth ? 'disabled' : ''}
                    class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-sm transition cursor-pointer disabled:opacity-50">
                    ${state.loading.auth ? `${spinnerSvg('w-4 h-4')} Mendaftarkan...` : 'Daftar Sekarang'}
                </button>
            </form>

            <div class="mt-5 pt-5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                <span>Sudah punya akun?</span>
                <button type="button" data-nav="login" class="text-cyan-400 hover:text-cyan-300 font-medium cursor-pointer">Login di sini</button>
            </div>
        </div>
    </section>`;
}

function renderCollectionView() {
    if (!state.user) {
        return `
        <section class="max-w-lg mx-auto rounded-2xl bg-slate-900/80 border border-rose-500/30 p-8 text-center space-y-4">
            <h1 class="text-xl font-bold text-white">Autentikasi Diperlukan (401)</h1>
            <p class="text-sm text-slate-400">Anda harus login terlebih dahulu untuk melihat koleksi pribadi Anda.</p>
            <button type="button" data-nav="login" class="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 text-sm font-semibold cursor-pointer">Login Sekarang</button>
        </section>`;
    }

    return `
    <section class="space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
                <h1 class="text-2xl sm:text-3xl font-bold text-white tracking-tight">Koleksi Saya</h1>
                <p class="text-sm text-slate-400 mt-1">Daftar media yang Anda simpan ke akun ${escapeHtml(state.user.name)}.</p>
            </div>
            <button type="button" id="btn-refresh-collection" ${state.loading.collection ? 'disabled' : ''}
                class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer disabled:opacity-50">
                ${state.loading.collection ? `${spinnerSvg('w-3.5 h-3.5')} Memuat...` : 'Muat Ulang'}
            </button>
        </div>

        ${state.loading.collection ? `
            <div class="flex items-center gap-3 text-sm text-slate-400 py-8">
                ${spinnerSvg('w-5 h-5')}
                <span>Mengambil koleksi Anda...</span>
            </div>
        ` : state.collection.length === 0 ? `
            <div class="rounded-2xl bg-slate-900/50 border border-slate-800 p-10 text-center space-y-3">
                <p class="text-slate-300 font-medium">Koleksi Anda masih kosong.</p>
                <button type="button" data-nav="home" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer">Jelajahi Katalog</button>
            </div>
        ` : `
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                ${state.collection.map((item) => renderMediaCard(item)).join('')}
            </div>
        `}
    </section>`;
}

function renderStudioView() {
    if (!state.user) {
        return `
        <section class="max-w-lg mx-auto rounded-2xl bg-slate-900/80 border border-rose-500/30 p-8 text-center space-y-4">
            <span class="inline-block px-3 py-1 rounded-full bg-rose-500/15 text-rose-300 text-xs font-semibold">401 Unauthorized</span>
            <h1 class="text-xl font-bold text-white">Akses Creator Studio Ditolak</h1>
            <p class="text-sm text-slate-400">Anda belum login. Silakan login menggunakan akun dengan role <code class="text-indigo-300">creator</code>.</p>
            <button type="button" data-nav="login" class="px-5 py-2 rounded-xl bg-cyan-500 text-slate-950 text-sm font-semibold cursor-pointer">Ke Halaman Login</button>
        </section>`;
    }

    if (state.user.role !== 'creator') {
        return `
        <section class="max-w-lg mx-auto rounded-2xl bg-slate-900/80 border border-amber-500/30 p-8 text-center space-y-4">
            <span class="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-semibold">403 Forbidden</span>
            <h1 class="text-xl font-bold text-white">Hak Akses Tidak Mencukupi</h1>
            <p class="text-sm text-slate-400">Akun Anda memiliki role <code class="text-emerald-300">${escapeHtml(state.user.role)}</code>. Creator Studio hanya dapat diakses oleh role <code class="text-indigo-300">creator</code>.</p>
            <button type="button" data-nav="home" class="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer">Kembali ke Katalog</button>
        </section>`;
    }

    const editing = state.editingMedia;
    const previewUrl = state.thumbnailPreviewUrl || editing?.thumbnail_url || null;

    return `
    <section class="space-y-8">
        <div>
            <span class="inline-block px-2.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-xs font-semibold border border-indigo-500/30 mb-2">Role: Creator</span>
            <h1 class="text-2xl sm:text-3xl font-bold text-white">Creator Studio</h1>
            <p class="text-sm text-slate-400 mt-1">Kelola konten FlipPlay dan unggah thumbnail menggunakan FormData.</p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <!-- Form Create / Edit -->
            <div class="lg:col-span-5 rounded-2xl bg-slate-900/90 border border-slate-800 p-6">
                <div class="flex items-center justify-between mb-4">
                    <h2 class="text-lg font-semibold text-white">${editing ? 'Edit Konten Media' : 'Tambah Konten Baru'}</h2>
                    ${editing ? `<button type="button" id="btn-cancel-edit" class="text-xs text-slate-400 hover:text-white cursor-pointer">Batal Edit</button>` : ''}
                </div>

                <form id="form-studio" class="space-y-4">
                    <div>
                        <label for="studio-title" class="block text-xs font-medium text-slate-300 mb-1.5">Judul Konten</label>
                        <input type="text" id="studio-title" name="title" required value="${escapeHtml(state.studioForm.title)}"
                            placeholder="Contoh: Nebula Horizon"
                            class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500" />
                        ${renderFieldErrors('title')}
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label for="studio-type" class="block text-xs font-medium text-slate-300 mb-1.5">Tipe</label>
                            <select id="studio-type" name="type" required
                                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500">
                                ${['Movie', 'Series', 'Anime', 'Documentary', 'Music', 'Short'].map((t) => `
                                    <option value="${t}" ${state.studioForm.type === t ? 'selected' : ''}>${t}</option>
                                `).join('')}
                            </select>
                            ${renderFieldErrors('type')}
                        </div>

                        <div>
                            <label for="studio-genre" class="block text-xs font-medium text-slate-300 mb-1.5">Genre</label>
                            <input type="text" id="studio-genre" name="genre" required value="${escapeHtml(state.studioForm.genre)}"
                                placeholder="Contoh: Sci-Fi"
                                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-500" />
                            ${renderFieldErrors('genre')}
                        </div>
                    </div>

                    <div>
                        <label for="studio-thumbnail" class="block text-xs font-medium text-slate-300 mb-1.5">
                            Cover / Thumbnail (JPG, PNG, WEBP, maks. 2 MB)
                        </label>
                        <input type="file" id="studio-thumbnail" name="thumbnail" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            class="block w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-500/20 file:text-indigo-300 hover:file:bg-indigo-500/30 cursor-pointer" />
                        ${renderFieldErrors('thumbnail')}

                        ${previewUrl ? `
                            <div class="mt-3 rounded-xl overflow-hidden border border-slate-800 bg-slate-950 aspect-video">
                                <img src="${escapeHtml(previewUrl)}" alt="Preview Thumbnail" class="w-full h-full object-cover" />
                            </div>
                        ` : ''}
                    </div>

                    <button type="submit" ${state.loading.studioSubmit ? 'disabled' : ''}
                        class="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50">
                        ${state.loading.studioSubmit
                            ? `${spinnerSvg('w-4 h-4')} Mengunggah & Menyimpan...`
                            : (editing ? 'Simpan Perubahan' : 'Publikasikan Konten')}
                    </button>
                </form>
            </div>

            <!-- List Content -->
            <div class="lg:col-span-7 space-y-4">
                <div class="flex items-center justify-between">
                    <h2 class="text-lg font-semibold text-white">Daftar Konten (${state.media.length})</h2>
                    <button type="button" id="btn-refresh-studio" ${state.loading.media ? 'disabled' : ''}
                        class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer disabled:opacity-50">
                        Refresh
                    </button>
                </div>

                ${state.loading.media ? `
                    <div class="flex items-center gap-2.5 text-sm text-slate-400 py-6">
                        ${spinnerSvg('w-4 h-4')}
                        <span>Memuat daftar konten...</span>
                    </div>
                ` : state.media.length === 0 ? `
                    <div class="rounded-2xl bg-slate-900/50 border border-slate-800 p-8 text-center text-sm text-slate-400">
                        Belum ada konten. Gunakan formulir di sebelah kiri untuk menambahkan konten pertama.
                    </div>
                ` : `
                    <div class="space-y-3">
                        ${state.media.map((item) => {
                            const isDeleting = state.loading.studioDeleteId === item.id;
                            return `
                            <div class="rounded-xl bg-slate-900/80 border border-slate-800 p-3.5 flex items-center justify-between gap-4">
                                <div class="flex items-center gap-3.5 min-w-0">
                                    <div class="w-20 h-12 rounded-lg bg-slate-800 overflow-hidden shrink-0">
                                        ${item.thumbnail_url
                                            ? `<img src="${escapeHtml(item.thumbnail_url)}" alt="${escapeHtml(item.title)}" class="w-full h-full object-cover" />`
                                            : `<div class="w-full h-full flex items-center justify-center text-[10px] text-slate-500">No Img</div>`}
                                    </div>
                                    <div class="min-w-0">
                                        <h3 class="text-sm font-semibold text-white truncate">${escapeHtml(item.title)}</h3>
                                        <p class="text-xs text-slate-400">${escapeHtml(item.type)} • ${escapeHtml(item.genre)}</p>
                                        ${item.thumbnail_url ? `
                                            <a href="${escapeHtml(item.thumbnail_url)}" target="_blank" rel="noopener noreferrer"
                                                class="text-[11px] text-cyan-400 hover:underline truncate block">
                                                ${escapeHtml(item.thumbnail_url)}
                                            </a>
                                        ` : ''}
                                    </div>
                                </div>

                                <div class="flex items-center gap-2 shrink-0">
                                    <button type="button" data-edit-media="${item.id}"
                                        class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 cursor-pointer">
                                        Edit
                                    </button>
                                    <button type="button" data-delete-media="${item.id}" ${isDeleting ? 'disabled' : ''}
                                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600/25 text-xs font-medium text-rose-300 border border-rose-500/30 cursor-pointer disabled:opacity-50">
                                        ${isDeleting ? `${spinnerSvg('w-3 h-3')} Hapus...` : 'Hapus'}
                                    </button>
                                </div>
                            </div>`;
                        }).join('')}
                    </div>
                `}
            </div>
        </div>
    </section>`;
}

function render() {
    const app = document.getElementById('app');
    if (!app) return;

    let mainContent = '';
    if (state.view === 'login') {
        mainContent = renderLoginView();
    } else if (state.view === 'register') {
        mainContent = renderRegisterView();
    } else if (state.view === 'collection') {
        mainContent = renderCollectionView();
    } else if (state.view === 'studio') {
        mainContent = renderStudioView();
    } else {
        mainContent = renderHomeView();
    }

    app.innerHTML = `
        ${renderNavbar()}
        ${renderSidebar()}
        ${renderAlert()}
        <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            ${mainContent}
        </main>
    `;

    bindEvents();
}

async function handleLogout() {
    state.loading.logout = true;
    state.sidebarOpen = false;
    render();
    try {
        await logout();
        state.user = null;
        state.token = null;
        state.collection = [];
        state.editingMedia = null;
        setAlert('info', 'Anda telah logout.', 5000);
        navigate('home');
    } catch (error) {
        const parsed = parseApiError(error);
        state.user = null;
        state.token = null;
        state.collection = [];
        if (parsed.status === 401) {
            setAlert('info', `Sesi tidak valid atau telah berakhir. Silakan login kembali. ${parsed.message}`);
            navigate('login');
        } else {
            setAlert('info', `Logout selesai (${parsed.message}).`);
            navigate('home');
        }
    } finally {
        state.loading.logout = false;
        render();
    }
}

function bindEvents() {
    document.getElementById('btn-toggle-sidebar')?.addEventListener('click', () => {
        state.sidebarOpen = !state.sidebarOpen;
        syncSidebarDom();
    });

    document.getElementById('sidebar-backdrop')?.addEventListener('click', () => {
        state.sidebarOpen = false;
        syncSidebarDom();
    });

    document.querySelectorAll('[data-nav]').forEach((el) => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            clearAlert();
            navigate(el.getAttribute('data-nav'));
        });
    });

    document.getElementById('btn-dismiss-alert')?.addEventListener('click', () => {
        clearAlert();
        render();
    });

    document.querySelectorAll('[data-logout]').forEach((el) => {
        el.addEventListener('click', handleLogout);
    });

    document.getElementById('form-search')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        state.searchQuery = document.getElementById('input-search')?.value || '';
        await loadMedia();
    });

    document.getElementById('toggle-login-password')?.addEventListener('click', (e) => {
        const input = document.getElementById('login-password');
        const btn = e.currentTarget;
        if (!input || !btn) return;
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.setAttribute('aria-pressed', String(show));
        btn.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
        btn.innerHTML = eyeIconSvg(show);
    });

    document.getElementById('form-login')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        state.formErrors = {};
        clearAlert();
        state.loading.auth = true;
        render();

        const form = e.target;
        const payload = {
            email: form.email.value,
            password: form.password.value,
        };

        try {
            const data = await login(payload);
            state.token = data?.token?.access_token || getStoredToken();
            state.user = data?.user || getStoredUser();
            setAlert('success', `Selamat datang kembali, ${state.user.name}!`, 5000);
            await loadCollection();
            navigate(state.user?.role === 'creator' ? 'studio' : (state.user ? 'home' : 'login'));
        } catch (error) {
            const parsed = parseApiError(error);
            state.formErrors = parsed.errors;
            setAlert('error', parsed.message);
        } finally {
            state.loading.auth = false;
            render();
        }
    });

    document.getElementById('form-register')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        state.formErrors = {};
        clearAlert();
        state.loading.auth = true;
        render();

        const form = e.target;
        const payload = {
            name: form.name.value,
            email: form.email.value,
            password: form.password.value,
            password_confirmation: form.password_confirmation.value,
        };

        try {
            const data = await register(payload);
            state.token = data?.token?.access_token || getStoredToken();
            state.user = data?.user || getStoredUser();
            setAlert('success', `Registrasi berhasil! Anda login sebagai ${state.user.name} (${state.user.role}).`);
            await loadCollection();
            navigate(state.user ? 'home' : 'login');
        } catch (error) {
            const parsed = parseApiError(error);
            state.formErrors = parsed.errors;
            setAlert('error', parsed.message);
        } finally {
            state.loading.auth = false;
            render();
        }
    });

    document.querySelectorAll('[data-toggle-collection]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            if (!state.user) {
                setAlert('error', 'Silakan login untuk mengelola koleksi.');
                render();
                return;
            }
            const mediaId = Number(btn.getAttribute('data-toggle-collection'));
            state.loading.collectionToggleId = mediaId;
            render();

            try {
                if (isMediaInCollection(mediaId)) {
                    await detachUserMedia(state.user.id, mediaId);
                    setAlert('info', 'Media dihapus dari koleksi Anda.');
                } else {
                    await attachUserMedia(state.user.id, mediaId);
                    setAlert('success', 'Media ditambahkan ke koleksi Anda.');
                }
                await loadCollection();
            } catch (error) {
                const parsed = parseApiError(error);
                if (parsed.status === 401) {
                    handleUnauthorized();
                }
                setAlert('error', parsed.message);
            } finally {
                state.loading.collectionToggleId = null;
                render();
            }
        });
    });

    document.getElementById('btn-refresh-collection')?.addEventListener('click', loadCollection);
    document.getElementById('btn-refresh-studio')?.addEventListener('click', loadMedia);

    document.getElementById('studio-title')?.addEventListener('input', (e) => {
        state.studioForm.title = e.target.value;
    });
    document.getElementById('studio-type')?.addEventListener('change', (e) => {
        state.studioForm.type = e.target.value;
    });
    document.getElementById('studio-genre')?.addEventListener('input', (e) => {
        state.studioForm.genre = e.target.value;
    });

    document.getElementById('studio-thumbnail')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0] || null;
        state.selectedFile = file;
        if (state.thumbnailPreviewUrl) {
            URL.revokeObjectURL(state.thumbnailPreviewUrl);
            state.thumbnailPreviewUrl = null;
        }
        if (file) {
            state.thumbnailPreviewUrl = URL.createObjectURL(file);
        }
        render();
    });

    document.getElementById('btn-cancel-edit')?.addEventListener('click', () => {
        state.editingMedia = null;
        state.studioForm = { title: '', type: 'Movie', genre: '' };
        state.selectedFile = null;
        state.formErrors = {};
        if (state.thumbnailPreviewUrl) {
            URL.revokeObjectURL(state.thumbnailPreviewUrl);
            state.thumbnailPreviewUrl = null;
        }
        render();
    });

    document.getElementById('form-studio')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        state.formErrors = {};
        clearAlert();
        state.loading.studioSubmit = true;
        render();

        const form = e.target;
        const payload = {
            title: form.title.value,
            type: form.type.value,
            genre: form.genre.value,
            thumbnailFile: state.selectedFile || form.thumbnail?.files?.[0] || null,
        };

        try {
            if (state.editingMedia) {
                await updateCreatorMedia(state.editingMedia.id, payload);
                setAlert('success', 'Konten media berhasil diperbarui.');
                state.editingMedia = null;
            } else {
                await createCreatorMedia(payload);
                setAlert('success', 'Konten baru berhasil dipublikasikan ke katalog FlipPlay!');
            }
            state.studioForm = { title: '', type: 'Movie', genre: '' };
            state.selectedFile = null;
            if (state.thumbnailPreviewUrl) {
                URL.revokeObjectURL(state.thumbnailPreviewUrl);
                state.thumbnailPreviewUrl = null;
            }
            await loadMedia();
        } catch (error) {
            const parsed = parseApiError(error);
            if (parsed.status === 401) {
                handleUnauthorized();
            }
            state.formErrors = parsed.errors;
            setAlert('error', parsed.message);
        } finally {
            state.loading.studioSubmit = false;
            render();
        }
    });

    document.querySelectorAll('[data-edit-media]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-edit-media'));
            const item = state.media.find((m) => m.id === id) || null;
            state.editingMedia = item;
            state.studioForm = item
                ? { title: item.title, type: item.type, genre: item.genre }
                : { title: '', type: 'Movie', genre: '' };
            state.selectedFile = null;
            state.formErrors = {};
            if (state.thumbnailPreviewUrl) {
                URL.revokeObjectURL(state.thumbnailPreviewUrl);
                state.thumbnailPreviewUrl = null;
            }
            render();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    });

    document.querySelectorAll('[data-delete-media]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = Number(btn.getAttribute('data-delete-media'));
            state.loading.studioDeleteId = id;
            render();
            try {
                await deleteCreatorMedia(id);
                setAlert('info', 'Konten media berhasil dihapus.');
                if (state.editingMedia?.id === id) {
                    state.editingMedia = null;
                }
                await loadMedia();
            } catch (error) {
                const parsed = parseApiError(error);
                if (parsed.status === 401) {
                    handleUnauthorized();
                }
                setAlert('error', parsed.message);
            } finally {
                state.loading.studioDeleteId = null;
                render();
            }
        });
    });
}

window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.sidebarOpen) {
        state.sidebarOpen = false;
        syncSidebarDom();
    }
});

window.addEventListener('hashchange', () => {
    const requestedView = getViewFromHash();
    state.view = guardRoute(requestedView);
    state.sidebarOpen = false;
    state.formErrors = {};
    if (state.view !== requestedView) {
        window.history.replaceState(null, '', `#/${state.view}`);
    }
    render();
});

initApp();
