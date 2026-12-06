const { buildSchema, graphql } = require('graphql');
const fs = require('fs/promises');
const path = require('path');

const BUKU_PATH = path.join(__dirname, '..', 'data', 'buku.json');
const PEMINJAMAN_PATH = path.join(__dirname, '..', 'data', 'peminjaman.json');

const schema = buildSchema(`
  type Peminjaman {
    id: ID!
    buku_id: Int!
    nama_peminjam: String!
    stambuk: String!
    tanggal_pinjam: String!
    tanggal_kembali: String!
    status: String!
  }

  type Buku {
    id: ID!
    judul: String!
    penerbit: String!
    stok: Int!
    kategori: String!
    riwayatPeminjaman: [Peminjaman]
  }

  type Query {
    semuaBuku: [Buku]
    bukuById(id: ID!): Buku
    semuaPeminjaman: [Peminjaman]
  }

  type Mutation {
    tambahBuku(
      judul: String!
      penerbit: String!
      stok: Int!
      kategori: String!
    ): Buku
  }
`);

async function bacaJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf-8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

async function tulisJson(filePath, data) {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function validasiInputBuku({ judul, penerbit, stok, kategori }) {
  if (typeof judul !== 'string' || judul.trim().length === 0) {
    const err = new Error('Judul buku tidak boleh kosong');
    err.statusCode = 400;
    throw err;
  }

  if (typeof penerbit !== 'string' || penerbit.trim().length === 0) {
    const err = new Error('Penerbit buku tidak boleh kosong');
    err.statusCode = 400;
    throw err;
  }

  if (typeof kategori !== 'string' || kategori.trim().length === 0) {
    const err = new Error('Kategori buku tidak boleh kosong');
    err.statusCode = 400;
    throw err;
  }

  if (!Number.isInteger(stok) || stok < 0) {
    const err = new Error('Stok harus berupa bilangan bulat lebih besar atau sama dengan 0');
    err.statusCode = 400;
    throw err;
  }
}

function lampirkanRelasiPeminjaman(buku, daftarPeminjaman) {
  const bukuIdNum = Number(buku.id);
  const riwayat = daftarPeminjaman.filter((p) => Number(p.buku_id) === bukuIdNum);

  return {
    ...buku,
    id: String(buku.id),
    riwayatPeminjaman: riwayat.map((p) => ({
      ...p,
      id: String(p.id),
      buku_id: Number(p.buku_id),
    })),
  };
}

const rootValue = {
  semuaBuku: async () => {
    const [daftarBuku, daftarPeminjaman] = await Promise.all([
      bacaJson(BUKU_PATH),
      bacaJson(PEMINJAMAN_PATH),
    ]);

    return daftarBuku.map((buku) => lampirkanRelasiPeminjaman(buku, daftarPeminjaman));
  },

  bukuById: async ({ id }) => {
    const [daftarBuku, daftarPeminjaman] = await Promise.all([
      bacaJson(BUKU_PATH),
      bacaJson(PEMINJAMAN_PATH),
    ]);

    const ditemukan = daftarBuku.find((buku) => String(buku.id) === String(id));
    if (!ditemukan) {
      return null;
    }

    return lampirkanRelasiPeminjaman(ditemukan, daftarPeminjaman);
  },

  semuaPeminjaman: async () => {
    const daftarPeminjaman = await bacaJson(PEMINJAMAN_PATH);
    return daftarPeminjaman.map((p) => ({
      ...p,
      id: String(p.id),
      buku_id: Number(p.buku_id),
    }));
  },

  tambahBuku: async ({ judul, penerbit, stok, kategori }, context) => {
    const user = context && context.user;
    if (!user || user.role !== 'admin') {
      const err = new Error('Akses ditolak: hanya role admin yang dapat menambah buku');
      err.statusCode = 403;
      throw err;
    }

    validasiInputBuku({ judul, penerbit, stok, kategori });

    const daftarBuku = await bacaJson(BUKU_PATH);
    const maxId = daftarBuku.reduce((max, item) => {
      const numId = Number(item.id);
      return Number.isFinite(numId) && numId > max ? numId : max;
    }, 0);

    const bukuBaru = {
      id: maxId + 1,
      judul: judul.trim(),
      penerbit: penerbit.trim(),
      stok,
      kategori: kategori.trim(),
    };

    daftarBuku.push(bukuBaru);
    await tulisJson(BUKU_PATH, daftarBuku);

    return {
      ...bukuBaru,
      id: String(bukuBaru.id),
      riwayatPeminjaman: [],
    };
  },
};

async function jalankanGraphQL({ query, variables, user }) {
  return graphql({
    schema,
    source: query,
    rootValue,
    variableValues: variables || {},
    contextValue: { user },
  });
}

module.exports = {
  schema,
  rootValue,
  jalankanGraphQL,
};