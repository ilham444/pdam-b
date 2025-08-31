const db = require('../db');
const fs = require('fs');
const path = require('path');

const getBaseUrl = (req) => `${req.protocol}://${req.get('host')}`;

// --- Generate ID Pelanggan otomatis ---
const generatePelangganId = async () => {
    try {
        // Cek ID terakhir untuk mendapatkan nomor berikutnya
        const [rows] = await db.promise().query('SELECT id_pelanggan FROM pelanggan ORDER BY id DESC LIMIT 1');
        let nextNumber = 1;

        if (rows.length > 0) {
            const lastId = rows[0].id_pelanggan;
            const match = lastId.match(/pdam-(\d+)/);
            if (match && match[1]) {
                nextNumber = parseInt(match[1], 10) + 1;
            }
        }
        
        // Buat ID baru
        let newId = `pdam-${String(nextNumber).padStart(3, '0')}`;
        
        // Periksa apakah ID sudah ada di database
        let idExists = true;
        while (idExists) {
            const [checkResult] = await db.promise().query('SELECT COUNT(*) as count FROM pelanggan WHERE id_pelanggan = ?', [newId]);
            if (checkResult[0].count === 0) {
                idExists = false;
            } else {
                // Jika ID sudah ada, tambahkan nomor dan coba lagi
                nextNumber++;
                newId = `pdam-${String(nextNumber).padStart(3, '0')}`;
            }
        }
        
        return newId;
    } catch (error) {
        console.error('Error generating pelanggan ID:', error);
        throw error;
    }
};

