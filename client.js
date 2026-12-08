// serverBuku.js sudah harus jalan sebelum run file ini!

const readline = require('readline/promises');
const { stdin, stdout } = require('process');
const { loadEnv } = require('./utils/env');

loadEnv();

const PORT = Number(process.env.PORT) || 3000;
const BASE_URL = `http://localhost:${PORT}`;
const API_KEY = process.env.API_KEY;
if (!API_KEY) {
    console.log('Error: API_KEY belum diisi di file .env');
    process.exit(1);
}

let token = '';
let roleAktif = '';

function buatHeader() {
    const header = {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY
    };
    if (token) {
        header['Authorization'] = `Bearer ${token}`;
    }
    return header;
}

async function jalankanClient() {
    const rl = readline.createInterface({ input: stdin, output: stdout });
    const tanya = async (teks) => (await rl.question(teks)).trim();

    let jalan = true;
    while (jalan) {
        console.log('\n=== CLIENT CONSOLE | SIBUK-FATEK API ===');
        console.log('Status Login:', token ? `Aktif (Role: ${roleAktif})` : 'Belum login');
        console.log('\n1. Login (POST /v2/login)');
        console.log('2. Lihat daftar buku (GET /v2/buku)');
        console.log('3. Detail buku (GET /v2/buku/:id)');
        console.log('4. Tambah buku (POST /v2/buku)');
        console.log('5. Ubah stok buku (PUT /v2/buku/:id)');
        console.log('6. Hapus buku (DELETE /v2/buku/:id)');
        console.log('7. Lihat peminjaman (GET /v2/peminjaman)');
        console.log('8. Tambah peminjaman (POST /v2/peminjaman)');
        console.log('9. Cek endpoint lama (GET /v1/buku)');
        console.log('10. Jalankan query GraphQL (POST /graphql)');
        console.log('11. Logout');
        console.log('0. Keluar');

        const pilihan = await tanya('\nPilih menu: ');

        try {
            if (pilihan === '1') {
                const username = await tanya('Username: ');
                const password = await tanya('Password: ');

                const respons = await fetch(`${BASE_URL}/v2/login`, {
                    method: 'POST',
                    headers: buatHeader(),
                    body: JSON.stringify({ username, password })
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', data);

                if (respons.status === 200) {
                    token = data.token;
                    roleAktif = data.role;
                }

            } else if (pilihan === '2') {
                const respons = await fetch(`${BASE_URL}/v2/buku`, {
                    headers: buatHeader()
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', JSON.stringify(data, null, 2));

            } else if (pilihan === '3') {
                const id = await tanya('Masukkan ID buku: ');
                const respons = await fetch(`${BASE_URL}/v2/buku/${id}`, {
                    headers: buatHeader()
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', JSON.stringify(data, null, 2));

            } else if (pilihan === '4') {
                const judul = await tanya('Judul buku: ');
                const penerbit = await tanya('Penerbit: ');
                const stok = Number(await tanya('Stok: '));
                const kategori = await tanya('Kategori: ');

                const respons = await fetch(`${BASE_URL}/v2/buku`, {
                    method: 'POST',
                    headers: buatHeader(),
                    body: JSON.stringify({ judul, penerbit, stok, kategori })
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', data);

            } else if (pilihan === '5') {
                const id = await tanya('ID buku yang diubah: ');
                const judul = await tanya('Judul baru: ');
                const penerbit = await tanya('Penerbit baru: ');
                const stok = Number(await tanya('Stok baru: '));
                const kategori = await tanya('Kategori baru: ');

                const respons = await fetch(`${BASE_URL}/v2/buku/${id}`, {
                    method: 'PUT',
                    headers: buatHeader(),
                    body: JSON.stringify({ judul, penerbit, stok, kategori })
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', data);

            } else if (pilihan === '6') {
                const id = await tanya('ID buku yang dihapus: ');
                const respons = await fetch(`${BASE_URL}/v2/buku/${id}`, {
                    method: 'DELETE',
                    headers: buatHeader()
                });
                console.log('Status:', respons.status);
                if (respons.status !== 204) {
                    const data = await respons.json();
                    console.log('Hasil:', data);
                }

            } else if (pilihan === '7') {
                const respons = await fetch(`${BASE_URL}/v2/peminjaman`, {
                    headers: buatHeader()
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', JSON.stringify(data, null, 2));

            } else if (pilihan === '8') {
                const buku_id = Number(await tanya('ID buku: '));
                const nama_peminjam = await tanya('Nama peminjam: ');
                const stambuk = await tanya('Stambuk / NIM: ');
                const tanggal_pinjam = await tanya('Tanggal pinjam (YYYY-MM-DD): ');
                const tanggal_kembali = await tanya('Tanggal kembali (YYYY-MM-DD): ');

                const respons = await fetch(`${BASE_URL}/v2/peminjaman`, {
                    method: 'POST',
                    headers: buatHeader(),
                    body: JSON.stringify({ buku_id, nama_peminjam, stambuk, tanggal_pinjam, tanggal_kembali })
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', JSON.stringify(data, null, 2));

            } else if (pilihan === '9') {
                const respons = await fetch(`${BASE_URL}/v1/buku`, {
                    headers: buatHeader()
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Header Sunset:', respons.headers.get('sunset'));
                console.log('Hasil:', data);

            } else if (pilihan === '10') {
                const query = `{
                    semuaBuku {
                        id
                        judul
                        stok
                        penerbit
                        kategori
                        riwayatPeminjaman {
                            nama_peminjam
                            tanggal_kembali
                            status
                        }
                    }
                }`;
                const respons = await fetch(`${BASE_URL}/graphql`, {
                    method: 'POST',
                    headers: buatHeader(),
                    body: JSON.stringify({ query })
                });
                const data = await respons.json();
                console.log('Status:', respons.status);
                console.log('Hasil:', JSON.stringify(data, null, 2));

            } else if (pilihan === '11') {
                token = '';
                roleAktif = '';
                console.log('Token dihapus dari memori.');

            } else if (pilihan === '0') {
                jalan = false;
            } else {
                console.log('Menu tidak valid.');
            }
        } catch (error) {
            console.log('Gagal menghubungi server:', error.message);
        }
    }

    rl.close();
}

jalankanClient();