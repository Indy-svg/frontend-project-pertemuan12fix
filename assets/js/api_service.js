import { API_BASE_URL, authFetch } from './auth.js';

// 1. HTTP GET (Pagination & Search Server-Side) menggunakan async/await
export const fetchPaginatedProducts = async (page = 1, perPage = 5, search = '') => {
    const params = new URLSearchParams({
        page: page,
        per_page: perPage,
        search: search.trim()
    });

    const response = await authFetch(`${API_BASE_URL}/advanced/products?${params.toString()}`, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
        throw new Error(`HTTP Error! Status: ${response.status} (${response.statusText})`);
    }

    return await response.json(); // Mengembalikan { status, data, pagination }
};

// 2. HTTP POST (Transaksi Atomik Multi-Tabel 1:N) menggunakan async/await
export const createProductTransaction = async (transactionPayload) => {
    const response = await authFetch(`${API_BASE_URL}/advanced/products/transaction-demo`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: JSON.stringify(transactionPayload)
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || `Gagal menyimpan transaksi (Status: ${response.status})`);
    }

    return result; // Mengembalikan { status, message, data }
};

// 3. HTTP DELETE (Hapus Produk Berdasarkan ID) menggunakan async/await
export const deleteProductById = async (productId) => {
    const response = await authFetch(`${API_BASE_URL}/advanced/products/${productId}`, {
        method: 'DELETE',
        headers: { 'Accept': 'application/json' }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || `Gagal menghapus produk (Status: ${response.status})`);
    }

    return result;
};

// 4. HTTP PUT (Update Produk Berdasarkan ID) menggunakan async/await
//    Route: PUT /api/v1/advanced/products/<id>
export const updateProductById = async (productId, payload) => {
    const response = await authFetch(`${API_BASE_URL}/advanced/products/${productId}`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        },
        body: JSON.stringify({
            category_name: payload.category_name,
            product_name: payload.name,
            price: payload.price
        })
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.message || `Gagal memperbarui produk (Status: ${response.status})`);
    }

    return result; // Mengembalikan { status, message, data }
};

// 5. Ambil daftar nama kategori unik (dipakai untuk isi dropdown kategori)
//    Memakai endpoint GET produk yang sudah ada, menelusuri semua halaman paginasi.
export const fetchAllCategories = async () => {
    const names = new Set();
    let page = 1;
    let totalPages = 1;

    do {
        const envelope = await fetchPaginatedProducts(page, 50, '');
        (envelope.data || []).forEach((item) => {
            if (item.category) names.add(item.category);
        });
        totalPages = envelope.pagination?.total_pages || 1;
        page++;
    } while (page <= totalPages && page <= 20); // batas pengaman 20 halaman

    return [...names].sort((a, b) => a.localeCompare(b, 'id'));
};