// --- CREATE Pelanggan ---
exports.createPelanggan = async (req, res) => {
    const {
        nama_pelanggan, no_telpon, alamat, jumlah_jiwa,
        jenis_meter, tanggal_pemasangan, longitude, latitude,
        status // <-- PERBAIKAN 1: Ambil data 'status' dari request body
    } = req.body;

    if (!req.file) {
        return res.status(400).json({ message: 'Foto rumah is required.' });
    }

    try {
        if (!nama_pelanggan || !alamat) {
            return res.status(400).json({ message: 'Nama pelanggan dan alamat harus diisi.' });
        }

        const id_pelanggan = await generatePelangganId();
        const uploadsDir = path.join(__dirname, '../uploads');

        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }

        const foto_rumah_url = `${getBaseUrl(req)}/uploads/${req.file.filename}`;
        
        // Ambil id_pegawai dari user yang login
        const id_pegawai = req.user.id;
        
        // Tambahkan id_pegawai ke dalam query SQL dan values
        const sql = `INSERT INTO pelanggan (id_pelanggan, nama_pelanggan, no_telpon, alamat, jumlah_jiwa, jenis_meter, tanggal_pemasangan, longitude, latitude, status, foto_rumah_url, id_pegawai) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const values = [id_pelanggan, nama_pelanggan, no_telpon, alamat, jumlah_jiwa, jenis_meter, tanggal_pemasangan, longitude, latitude, status, foto_rumah_url, id_pegawai];

        const [result] = await db.promise().query(sql, values);
        res.status(201).json({
            message: 'Pelanggan created successfully',
            id: result.insertId,
            id_pelanggan
        });
    } catch (error) {
        console.error("DATABASE ERROR:", error);
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Data dengan ID tersebut sudah ada.' });
        }
        res.status(500).json({ message: 'Failed to create pelanggan', error: error.message });
    }
};

// --- READ Pelanggan ---
exports.getAllPelanggan = async (req, res) => {
    try {
        const { id_pelanggan } = req.query;
        const userId = req.user.id;
        const userRole = req.user.role;
        
        let sql, params = [];
        
        // Jika user adalah admin, tampilkan semua data
        if (userRole === 'admin') {
            if (id_pelanggan) {
                sql = 'SELECT * FROM pelanggan WHERE id_pelanggan = ?';
                params = [id_pelanggan];
            } else {
                sql = 'SELECT * FROM pelanggan ORDER BY created_at DESC';
            }
        } 
        // Jika user adalah pegawai, hanya tampilkan data pelanggan yang terkait dengan pegawai tersebut
        else {
            if (id_pelanggan) {
                sql = 'SELECT * FROM pelanggan WHERE id_pelanggan = ? AND id_pegawai = ?';
                params = [id_pelanggan, userId];
            } else {
                sql = 'SELECT * FROM pelanggan WHERE id_pegawai = ? ORDER BY created_at DESC';
                params = [userId];
            }
        }
        
        const [rows] = await db.promise().query(sql, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching pelanggan:', error);
        res.status(500).json({ message: 'Failed to fetch pelanggan' });
    }
};

exports.getPelangganById = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    
    try {
        let sql, params;
        
        // Jika user adalah admin, bisa melihat semua data
        if (userRole === 'admin') {
            sql = 'SELECT * FROM pelanggan WHERE id = ?';
            params = [id];
        } 
        // Jika user adalah pegawai, hanya bisa melihat data pelanggan yang terkait dengan pegawai tersebut
        else {
            sql = 'SELECT * FROM pelanggan WHERE id = ? AND id_pegawai = ?';
            params = [id, userId];
        }
        
        const [rows] = await db.promise().query(sql, params);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Pelanggan not found' });
        }
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch pelanggan' });
    }
};

// --- UPDATE Pelanggan ---
exports.updatePelanggan = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    const {
        id_pelanggan, nama_pelanggan, no_telpon, alamat, jumlah_jiwa,
        jenis_meter, tanggal_pemasangan, longitude, latitude,
        status
    } = req.body;

    try {
        // Verifikasi akses: admin bisa mengupdate semua data, pegawai hanya bisa mengupdate data pelanggannya sendiri
        let checkAccessQuery, checkAccessParams;
        
        if (userRole === 'admin') {
            checkAccessQuery = 'SELECT foto_rumah_url FROM pelanggan WHERE id = ?';
            checkAccessParams = [id];
        } else {
            checkAccessQuery = 'SELECT foto_rumah_url FROM pelanggan WHERE id = ? AND id_pegawai = ?';
            checkAccessParams = [id, userId];
        }
        
        const [oldData] = await db.promise().query(checkAccessQuery, checkAccessParams);
        if (oldData.length === 0) {
            return res.status(404).json({ message: 'Pelanggan not found or you do not have permission to update this data.' });
        }
        let foto_rumah_url = oldData[0].foto_rumah_url;

        if (req.file) {
            if (foto_rumah_url) {
                const oldFilename = path.basename(foto_rumah_url);
                const oldFilePath = path.join(__dirname, '..', 'uploads', oldFilename);
                if (fs.existsSync(oldFilePath)) {
                    fs.unlinkSync(oldFilePath);
                }
            }
            foto_rumah_url = `${getBaseUrl(req)}/uploads/${req.file.filename}`;
        }

        // Update data pelanggan
        const sql = `UPDATE pelanggan SET id_pelanggan=?, nama_pelanggan=?, no_telpon=?, alamat=?, jumlah_jiwa=?, jenis_meter=?, tanggal_pemasangan=?, longitude=?, latitude=?, status=?, foto_rumah_url=? WHERE id=?`;
        const values = [id_pelanggan, nama_pelanggan, no_telpon, alamat, jumlah_jiwa, jenis_meter, tanggal_pemasangan, longitude, latitude, status, foto_rumah_url, id];

        await db.promise().query(sql, values);
        res.json({ message: 'Pelanggan updated successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to update pelanggan', error: error.message });
    }
};

// --- DELETE Pelanggan ---
exports.deletePelanggan = async (req, res) => {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    
    try {
        // Verifikasi akses: admin bisa menghapus semua data, pegawai hanya bisa menghapus data pelanggannya sendiri
        let checkAccessQuery, checkAccessParams;
        
        if (userRole === 'admin') {
            checkAccessQuery = 'SELECT foto_rumah_url FROM pelanggan WHERE id = ?';
            checkAccessParams = [id];
        } else {
            checkAccessQuery = 'SELECT foto_rumah_url FROM pelanggan WHERE id = ? AND id_pegawai = ?';
            checkAccessParams = [id, userId];
        }
        
        const [rows] = await db.promise().query(checkAccessQuery, checkAccessParams);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Pelanggan not found or you do not have permission to delete this data.' });
        }
        
        if (rows[0].foto_rumah_url) {
            const filename = path.basename(rows[0].foto_rumah_url);
            const filePath = path.join(__dirname, '..', 'uploads', filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
        
        // Query DELETE dengan mempertimbangkan role
        let deleteQuery, deleteParams;
        
        if (userRole === 'admin') {
            deleteQuery = 'DELETE FROM pelanggan WHERE id = ?';
            deleteParams = [id];
        } else {
            deleteQuery = 'DELETE FROM pelanggan WHERE id = ? AND id_pegawai = ?';
            deleteParams = [id, userId];
        }
        
        await db.promise().query(deleteQuery, deleteParams);
        res.json({ message: 'Pelanggan deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to delete pelanggan', error: error.message });
    }
};

// --- GET Pelanggan by id_pelanggan --- (Fungsi ini sekarang digabung ke getAllPelanggan)
// Fungsi ini bisa dihapus jika tidak digunakan di route lain
exports.getPelangganByIdPelanggan = async (req, res) => {
    const { id_pelanggan } = req.query; 
    try {
        const [rows] = await db.promise().query('SELECT * FROM pelanggan WHERE id_pelanggan = ?', [id_pelanggan]);
        if (rows.length > 0) {
            res.json(rows); // Kembalikan sebagai array agar konsisten dengan frontend
        } else {
            res.status(404).json({ message: 'Pelanggan tidak ditemukan' });
        }
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};