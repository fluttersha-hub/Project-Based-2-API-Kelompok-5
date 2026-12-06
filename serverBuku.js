console.log ("\nNama: Amisha || NIM: F5512510003")
console.log ("Nama: Rizka Dwi Zaliyanti || NIM: F5512510005")
console.log ("Nama: Cindy Novita Auliyah || NIM: F5512510021")
console.log ("Nama: Kasih Nurlianita || NIM: F5512510032")

const http = require('http');
const { schema, rootValue, jalankanGraphQL } = require('./graphql/schema.js');
const fs = require('fs/promises');
const path = require('path');
const { loadEnv } = require('./utils/env');
const { cekApiKey, verifikasiPassword, buatToken, verifikasiToken, cekRole } = require('./utils/security');
loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const FILE_BUKU = path.join(__dirname, 'data', 'buku.json');
const FILE_PEMINJAMAN = path.join(__dirname, 'data', 'peminjaman.json');
const FILE_USERS = path.join(__dirname, 'data', 'users.json');

// ---------- helper respons ----------
function kirimJSON(res, statusCode, data, extraHeaders = {}) {
    const body = JSON.stringify(data);
    res.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
        ...extraHeaders
    });
    res.end(body);
}
function kirimError(res, statusCode, pesan) {
    kirimJSON(res, statusCode, { error: pesan });
}

// ---------- helper data ----------
async function bacaData(filePath) {
    const isi = await fs.readFile(filePath, 'utf8');
    return JSON.parse(isi);
}

async function simpanData(filePath, data) {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

// ---------- helper request ----------
const FIELD_BUKU = ['judul', 'penerbit', 'stok', 'kategori'];
const FIELD_PEMINJAMAN = ['buku_id', 'nama_peminjam', 'stambuk', 'tanggal_pinjam', 'tanggal_kembali'];

function buatError(statusCode, pesan) {
    const err = new Error(pesan);
    err.statusCode = statusCode;
    return err;
}

function bacaBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
            if (body === '') return resolve(null);
            try {
                resolve(JSON.parse(body));
            } catch (err) {
                reject(buatError(400, 'Body request bukan JSON yang valid'));
            }
        });
        req.on('error', reject);
    });
}

function cekFieldWajib(input, daftarField) {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
        return daftarField;
    }
    return daftarField.filter((field) => {
        if (field === 'stok') {
            return typeof input[field] !== 'number' || !Number.isFinite(input[field]) || input[field] < 0;
        }
        if (field === 'buku_id') {
            return typeof input[field] !== 'number' || !Number.isInteger(input[field]) || input[field] < 1;
        }
        return typeof input[field] !== 'string' || input[field].trim() === '';
    });
}

// ---------- handler buku v1  ----------
async function daftarBukuV1(req, res, url, headerSunset) {
    let data = await bacaData(FILE_BUKU);
    const title = url.searchParams.get('judul');
    const terbit = url.searchParams.get('penerbit');
    const stock = url.searchParams.get('stok');
    if (title) {
        data = data.filter((item) => item.judul === title);
    }
    if (terbit) {
        data = data.filter((item) => item.penerbit === terbit);
    }
    if (stock) {
        data = data.filter((item) => item.stok === Number(stock));
    }
    const hasilLama = data.map((item) => ({
        id: item.id,
        judul: item.judul,
        penerbit: item.penerbit,
        stok: item.stok
    }));
    kirimJSON(res, 200, hasilLama, headerSunset);
}

async function detailBukuV1(req, res, id, headerSunset) {
    const data = await bacaData(FILE_BUKU);
    const buku = data.find((d) => d.id === id);
    if (!buku) {
        return kirimError(res, 404, `Buku dengan id ${id} tidak ditemukan`);
    }
    const infoEksternal = await cekOpenLibrary(buku.judul);
    const hasilLama = {
        id: buku.id,
        judul: buku.judul,
        penerbit: buku.penerbit,
        stok: buku.stok,
        penulis: infoEksternal.penulis
    };
    kirimJSON(res, 200, hasilLama, headerSunset);
}

