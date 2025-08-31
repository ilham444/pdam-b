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
        const [pegawaiList] = await db.promise().query(
            "SELECT id, nama, email, role FROM users WHERE role = 'pegawai'"
        );
        res.status(200).json(pegawaiList);
    } catch (error) {
        console.error("Error fetching pegawai:", error);
        res.status(500).json({ message: 'Server error' });
    }
};
