const db = require('../db');

exports.getDashboardStats = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        
        let totalQuery, terbaruQuery;
        let queryParams = [];
        
        // Filter berdasarkan role: admin bisa melihat semua data, pegawai hanya melihat data miliknya
        if (userRole === 'admin') {
            totalQuery = 'SELECT COUNT(*) as total FROM pelanggan';
            terbaruQuery = 'SELECT id, id_pelanggan, nama_pelanggan, alamat FROM pelanggan ORDER BY tanggal_pemasangan DESC LIMIT 5';
        } else {
            totalQuery = 'SELECT COUNT(*) as total FROM pelanggan WHERE id_pegawai = ?';
            terbaruQuery = 'SELECT id, id_pelanggan, nama_pelanggan, alamat FROM pelanggan WHERE id_pegawai = ? ORDER BY tanggal_pemasangan DESC LIMIT 5';
            queryParams = [userId];
        }
        
        const [totalResult] = await db.promise().query(totalQuery, queryParams);
        const [terbaruResult] = await db.promise().query(terbaruQuery, queryParams);

        // Hitung jumlah pelanggan aktif dan tidak aktif
        let aktifQuery, tidakAktifQuery;
        
        if (userRole === 'admin') {
            aktifQuery = "SELECT COUNT(*) as total FROM pelanggan WHERE status = 'Aktif'";
            tidakAktifQuery = "SELECT COUNT(*) as total FROM pelanggan WHERE status = 'Tidak Aktif' OR status IS NULL";
        } else {
            aktifQuery = "SELECT COUNT(*) as total FROM pelanggan WHERE status = 'Aktif' AND id_pegawai = ?";
            tidakAktifQuery = "SELECT COUNT(*) as total FROM pelanggan WHERE (status = 'Tidak Aktif' OR status IS NULL) AND id_pegawai = ?";
        }
        
        const [aktifResult] = await db.promise().query(aktifQuery, queryParams);
        const [tidakAktifResult] = await db.promise().query(tidakAktifQuery, queryParams);
        
        const stats = {
            totalPelanggan: totalResult[0].total || 0,
            pelangganAktif: aktifResult[0].total || 0,
            pelangganTidakAktif: tidakAktifResult[0].total || 0,
            pelangganTerbaru: terbaruResult,
        };

        res.status(200).json(stats);

    } catch (error) {
        console.error("Error saat mengambil statistik dashboard:", error);
        res.status(500).json({ message: "Terjadi error di server saat mengambil statistik" });
    }
};