// ---------- handler buku v2 ----------
async function daftarBukuV2(req, res, url) {
    let data = await bacaData(FILE_BUKU);
    const title = url.searchParams.get('judul');
    const terbit = url.searchParams.get('penerbit');
    const kategori = url.searchParams.get('kategori');
    if (title) {
        data = data.filter((item) => item.judul.toLowerCase().includes(title.toLowerCase()));
    }
    if (terbit) {
        data = data.filter((item) => item.penerbit.toLowerCase().includes(terbit.toLowerCase()));
    }
    if (kategori) {
        data = data.filter((item) => (item.kategori || '').toLowerCase().includes(kategori.toLowerCase()));
    }
    const hasil = data.map((item) => ({
        ...item,
        ketersediaan: item.stok > 0 ? 'Tersedia' : 'Habis'
    }));
    kirimJSON(res, 200, {
        versi: 'v2',
        total: hasil.length,
        data: hasil
    });
}

async function tambahBukuV2(req, res) {
    const input = await bacaBody(req);
    const kurang = cekFieldWajib(input, FIELD_BUKU);
    if (kurang.length > 0) {
        return kirimError(res, 400, `Field wajib belum diisi: ${kurang.join(', ')}`);
    }
    const data = await bacaData(FILE_BUKU);
    const idBaru = data.length === 0 ? 1 : Math.max(...data.map((d) => d.id)) + 1;
    const item = {
        id: idBaru,
        judul: input.judul.trim(),
        penerbit: input.penerbit.trim(),
        stok: input.stok,
        kategori: input.kategori.trim()
    };
    data.push(item);
    await simpanData(FILE_BUKU, data);
    res.setHeader('Location', `/v2/buku/${idBaru}`);
    kirimJSON(res, 201, item);
    }

async function detailBukuV2(req, res, id) {
    const dataBuku = await bacaData(FILE_BUKU);
    const buku = dataBuku.find((d) => d.id === id);
    if (!buku) {
        return kirimError(res, 404, `Buku dengan id ${id} tidak ditemukan`);
    }
    const dataPeminjaman = await bacaData(FILE_PEMINJAMAN);
    const riwayatPeminjaman = dataPeminjaman.filter((p) => p.buku_id === id);
    const detailEksternal = await cekOpenLibrary(buku.judul);

    const hasil = {
        id: buku.id,
        judul: buku.judul,
        penerbit: buku.penerbit,
        kategori: buku.kategori || 'Umum',
        stok: buku.stok,
        ketersediaan: buku.stok > 0 ? 'Tersedia' : 'Habis',
        detail_eksternal: detailEksternal,
        riwayat_peminjaman: riwayatPeminjaman
    };
    kirimJSON(res, 200, hasil);
}

async function ubahBukuV2(req, res, id) {
    const input = await bacaBody(req);
    const data = await bacaData(FILE_BUKU);
    const index = data.findIndex((d) => d.id === id);
    if (index === -1) {
        return kirimError(res, 404, `Buku dengan id ${id} tidak ditemukan`);
    }
    const kurang = cekFieldWajib(input, FIELD_BUKU);
    if (kurang.length > 0) {
        return kirimError(res, 400, `Field wajib belum diisi: ${kurang.join(', ')}`);
    }
    data[index] = {
        id,
        judul: input.judul.trim(),
        penerbit: input.penerbit.trim(),
        stok: input.stok,
        kategori: input.kategori.trim()
    };
    await simpanData(FILE_BUKU, data);
    kirimJSON(res, 200, data[index]);
}

async function hapusBukuV2(req, res, id) {
    const data = await bacaData(FILE_BUKU);
    const index = data.findIndex((d) => d.id === id);
    if (index === -1) {
        return kirimError(res, 404, `Buku dengan id ${id} tidak ditemukan`);
    }
    data.splice(index, 1);
    await simpanData(FILE_BUKU, data);
    res.writeHead(204);
    res.end();
}

