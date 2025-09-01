const express = require('express');
const router = express.Router();

// Pastikan path ke controller dan middleware sudah benar
const { createPegawai, getAllPegawai, updatePegawai, deletePegawai } = require('../controllers/authController'); 
const { protect, isAdmin } = require('../middleware/authMiddleware');

// Rute untuk mendapatkan semua data pegawai
// Akan diakses melalui GET /api/admin/pegawai
router.get('/pegawai', protect, isAdmin, getAllPegawai);

// Rute untuk membuat akun pegawai baru
// Akan diakses melalui POST /api/admin/create-pegawai
router.post('/create-pegawai', protect, isAdmin, createPegawai);

// Rute untuk mengupdate pegawai
// Akan diakses melalui PUT /api/admin/pegawai/:id
router.put('/pegawai/:id', protect, isAdmin, updatePegawai);

// Rute untuk menghapus pegawai
// Akan diakses melalui DELETE /api/admin/pegawai/:id
router.delete('/pegawai/:id', protect, isAdmin, deletePegawai);

// Debug route untuk cek struktur tabel
router.get('/debug/table-structure', protect, isAdmin, async (req, res) => {
    try {
        const db = require('../db');
        const [pelangganStructure] = await db.promise().query('DESCRIBE pelanggan');
        const [usersStructure] = await db.promise().query('DESCRIBE users');
        
        res.json({
            pelanggan_table: pelangganStructure,
            users_table: usersStructure
        });
    } catch (error) {
        console.error('Error checking table structure:', error);
        res.status(500).json({ message: 'Error: ' + error.message });
    }
});

// Debug route untuk fix database structure
router.post('/debug/fix-database', protect, isAdmin, async (req, res) => {
    try {
        const db = require('../db');
        
        // Check if id_pegawai column exists
        try {
            await db.promise().query('SELECT id_pegawai FROM pelanggan LIMIT 1');
            console.log('Column id_pegawai already exists');
        } catch (error) {
            if (error.code === 'ER_BAD_FIELD_ERROR') {
                // Column doesn't exist, add it
                console.log('Adding id_pegawai column...');
                await db.promise().query('ALTER TABLE pelanggan ADD COLUMN id_pegawai INT');
                console.log('Column id_pegawai added successfully');
            } else {
                throw error;
            }
        }

        // Add foreign key constraint with CASCADE
        try {
            await db.promise().query('ALTER TABLE pelanggan DROP FOREIGN KEY IF EXISTS fk_pegawai');
            await db.promise().query('ALTER TABLE pelanggan ADD CONSTRAINT fk_pegawai FOREIGN KEY (id_pegawai) REFERENCES users(id) ON DELETE CASCADE');
            console.log('Foreign key constraint added with CASCADE');
        } catch (error) {
            console.log('Foreign key constraint error (might already exist):', error.message);
        }

        // Update pelanggan without id_pegawai to assign them to the first available pegawai
        const [firstPegawai] = await db.promise().query("SELECT id FROM users WHERE role = 'pegawai' LIMIT 1");
        if (firstPegawai.length > 0) {
            await db.promise().query('UPDATE pelanggan SET id_pegawai = ? WHERE id_pegawai IS NULL', [firstPegawai[0].id]);
            console.log('Updated pelanggan without id_pegawai');
        }

        // Get counts for verification
        const [pelangganTotal] = await db.promise().query('SELECT COUNT(*) as total FROM pelanggan');
        const [pelangganWithPegawai] = await db.promise().query('SELECT COUNT(*) as total FROM pelanggan WHERE id_pegawai IS NOT NULL');
        
        res.json({
            message: 'Database structure fixed successfully',
            pelanggan_total: pelangganTotal[0].total,
            pelanggan_with_pegawai: pelangganWithPegawai[0].total
        });
    } catch (error) {
        console.error('Error fixing database:', error);
        res.status(500).json({ message: 'Error: ' + error.message });
    }
});

module.exports = router;