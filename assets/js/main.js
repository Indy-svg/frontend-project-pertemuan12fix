import {
    fetchPaginatedProducts,
    fetchAllCategories,
    createProductTransaction,
    updateProductById,
    deleteProductById
} from './api_service.js';
import {
    renderLoadingState,
    renderEmptyState,
    renderErrorState,
    escapeHtml
} from './state_ui.js';
import {
    saveSearchPreference,
    loadSearchPreference,
    savePerPagePreference,
    loadPerPagePreference,
    validateTransactionForm,
    clearValidation,
    debounce
} from './storage_validator.js';
import { getToken, getUser, logout } from './auth.js';

// Halaman katalog hanya untuk pengguna yang sudah login
if (!getToken()) logout();

const user = getUser();
document.getElementById('user-info').textContent = `${user.username || ''} (${user.role || '?'})`;
document.getElementById('btn-logout').addEventListener('click', logout);

// Inisialisasi state awal dari localStorage agar bertahan saat halaman di-refresh
let currentPage = 1;
let perPage = loadPerPagePreference(5);
let currentSearch = loadSearchPreference();
let currentItems = [];   // data halaman aktif (dipakai tombol Edit)
let editingId = null;    // null = mode tambah (POST), angka = mode edit (PUT)

// Role user hanya boleh melihat; backend tetap menolak mutasi dari non-admin (403)
const isAdmin = user.role === 'admin';
if (!isAdmin) {
    document.getElementById('form-title').classList.add('hidden');
    document.getElementById('transaction-form').parentElement.classList.add('hidden');
    document.querySelector('thead th:last-child').classList.add('hidden');
}

const NEW_CATEGORY = '__new__';
const FORM_TITLE_ADD = '1. Input Transaksi Multi-Tabel (Dengan Validasi Client-Side)';
const LABEL_POST = 'Simpan Transaksi (POST)';
const LABEL_PUT = 'Perbarui Produk (PUT)';

const tbodyEl = document.getElementById('product-tbody');
const formEl = document.getElementById('transaction-form');
const formTitleEl = document.getElementById('form-title');
const searchInputEl = document.getElementById('search-input');
const perPageSelectEl = document.getElementById('per-page-select');
const btnSubmitEl = document.getElementById('btn-submit');
const btnCancelEl = document.getElementById('btn-cancel-edit');
const feedbackEl = document.getElementById('feedback-msg');
const pageInfoEl = document.getElementById('pagination-info');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');

const formFields = {
    catSelect: document.getElementById('category_select'),
    catInput: document.getElementById('new_category_name'),
    prodInput: document.getElementById('product_name'),
    priceInput: document.getElementById('price'),
    catErr: document.getElementById('cat-error'),
    prodErr: document.getElementById('prod-error'),
    priceErr: document.getElementById('price-error')
};
const { catSelect, catInput, prodInput, priceInput } = formFields;

// ---------- Dropdown kategori (+ opsi tambah kategori baru) ----------
const toggleNewCategoryInput = () => {
    const isNew = catSelect.value === NEW_CATEGORY;
    catInput.classList.toggle('hidden', !isNew);
    if (isNew) {
        catInput.focus();
    } else {
        catInput.value = '';
    }
};

const setCategoryValue = (name) => {
    const exists = [...catSelect.options].some((opt) => opt.value === name);
    if (!exists && name) {
        const newOption = new Option(name, name);
        catSelect.insertBefore(newOption, catSelect.querySelector(`option[value="${NEW_CATEGORY}"]`));
    }
    catSelect.value = name || '';
    toggleNewCategoryInput();
};

const loadCategoryOptions = async () => {
    const previous = catSelect.value;
    let names = [];
    try {
        names = await fetchAllCategories();
    } catch (err) {
        console.warn('[Kategori] Gagal memuat daftar kategori:', err.message);
    }

    catSelect.innerHTML = '';
    catSelect.appendChild(new Option('-- Pilih kategori --', ''));
    names.forEach((name) => catSelect.appendChild(new Option(name, name)));
    catSelect.appendChild(new Option('+ Tambah kategori baru...', NEW_CATEGORY));

    if (previous && previous !== NEW_CATEGORY) {
        setCategoryValue(previous);
    } else if (previous === NEW_CATEGORY) {
        catSelect.value = NEW_CATEGORY;
    }
};

const getCategoryName = () => (
    catSelect.value === NEW_CATEGORY ? catInput.value.trim() : catSelect.value
);

// ---------- Mode form: tambah (POST) <-> edit (PUT) ----------
const enterEditMode = (item) => {
    clearValidation(formFields);
    editingId = item.id;
    prodInput.value = item.name;
    priceInput.value = item.price;
    setCategoryValue(item.category);
    formTitleEl.textContent = `1. Edit Produk #${item.id} (PUT)`;
    btnSubmitEl.textContent = LABEL_PUT;
    btnCancelEl.classList.remove('hidden');
    feedbackEl.textContent = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    prodInput.focus();
};

const exitEditMode = () => {
    editingId = null;
    formEl.reset();
    toggleNewCategoryInput();
    clearValidation(formFields);
    formTitleEl.textContent = FORM_TITLE_ADD;
    btnSubmitEl.textContent = LABEL_POST;
    btnCancelEl.classList.add('hidden');
};

