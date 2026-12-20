import { API_BASE_URL } from './auth.js';

const form = document.getElementById('register-form');
const button = document.getElementById('btn-register');
const formMsg = document.getElementById('form-msg');
const fields = ['username', 'email', 'password', 'confirm'];

const setError = (name, text) => {
    document.getElementById(`err-${name}`).textContent = text;
    document.getElementById(name).classList.toggle('input-invalid', Boolean(text));
};

// Validasi sisi klien (aturan sama dengan skema backend)
const validate = (v) => {
    const e = {};
    if (!/^[a-zA-Z0-9_]{4,30}$/.test(v.username)) e.username = 'Username 4-30 karakter: huruf, angka, dan underscore.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = 'Format email tidak valid.';
    if (v.password.length < 8) e.password = 'Password minimal 8 karakter.';
    if (v.confirm !== v.password) e.confirm = 'Konfirmasi password tidak sama.';
    return e;
};

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    formMsg.className = 'error-msg';
    formMsg.textContent = '';
    const v = Object.fromEntries(fields.map((f) => [f, document.getElementById(f).value.trim()]));
    v.password = document.getElementById('password').value;
    v.confirm = document.getElementById('confirm').value;

    const errors = validate(v);
    fields.forEach((f) => setError(f, errors[f] || ''));
    if (Object.keys(errors).length) return;

    button.disabled = true;
    try {
        // fetch biasa (endpoint publik). Role selalu "user"; admin tidak bisa dipilih dari form.
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: v.username, email: v.email, password: v.password, role: 'user' })
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            const detail = result.errors ? Object.entries(result.errors) : [];
            detail.forEach(([name, msgs]) => { if (fields.includes(name)) setError(name, [].concat(msgs).join(' ')); });
            formMsg.textContent = response.status === 429
                ? 'Terlalu banyak percobaan. Coba lagi dalam satu menit.'
                : (result.message || 'Pendaftaran gagal.');
            return;
        }
        formMsg.className = 'ok-msg';
        formMsg.textContent = 'Pendaftaran berhasil. Mengalihkan ke halaman login...';
        form.reset();
        setTimeout(() => window.location.replace('./login.html'), 1500);
    } catch {
        formMsg.textContent = 'Server tidak bisa dihubungi. Pastikan backend berjalan.';
    } finally {
        button.disabled = false;
    }
});