// ---------- handler peminjaman v2 ----------
async function daftarPeminjamanV2(req, res, url) {
    let dataPeminjaman = await bacaData(FILE_PEMINJAMAN);
    const dataBuku = await bacaData(FILE_BUKU);
    const statusFilter = url.searchParams.get('status');
    const bukuIdFilter = url.searchParams.get('buku_id');

    if (statusFilter) {
        dataPeminjaman = dataPeminjaman.filter((p) => p.status === statusFilter);
    }
    if (bukuIdFilter) {
        dataPeminjaman = dataPeminjaman.filter((p) => p.buku_id === Number(bukuIdFilter));
    }

    const hasil = [];
    for (const pinjam of dataPeminjaman) {
        const bukuTerkait = dataBuku.find((b) => b.id === pinjam.buku_id);
        const infoLibur = await cekNagerDate(pinjam.tanggal_kembali);
        hasil.push({
            ...pinjam,
            judul_buku: bukuTerkait ? bukuTerkait.judul : 'Buku tidak ditemukan',
            info_hari_libur: infoLibur
        });
    }

    kirimJSON(res, 200, {
        versi: 'v2',
        total: hasil.length,
        data: hasil
    });
}

async function detailPeminjamanV2(req, res, id) {
    const dataPeminjaman = await bacaData(FILE_PEMINJAMAN);
    const pinjam = dataPeminjaman.find((p) => p.id === id);
    if (!pinjam) {
        return kirimError(res, 404, `Data peminjaman dengan id ${id} tidak ditemukan`);
    }
    const dataBuku = await bacaData(FILE_BUKU);
    const bukuTerkait = dataBuku.find((b) => b.id === pinjam.buku_id);
    const infoLibur = await cekNagerDate(pinjam.tanggal_kembali);

    kirimJSON(res, 200, {
        ...pinjam,
        detail_buku: bukuTerkait || null,
        info_hari_libur: infoLibur
    });
}

async function tambahPeminjamanV2(req, res) {
    const input = await bacaBody(req);
    const kurang = cekFieldWajib(input, FIELD_PEMINJAMAN);
    if (kurang.length > 0) {
        return kirimError(res, 400, `Field wajib belum diisi: ${kurang.join(', ')}`);
    }

    const dataBuku = await bacaData(FILE_BUKU);
    const indexBuku = dataBuku.findIndex((b) => b.id === input.buku_id);
    if (indexBuku === -1) {
        return kirimError(res, 404, `Buku dengan id ${input.buku_id} tidak ditemukan`);
    }
    if (dataBuku[indexBuku].stok < 1) {
        return kirimError(res, 400, 'Stok buku habis, tidak dapat melakukan peminjaman');
    }

    dataBuku[indexBuku].stok -= 1;
    await simpanData(FILE_BUKU, dataBuku);

    const dataPeminjaman = await bacaData(FILE_PEMINJAMAN);
    const idBaru = dataPeminjaman.length === 0 ? 1 : Math.max(...dataPeminjaman.map((p) => p.id)) + 1;
    const itemBaru = {
        id: idBaru,
        buku_id: input.buku_id,
        nama_peminjam: input.nama_peminjam.trim(),
        stambuk: input.stambuk.trim(),
        tanggal_pinjam: input.tanggal_pinjam.trim(),
        tanggal_kembali: input.tanggal_kembali.trim(),
        status: 'dipinjam'
    };
    dataPeminjaman.push(itemBaru);
    await simpanData(FILE_PEMINJAMAN, dataPeminjaman);

    const infoLibur = await cekNagerDate(itemBaru.tanggal_kembali);
    res.setHeader('Location', `/v2/peminjaman/${idBaru}`);
    kirimJSON(res, 201, {
        ...itemBaru,
        judul_buku: dataBuku[indexBuku].judul,
        info_hari_libur: infoLibur
    });
}

