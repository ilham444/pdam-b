-- Script untuk memastikan kolom id_pegawai ada dan data konsisten

-- 1. Cek apakah kolom id_pegawai sudah ada, jika belum tambahkan
ALTER TABLE pelanggan ADD COLUMN IF NOT EXISTS id_pegawai INT;

-- 2. Hapus constraint lama jika ada (untuk menghindari error duplikasi)
ALTER TABLE pelanggan DROP FOREIGN KEY IF EXISTS fk_pegawai;

-- 3. Tambahkan constraint foreign key
ALTER TABLE pelanggan ADD CONSTRAINT fk_pegawai FOREIGN KEY (id_pegawai) REFERENCES users(id) ON DELETE CASCADE;

-- 4. Update semua pelanggan yang belum memiliki id_pegawai
-- Ambil ID pegawai pertama yang ada untuk di-assign ke pelanggan yang belum memiliki pegawai
UPDATE pelanggan 
SET id_pegawai = (
    SELECT id 
    FROM users 
    WHERE role = 'pegawai' 
    LIMIT 1
) 
WHERE id_pegawai IS NULL;

-- 5. Cek hasil
SELECT 'Pelanggan total:' as info, COUNT(*) as total FROM pelanggan;
SELECT 'Pegawai total:' as info, COUNT(*) as total FROM users WHERE role = 'pegawai';
SELECT 'Pelanggan dengan pegawai:' as info, COUNT(*) as total FROM pelanggan WHERE id_pegawai IS NOT NULL;