// 1. Pemuatan Katalog dengan UI States (Pertemuan 11)
const loadCatalogAsync = async () => {
    renderLoadingState(tbodyEl);
    btnPrev.disabled = true;
    btnNext.disabled = true;

    try {
        const envelope = await fetchPaginatedProducts(currentPage, perPage, currentSearch);
        const items = envelope.data || [];
        const meta = envelope.pagination;
        currentItems = items;

        if (meta) {
            pageInfoEl.textContent = `Halaman ${meta.current_page} dari ${meta.total_pages || 1} (Total: ${meta.total_items} item)`;
            btnPrev.disabled = meta.current_page <= 1;
            btnNext.disabled = meta.current_page >= meta.total_pages;
        }

        if (items.length === 0) {
            renderEmptyState(tbodyEl, currentSearch, resetSearchFilter);
            return;
        }

        tbodyEl.innerHTML = '';
        items.forEach((item) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>#${escapeHtml(item.id)}</td>
                <td>${escapeHtml(item.name)}</td>
                <td><span class="badge">${escapeHtml(item.category || 'Tanpa Kategori')}</span></td>
                <td>Rp ${Number(item.price).toLocaleString('id-ID')}</td>
                <td class="${isAdmin ? '' : 'hidden'}">
                    <button type="button" class="btn-edit" data-id="${escapeHtml(item.id)}">Edit</button>
                    <button type="button" class="btn-del" data-id="${escapeHtml(item.id)}">Hapus</button>
                </td>
            `;
            tbodyEl.appendChild(tr);
        });
    } catch (err) {
        console.error('[Async Fetch Error]', err);
        currentItems = [];
        pageInfoEl.textContent = 'Koneksi terputus';
        renderErrorState(tbodyEl, err.message, loadCatalogAsync);
    }
};

// 2. Submit Form dengan Validasi Client-Side sebelum HTTP POST / PUT
formEl.addEventListener('submit', async (event) => {
    event.preventDefault();
    feedbackEl.textContent = '';

    // Hentikan proses jika validasi sisi klien gagal (tidak mengirim request sia-sia)
    if (!validateTransactionForm(formFields)) return;

    const isEdit = editingId !== null;
    btnSubmitEl.disabled = true;
    btnSubmitEl.textContent = 'Menyimpan...';

    const categoryName = getCategoryName();
    const productName = prodInput.value.trim();
    const price = Number(priceInput.value);

    try {
        let res;
        if (isEdit) {
            res = await updateProductById(editingId, {
                name: productName,
                category_name: categoryName,
                price: price
            });
        } else {
            res = await createProductTransaction({
                category_name: categoryName,
                product_name: productName,
                price: price
            });
            currentPage = 1;
        }

        const savedId = res.data?.id ?? editingId;
        feedbackEl.style.color = '#15803d';
        feedbackEl.textContent = `✔ ${res.message} (ID #${savedId})`;
        exitEditMode();
        await loadCatalogAsync();
        await loadCategoryOptions();
    } catch (err) {
        feedbackEl.style.color = '#b91c1c';
        feedbackEl.textContent = `✖ Gagal: ${err.message}`;
    } finally {
        btnSubmitEl.disabled = false;
        btnSubmitEl.textContent = editingId !== null ? LABEL_PUT : LABEL_POST;
    }
});

catSelect.addEventListener('change', toggleNewCategoryInput);
btnCancelEl.addEventListener('click', () => {
    exitEditMode();
    feedbackEl.textContent = '';
});

// 3. Live Search Teroptimasi dengan Debounce (400ms) & Persistensi localStorage
const handleDebouncedSearch = debounce((keyword) => {
    currentSearch = keyword;
    saveSearchPreference(currentSearch);
    currentPage = 1;
    loadCatalogAsync();
}, 400);

searchInputEl.addEventListener('input', (event) => {
    handleDebouncedSearch(event.target.value);
});

perPageSelectEl.addEventListener('change', (event) => {
    perPage = Number(event.target.value);
    savePerPagePreference(perPage);
    currentPage = 1;
    loadCatalogAsync();
});

const resetSearchFilter = () => {
    searchInputEl.value = '';
    currentSearch = '';
    saveSearchPreference('');
    currentPage = 1;
    loadCatalogAsync();
};

// 4. Aksi di tabel: Edit (PUT) dan Hapus (DELETE)
tbodyEl.addEventListener('click', async (event) => {
    const id = event.target.getAttribute('data-id');

    if (event.target.classList.contains('btn-edit')) {
        const item = currentItems.find((p) => String(p.id) === id);
        if (item) enterEditMode(item);
        return;
    }

    if (!event.target.classList.contains('btn-del')) return;
    if (!confirm(`Hapus produk ID #${id}?`)) return;
    try {
        await deleteProductById(id);
        if (String(editingId) === id) exitEditMode();
        await loadCatalogAsync();
        await loadCategoryOptions();
    } catch (err) {
        alert(`Gagal menghapus: ${err.message}`);
    }
});

document.getElementById('btn-reset').addEventListener('click', resetSearchFilter);
btnPrev.addEventListener('click', () => { if (currentPage > 1) { currentPage--; loadCatalogAsync(); } });
btnNext.addEventListener('click', () => { currentPage++; loadCatalogAsync(); });

// Pulihkan nilai UI dari localStorage saat halaman pertama kali dibuka
document.addEventListener('DOMContentLoaded', () => {
    searchInputEl.value = currentSearch;
    perPageSelectEl.value = String(perPage);
    loadCatalogAsync();
    loadCategoryOptions();
});
