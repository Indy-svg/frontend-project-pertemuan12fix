export const API_BASE_URL = 'http://127.0.0.1:5000/api/v1';
const TOKEN_KEY = 'access_token';
const USER_KEY = 'user';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const getUser = () => JSON.parse(localStorage.getItem(USER_KEY) || '{}');

export const saveSession = (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
};

// Hapus sesi lalu arahkan ke halaman login
export const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.location.replace('./login.html');
};

// Wrapper fetch: selalu menyertakan Bearer token; respons 401 mengakhiri sesi
export const authFetch = async (url, options = {}) => {
    const token = getToken();
    if (!token) {
        logout();
        throw new Error('Silakan login terlebih dahulu');
    }

    const response = await fetch(url, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${token}` }
    });

    if (response.status === 401) {
        logout();
        throw new Error('Sesi berakhir, silakan login ulang');
    }
    return response;
};