async function ubahPeminjamanV2(req, res, id) {
    const input = await bacaBody(req);
    const dataPeminjaman = await bacaData(FILE_PEMINJAMAN);
    const index = dataPeminjaman.findIndex((p) => p.id === id);
    if (index === -1) {
        return kirimError(res, 404, `Data peminjaman dengan id ${id} tidak ditemukan`);
    }
    const kurang = cekFieldWajib(input, FIELD_PEMINJAMAN);
    if (kurang.length > 0) {
        return kirimError(res, 400, `Field wajib belum diisi: ${kurang.join(', ')}`);
    }

    const statusLama = dataPeminjaman[index].status;
    const statusBaru = input.status ? input.status.trim() : statusLama;

    if (statusLama === 'dipinjam' && statusBaru === 'dikembalikan') {
        const dataBuku = await bacaData(FILE_BUKU);
        const indexBuku = dataBuku.findIndex((b) => b.id === input.buku_id);
        if (indexBuku !== -1) {
        dataBuku[indexBuku].stok += 1;
        await simpanData(FILE_BUKU, dataBuku);
        }
    }

    dataPeminjaman[index] = {
        id,
        buku_id: input.buku_id,
        nama_peminjam: input.nama_peminjam.trim(),
        stambuk: input.stambuk.trim(),
        tanggal_pinjam: input.tanggal_pinjam.trim(),
        tanggal_kembali: input.tanggal_kembali.trim(),
        status: statusBaru
    };
    await simpanData(FILE_PEMINJAMAN, dataPeminjaman);
    kirimJSON(res, 200, dataPeminjaman[index]);
}

async function hapusPeminjamanV2(req, res, id) {
    const dataPeminjaman = await bacaData(FILE_PEMINJAMAN);
    const index = dataPeminjaman.findIndex((p) => p.id === id);
    if (index === -1) {
        return kirimError(res, 404, `Data peminjaman dengan id ${id} tidak ditemukan`);
    }

    if (dataPeminjaman[index].status === 'dipinjam') {
        const dataBuku = await bacaData(FILE_BUKU);
        const indexBuku = dataBuku.findIndex((b) => b.id === dataPeminjaman[index].buku_id);
        if (indexBuku !== -1) {
        dataBuku[indexBuku].stok += 1;
        await simpanData(FILE_BUKU, dataBuku);
        }
    }

    dataPeminjaman.splice(index, 1);
    await simpanData(FILE_PEMINJAMAN, dataPeminjaman);
    res.writeHead(204);
    res.end();
}
// ---------- integrasi public API (Open Library & Nager.Date) ----------
async function cekOpenLibrary(judul) {
    try {
        const urlPencarian = `https://openlibrary.org/search.json?title=${encodeURIComponent(judul)}&limit=1`;
        const responsEksternal = await fetch(urlPencarian, { signal: AbortSignal.timeout(4000) });
        if (!responsEksternal.ok) {
            throw new Error('Respons Open Library tidak valid');
        }
        const dataEksternal = await responsEksternal.json();
        if (dataEksternal.docs && dataEksternal.docs.length > 0) {
            const dok = dataEksternal.docs[0];
            return {
                penulis: dok.author_name ? dok.author_name[0] : 'Penulis tidak diketahui',
                tahun_terbit: dok.first_publish_year || null,
                sumber: 'Open Library Search API'
            };
        }
        return {
            penulis: 'Buku tidak ditemukan di Open Library',
            tahun_terbit: null,
            sumber: 'Open Library Search API'
        };
    } catch (err) {
        return {
        penulis: 'Gagal mengambil data dari server eksternal',
        tahun_terbit: null,
        sumber: 'Open Library Search API (tidak dapat dijangkau)'
        };
    }
}

async function cekNagerDate(tanggal) {
    try {
        const tahun = typeof tanggal === 'string' && tanggal.length >= 4 ? tanggal.slice(0, 4) : '2026';
        const urlTanggal = `https://date.nager.at/api/v3/PublicHolidays/${tahun}/ID`;
        const responsEksternal = await fetch(urlTanggal, { signal: AbortSignal.timeout(4000) });
        if (!responsEksternal.ok) {
            throw new Error('Respons Nager.Date tidak valid');
        }
        const daftarLibur = await responsEksternal.json();
        const libur = daftarLibur.find((item) => item.date === tanggal);
        if (libur) {
            return {
                apakah_libur: true,
                nama_libur: libur.localName,
                catatan: 'Tanggal kembali bertepatan dengan hari libur nasional, pengembalian dapat dilakukan pada hari kerja berikutnya',
                sumber: 'Nager.Date Public Holiday API'
            };
        }
        return {
            apakah_libur: false,
            nama_libur: null,
            catatan: 'Sekarang hari kerja',
            sumber: 'Nager.Date Public Holiday API'
        };
    } catch (err) {
        return {
            apakah_libur: null,
            nama_libur: null,
            catatan: 'Gagal mengecek jadwal hari libur dari server eksternal',
            sumber: 'Nager.Date Public Holiday API (tidak dapat dijangkau)'
        };
    }
}

