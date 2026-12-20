// Modul Pertemuan 12: Client-Side Validation, Web Storage (localStorage), & Debouncing

const STORAGE_KEYS = {
    LAST_SEARCH: 'stikom_katalog_last_search',
    PER_PAGE: 'stikom_katalog_per_page'
};

// Nilai opsi dropdown "+ Tambah kategori baru..." (harus sama dengan di index.html & main.js)
const NEW_CATEGORY_VALUE = '__new__';

// 1. Fungsi Persistensi State ke localStorage (Aman dengan try-catch)
export const saveSearchPreference = (keyword) => {
    try {
        localStorage.setItem(STORAGE_KEYS.LAST_SEARCH, keyword.trim());
    } catch (err) {
        console.warn('[Storage Warning] Gagal menyimpan kata kunci pencarian:', err.message);
    }
};

export const loadSearchPreference = () => {
    try {
        return localStorage.getItem(STORAGE_KEYS.LAST_SEARCH) || '';
    } catch {
        return '';
    }
};

export const savePerPagePreference = (perPageValue) => {
    try {
        localStorage.setItem(STORAGE_KEYS.PER_PAGE, String(perPageValue));
    } catch (err) {
        console.warn('[Storage Warning] Gagal menyimpan preferensi paginasi:', err.message);
    }
};

export const loadPerPagePreference = (defaultLimit = 5) => {
    try {
        const saved = Number(localStorage.getItem(STORAGE_KEYS.PER_PAGE));
        return [5, 10, 20].includes(saved) ? saved : defaultLimit;
    } catch {
        return defaultLimit;
    }
};

// 2. Helper Validasi Per Kolom Input
const setFieldValidity = (inputEl, errorEl, errorMessage) => {
    if (errorMessage) {
        inputEl.classList.add('input-invalid');
        inputEl.setAttribute('aria-invalid', 'true');
        errorEl.textContent = errorMessage;
        return false;
    }
    inputEl.classList.remove('input-invalid');
    inputEl.removeAttribute('aria-invalid');
    errorEl.textContent = '';
    return true;
};

// Menghapus semua tanda & pesan galat (dipakai saat form di-reset atau mode edit berganti)
export const clearValidation = (fields) => {
    const { catSelect, catInput, prodInput, priceInput, catErr, prodErr, priceErr } = fields;
    [catSelect, catInput, prodInput, priceInput].forEach((el) => {
        el.classList.remove('input-invalid');
        el.removeAttribute('aria-invalid');
    });
    [catErr, prodErr, priceErr].forEach((el) => { el.textContent = ''; });
};

// 3. Validasi Menyeluruh Formulir Transaksi Multi-Tabel
//    Kategori: dropdown wajib dipilih; jika memilih "kategori baru", namanya minimal 3 karakter.
export const validateTransactionForm = (fields) => {
    const { catSelect, catInput, prodInput, priceInput, catErr, prodErr, priceErr } = fields;

    const isNewCategory = catSelect.value === NEW_CATEGORY_VALUE;
    let categoryMessage = '';
    if (catSelect.value === '') {
        categoryMessage = 'Pilih kategori atau tambah kategori baru.';
    } else if (isNewCategory && catInput.value.trim().length < 3) {
        categoryMessage = 'Nama kategori wajib diisi minimal 3 karakter.';
    }

    // Tandai elemen yang relevan (dropdown atau kolom kategori baru), bersihkan yang lain
    const catTarget = isNewCategory ? catInput : catSelect;
    const catOther = isNewCategory ? catSelect : catInput;
    catOther.classList.remove('input-invalid');
    catOther.removeAttribute('aria-invalid');
    const isCatValid = setFieldValidity(catTarget, catErr, categoryMessage);

    const isProdValid = setFieldValidity(
        prodInput,
        prodErr,
        prodInput.value.trim().length < 3
            ? 'Nama produk wajib diisi minimal 3 karakter.'
            : ''
    );

    const numericPrice = Number(priceInput.value);
    const isPriceValid = setFieldValidity(
        priceInput,
        priceErr,
        !priceInput.value || Number.isNaN(numericPrice) || numericPrice < 100
            ? 'Harga satuan wajib berupa angka minimal Rp 100.'
            : ''
    );

    // Arahkan fokus ke kolom pertama yang gagal validasi
    if (!isCatValid) catTarget.focus();
    else if (!isProdValid) prodInput.focus();
    else if (!isPriceValid) priceInput.focus();

    return isCatValid && isProdValid && isPriceValid;
};

// 4. Higher-Order Function: Debounce Utility untuk Optimasi Live Search
export const debounce = (callbackFn, delayMs = 400) => {
    let timerId = null;
    return (...args) => {
        if (timerId) clearTimeout(timerId);
        timerId = setTimeout(() => {
            callbackFn(...args);
        }, delayMs);
    };
};
