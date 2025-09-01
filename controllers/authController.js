const db = require('../db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// --- LOGIN ---
exports.login = async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ message: 'Email dan password wajib diisi' });
    }

    try {
        const [rows] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const user = rows[0];
        const isPasswordMatch = await bcrypt.compare(password, user.password);
        if (!isPasswordMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        );

        res.json({
            message: 'Login successful',
            token,
            user: { id: user.id, email: user.email, role: user.role }
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error' });
    }
};

// --- GET AUTH USER ---
exports.getAuthenticatedUser = async (req, res) => {
    try {
        const [rows] = await db.promise().query(
            'SELECT id, nama, email, role FROM users WHERE id = ?',
            [req.user.id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
};

// --- ADMIN: CREATE PEGAWAI ---
exports.createPegawai = async (req, res) => {
    const { nama, email, password } = req.body;

    if (!nama || !email || !password) {
        return res.status(400).json({ message: 'Nama, email, dan password wajib diisi' });
    }

    try {
        const [existingUser] = await db.promise().query('SELECT email FROM users WHERE email = ?', [email]);
        if (existingUser.length > 0) {
            return res.status(409).json({ message: 'Email sudah digunakan' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await db.promise().query(
            'INSERT INTO users (nama, email, password, role) VALUES (?, ?, ?, ?)',
            [nama, email, hashedPassword, 'pegawai']
        );

        res.status(201).json({ message: 'Akun pegawai berhasil dibuat' });
    } catch (error) {
        console.error("Error creating pegawai:", error);
        res.status(500).json({ message: 'Server error' });
    }
};

// --- ADMIN: GET ALL PEGAWAI ---
exports.getAllPegawai = async (req, res) => {
    try {
        // First, get all pegawai
        const [pegawaiList] = await db.promise().query(
            "SELECT id, nama, email, role FROM users WHERE role = 'pegawai' ORDER BY nama"
        );
        
        // Then for each pegawai, count their pelanggan
        const pegawaiWithCount = await Promise.all(
            pegawaiList.map(async (pegawai) => {
                try {
                    // Check if id_pegawai column exists in pelanggan table
                    const [countResult] = await db.promise().query(
                        'SELECT COUNT(*) as count FROM pelanggan WHERE id_pegawai = ?',
                        [pegawai.id]
                    );
                    return {
                        ...pegawai,
                        jumlah_pelanggan: countResult[0].count
                    };
                } catch (error) {
                    console.error(`Error counting pelanggan for pegawai ${pegawai.id}:`, error.message);
                    // If column doesn't exist, return 0
                    return {
                        ...pegawai,
                        jumlah_pelanggan: 0
                    };
                }
            })
        );
        
        res.status(200).json(pegawaiWithCount);
    } catch (error) {
        console.error("Error fetching pegawai:", error);
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};

// --- ADMIN: UPDATE PEGAWAI ---
exports.updatePegawai = async (req, res) => {
    const { id } = req.params;
    const { nama, email, password } = req.body;

    if (!nama || !email) {
        return res.status(400).json({ message: 'Nama dan email wajib diisi' });
    }

    try {
        // Check if email is already used by another user
        const [existingUser] = await db.promise().query(
            'SELECT id FROM users WHERE email = ? AND id != ?', 
            [email, id]
        );
        if (existingUser.length > 0) {
            return res.status(409).json({ message: 'Email sudah digunakan oleh pegawai lain' });
        }

        // Check if user exists and is a pegawai
        const [userCheck] = await db.promise().query(
            'SELECT id FROM users WHERE id = ? AND role = ?',
            [id, 'pegawai']
        );
        if (userCheck.length === 0) {
            return res.status(404).json({ message: 'Pegawai tidak ditemukan' });
        }

        // Update user data
        let updateQuery = 'UPDATE users SET nama = ?, email = ? WHERE id = ?';
        let queryParams = [nama, email, id];

        // If password is provided, hash it and include in update
        if (password && password.trim() !== '') {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            updateQuery = 'UPDATE users SET nama = ?, email = ?, password = ? WHERE id = ?';
            queryParams = [nama, email, hashedPassword, id];
        }

        await db.promise().query(updateQuery, queryParams);

        res.status(200).json({ message: 'Data pegawai berhasil diperbarui' });
    } catch (error) {
        console.error("Error updating pegawai:", error);
        res.status(500).json({ message: 'Server error' });
    }
};

// --- ADMIN: DELETE PEGAWAI ---
exports.deletePegawai = async (req, res) => {
    const { id } = req.params;
    console.log('Delete pegawai request received for ID:', id);

    try {
        // Check if user exists and is a pegawai
        const [userCheck] = await db.promise().query(
            'SELECT id, nama FROM users WHERE id = ? AND role = ?',
            [id, 'pegawai']
        );
        console.log('User check result:', userCheck);
        
        if (userCheck.length === 0) {
            return res.status(404).json({ message: 'Pegawai tidak ditemukan' });
        }

        // Check how many pelanggan are associated with this pegawai
        let pelangganCount = 0;
        try {
            const [pelangganCheck] = await db.promise().query(
                'SELECT COUNT(*) as count FROM pelanggan WHERE id_pegawai = ?',
                [id]
            );
            pelangganCount = pelangganCheck[0].count;
            console.log('Pelanggan count:', pelangganCount);
        } catch (pelangganError) {
            console.log('Error checking pelanggan count (column might not exist):', pelangganError.message);
            // Continue without cascade delete if column doesn't exist
        }

        // Method 1: Try CASCADE delete using foreign key constraint
        try {
            console.log('Attempting CASCADE delete via foreign key...');
            const [pegawaiDeleteResult] = await db.promise().query('DELETE FROM users WHERE id = ?', [id]);
            console.log('Pegawai delete result:', pegawaiDeleteResult);

            if (pegawaiDeleteResult.affectedRows === 0) {
                return res.status(404).json({ message: 'Pegawai tidak dapat dihapus' });
            }

            const message = pelangganCount > 0 
                ? `Pegawai "${userCheck[0].nama}" dan ${pelangganCount} pelanggan terkait berhasil dihapus (CASCADE)`
                : `Pegawai "${userCheck[0].nama}" berhasil dihapus`;

            res.status(200).json({ message });
            return;
        } catch (cascadeError) {
            console.log('CASCADE delete failed, trying manual delete:', cascadeError.message);
        }

        // Method 2: Manual cascade delete if foreign key CASCADE doesn't work
        if (pelangganCount > 0) {
            try {
                console.log('Manually deleting pelanggan...');
                const [deleteResult] = await db.promise().query('DELETE FROM pelanggan WHERE id_pegawai = ?', [id]);
                console.log('Manual pelanggan delete result:', deleteResult);
            } catch (deleteError) {
                console.error('Error manually deleting pelanggan:', deleteError);
                // Continue to delete pegawai even if pelanggan delete fails
            }
        }

        // Finally delete the pegawai
        console.log('Deleting pegawai...');
        const [pegawaiDeleteResult] = await db.promise().query('DELETE FROM users WHERE id = ?', [id]);
        console.log('Final pegawai delete result:', pegawaiDeleteResult);

        if (pegawaiDeleteResult.affectedRows === 0) {
            return res.status(404).json({ message: 'Pegawai tidak dapat dihapus' });
        }

        const message = pelangganCount > 0 
            ? `Pegawai "${userCheck[0].nama}" dan ${pelangganCount} pelanggan terkait berhasil dihapus`
            : `Pegawai "${userCheck[0].nama}" berhasil dihapus`;

        res.status(200).json({ message });
    } catch (error) {
        console.error("Error deleting pegawai:", error);
        res.status(500).json({ message: 'Server error: ' + error.message });
    }
};