// ---------- handler login ----------
async function loginV2(req, res) {
    const input = await bacaBody(req);
    if (
        input === null || typeof input !== 'object' ||
        typeof input.username !== 'string' || input.username.trim() === '' ||
        typeof input.password !== 'string' || input.password === ''
    ) {
        return kirimError(res, 400, 'username dan password wajib diisi');
    }

    const users = await bacaData(FILE_USERS);
    const user = users.find((u) => u.username === input.username.trim());

    if (!user || !verifikasiPassword(input.password, user.password_hash)) {
        return kirimError(res, 401, 'Username atau password salah');
    }

    const token = buatToken(user);
    kirimJSON(res, 200, {
        status: 'sukses',
        token,
        role: user.role,
        expires_in: '1 jam'
    });
}

// ---------- router ----------
async function router(req, res) {
    // LAPIS 1: API Key (paling awal, berlaku untuk semua request)
    if (!cekApiKey(req)) {
        return kirimError(res, 401, 'API Key tidak valid atau tidak disertakan');
    }


    const url = new URL(req.url, 'http://localhost');
    const segmen = url.pathname.split('/').filter(Boolean);

    // Route login: hanya butuh API key, belum butuh token
    if (req.method === 'POST' && url.pathname === '/v2/login') {
        return loginV2(req, res);
    }

    // LAPIS 2: Token (semua endpoint selain login)
    const userLogin = verifikasiToken(req);
    if (!userLogin) {
        return kirimError(res, 401, 'Token tidak valid, kedaluwarsa, atau tidak disertakan');
    }

    // LAPIS 3: Role (403 jika tidak berhak)
    if (!cekRole(userLogin, req.method, url.pathname)) {
        return kirimError(res, 403, 'Akses ditolak: role Anda tidak diizinkan untuk operasi ini');
    }

    if (url.pathname === '/graphql') {
        
        //yang diubah kasih
        if (req.method !== 'POST') {
            res.setHeader('Allow', 'POST');
            return kirimError(res, 405, `Method ${req.method} tidak didukung pada /graphql`);
        }

        const body = await bacaBody(req);
        if (!body || typeof body !== 'object' || typeof body.query !== 'string' || body.query.trim() === '') {
            return kirimError(res, 400, 'Field query wajib diisi dalam bentuk string');
        }

        if (!cekRole(userLogin, req.method, url.pathname, body.query)) {
            return kirimError(res, 403, 'Akses ditolak: role Anda tidak diizinkan untuk operasi ini');
        }
        //yang diubah kasih

        const hasilGraphQL = await jalankanGraphQL({
            query: body.query,
            variables: body.variables,
            user: userLogin
        });

        if (hasilGraphQL.errors && hasilGraphQL.errors.length > 0) {
            const errorRole = hasilGraphQL.errors.find((e) => e.originalError && e.originalError.statusCode === 403);
            if (errorRole) {
                return kirimJSON(res, 403, {
                    errors: hasilGraphQL.errors.map((e) => ({ message: e.message }))
                });
            }

            const errorValidasi = hasilGraphQL.errors.find((e) => e.originalError && e.originalError.statusCode === 400);
            if (errorValidasi) {
                return kirimJSON(res, 400, {
                    errors: hasilGraphQL.errors.map((e) => ({ message: e.message }))
                });
            }

            return kirimJSON(res, 400, {
                errors: hasilGraphQL.errors.map((e) => ({ message: e.message })),
                data: hasilGraphQL.data || null
            });
        }

        return kirimJSON(res, 200, hasilGraphQL);
    }

    if (segmen.length < 2 || (segmen[0] !== 'v1' && segmen[0] !== 'v2')) {
        return kirimError(res, 404, 'Endpoint tidak ditemukan. Gunakan prefix /v1 atau /v2');
    }

    const versi = segmen[0];
    const resource = segmen[1];

    if (versi === 'v1') {
        const headerSunset = { Sunset: 'Wed, 31 Dec 2026 23:59:59 GMT' };
        if (resource !== 'buku' || segmen.length > 3) {
            return kirimError(res, 404, 'Endpoint v1 tidak ditemukan');
        }
        if (segmen.length === 2) {
            if (req.method === 'GET') return daftarBukuV1(req, res, url, headerSunset);
            res.setHeader('Allow', 'GET');
            res.setHeader('Sunset', headerSunset.Sunset);
            return kirimError(res, 405, `Method ${req.method} tidak didukung pada /v1/buku`);
        }
        const id = Number(segmen[2]);
        if (!Number.isInteger(id) || id < 1) {
            return kirimError(res, 400, 'id harus berupa bilangan bulat positif');
        }
        if (req.method === 'GET') return detailBukuV1(req, res, id, headerSunset);
        res.setHeader('Allow', 'GET');
        res.setHeader('Sunset', headerSunset.Sunset);
        return kirimError(res, 405, `Method ${req.method} tidak didukung pada /v1/buku/:id`);
    }

    if (resource === 'buku') {
        if (segmen.length > 3) {
            return kirimError(res, 404, 'Endpoint tidak ditemukan');
        }
        if (segmen.length === 2) {
            if (req.method === 'GET') return daftarBukuV2(req, res, url);
            if (req.method === 'POST') return tambahBukuV2(req, res);
            res.setHeader('Allow', 'GET, POST');
            return kirimError(res, 405, `Method ${req.method} tidak didukung pada endpoint ini`);
        }
        const id = Number(segmen[2]);
        if (!Number.isInteger(id) || id < 1) {
        return kirimError(res, 400, 'id harus berupa bilangan bulat positif');
        }
        if (req.method === 'GET') return detailBukuV2(req, res, id);
        if (req.method === 'PUT') return ubahBukuV2(req, res, id);
        if (req.method === 'DELETE') return hapusBukuV2(req, res, id);
        res.setHeader('Allow', 'GET, PUT, DELETE');
        return kirimError(res, 405, `Method ${req.method} tidak didukung pada endpoint ini`);
    }

    if (resource === 'peminjaman') {
        if (segmen.length > 3) {
            return kirimError(res, 404, 'Endpoint tidak ditemukan');
        }
        if (segmen.length === 2) {
            if (req.method === 'GET') return daftarPeminjamanV2(req, res, url);
            if (req.method === 'POST') return tambahPeminjamanV2(req, res);
            res.setHeader('Allow', 'GET, POST');
            return kirimError(res, 405, `Method ${req.method} tidak didukung pada endpoint ini`);
        }
        const id = Number(segmen[2]);
        if (!Number.isInteger(id) || id < 1) {
            return kirimError(res, 400, 'id harus berupa bilangan bulat positif');
        }
        if (req.method === 'GET') return detailPeminjamanV2(req, res, id);
        if (req.method === 'PUT') return ubahPeminjamanV2(req, res, id);
        if (req.method === 'DELETE') return hapusPeminjamanV2(req, res, id);
        res.setHeader('Allow', 'GET, PUT, DELETE');
        return kirimError(res, 405, `Method ${req.method} tidak didukung pada endpoint ini`);
    }

    return kirimError(res, 404, 'Endpoint tidak ditemukan');
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
    try {
    await router(req, res);
    } catch (err) {
    if (err.statusCode) {
    return kirimError(res, err.statusCode, err.message);
    }
    console.error(err);
    kirimError(res, 500, 'Terjadi kesalahan pada server');
    }
});
server.listen(PORT, () => {
    console.log(`\nServer berjalan di http://localhost:${PORT}`);
});