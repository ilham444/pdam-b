-- Script untuk menambahkan kolom id_pegawai pada tabel pelanggan
ALTER TABLE pelanggan ADD COLUMN id_pegawai INT;
ALTER TABLE pelanggan ADD CONSTRAINT fk_pegawai FOREIGN KEY (id_pegawai) REFERENCES users(id);

-- Catatan: Jalankan script ini di phpMyAdmin atau MySQL client