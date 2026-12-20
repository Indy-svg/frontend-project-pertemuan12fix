import { API_BASE_URL, saveSession } from './auth.js';

const form = document.getElementById('login-form');
const errorEl = document.getElementById('login-error');
const button = document.getElementById('btn-login');

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorEl.textContent = '';
    button.disabled = true;

    try {
        // fetch biasa: 401 di sini berarti username/password salah
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                username: document.getElementById('username').value.trim(),
                password: document.getElementById('password').value
            })
        });
        const result = await response.json();
        if (!response.ok) {
            errorEl.textContent = result.message || 'Login gagal';
            return;
        }
        saveSession(result.access_token, result.user);
        window.location.replace('./index.html');
    } catch (err) {
        errorEl.textContent = 'Server tidak bisa dihubungi. Pastikan backend berjalan.';
    } finally {
        button.disabled = false;
    }
});
