// hashPassword.js
const bcrypt = require('bcryptjs');

const passwordToHash = 'admin123'; // <-- GANTI DENGAN PASSWORD YANG ANDA INGINKAN
const saltRounds = 10;

bcrypt.hash(passwordToHash, saltRounds, function(err, hash) {
    if (err) {
        console.error("Error hashing password:", err);
        return;
    }
    console.log("Password Anda:", passwordToHash);
    console.log("BCrypt Hash (salin ini ke database):");
    console.log(hash);
});