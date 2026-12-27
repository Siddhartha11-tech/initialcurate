const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

let pool = null;
let storageMode = 'mysql'; // 'mysql' | 'json-fallback'

const FALLBACK_DIR = path.join(__dirname, '..', 'data');
const FALLBACK_FILE = path.join(FALLBACK_DIR, 'dev-store.json');

function loadFallbackStore() {
  if (!fs.existsSync(FALLBACK_DIR)) {
    fs.mkdirSync(FALLBACK_DIR, { recursive: true });
  }
  if (!fs.existsSync(FALLBACK_FILE)) {
    const initial = { nextUserId: 1, nextVendorId: 1, nextTokenId: 1, users: [], vendors: [], authTokens: [] };
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  return JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
}

function saveFallbackStore(store) {
  fs.writeFileSync(FALLBACK_FILE, JSON.stringify(store, null, 2), 'utf8');
}

async function seedDefaultAdmin() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@curate.com.np';
  const existing = await findUserByEmail(adminEmail);
  if (!existing) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin1234', 10);
    await createUser({
      fullName: 'Curate Admin',
      email: adminEmail,
      passwordHash,
      role: 'admin',
      isVerified: true
    });
  }
}

async function initDatabase() {
  const host = process.env.DB_HOST || 'localhost';
  const port = Number(process.env.DB_PORT || 3306);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const dbName = process.env.DB_NAME || 'curate_db';

  try {
    const bootstrapConn = await mysql.createConnection({ host, port, user, password });
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await bootstrapConn.end();

    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database: dbName,
      waitForConnections: true,
      connectionLimit: 10
    });

    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(100) NOT NULL,
        email VARCHAR(254) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('customer', 'vendor', 'admin') NOT NULL DEFAULT 'customer',
        is_verified TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS vendors (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL UNIQUE,
        contact_person VARCHAR(100) NOT NULL,
        business_name VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        address VARCHAR(200) NOT NULL,
        description VARCHAR(500) NOT NULL,
        status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_vendors_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS auth_tokens (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNSIGNED NOT NULL,
        token_hash VARCHAR(64) NOT NULL,
        type ENUM('verify_email', 'reset_password') NOT NULL,
        expires_at DATETIME NOT NULL,
        used_at DATETIME DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_token_lookup (token_hash, type),
        CONSTRAINT fk_tokens_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB
    `);

    storageMode = 'mysql';
    console.log(`[DB] Connected to MySQL database "${dbName}" at ${host}:${port}`);
  } catch (err) {
    storageMode = 'json-fallback';
    loadFallbackStore();
    console.warn(
      `[DB] MySQL not reachable at ${host}:${port} (${err.code || err.message}). ` +
        `Using local development store (${FALLBACK_FILE}) until MySQL is running.`
    );
  }

  await seedDefaultAdmin();
}

function getStorageMode() {
  return storageMode;
}

function formatUserRow(row, vendorRow) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    isVerified: Boolean(row.is_verified),
    createdAt: row.created_at,
    vendor: vendorRow
      ? {
          id: vendorRow.id,
          contactPerson: vendorRow.contact_person,
          businessName: vendorRow.business_name,
          phone: vendorRow.phone,
          address: vendorRow.address,
          description: vendorRow.description,
          status: vendorRow.status
        }
      : null
  };
}

async function findUserByEmail(email) {
  const cleanEmail = String(email || '').toLowerCase().trim();
  if (storageMode === 'mysql') {
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
    if (!rows.length) return null;
    const userRow = rows[0];
    let vendorRow = null;
    if (userRow.role === 'vendor') {
      const [vRows] = await pool.execute('SELECT * FROM vendors WHERE user_id = ? LIMIT 1', [
        userRow.id
      ]);
      vendorRow = vRows[0] || null;
    }
    return formatUserRow(userRow, vendorRow);
  }

  const store = loadFallbackStore();
  const userRow = store.users.find((u) => u.email === cleanEmail);
  if (!userRow) return null;
  const vendorRow = store.vendors.find((v) => v.user_id === userRow.id) || null;
  return formatUserRow(userRow, vendorRow);
}

async function findUserById(id) {
  const numId = Number(id);
  if (storageMode === 'mysql') {
    const [rows] = await pool.execute('SELECT * FROM users WHERE id = ? LIMIT 1', [numId]);
    if (!rows.length) return null;
    const userRow = rows[0];
    let vendorRow = null;
    if (userRow.role === 'vendor') {
      const [vRows] = await pool.execute('SELECT * FROM vendors WHERE user_id = ? LIMIT 1', [
        userRow.id
      ]);
      vendorRow = vRows[0] || null;
    }
    return formatUserRow(userRow, vendorRow);
  }

  const store = loadFallbackStore();
  const userRow = store.users.find((u) => u.id === numId);
  if (!userRow) return null;
  const vendorRow = store.vendors.find((v) => v.user_id === userRow.id) || null;
  return formatUserRow(userRow, vendorRow);
}

async function createUser({ fullName, email, passwordHash, role, isVerified = false, vendor = null }) {
  const cleanEmail = email.toLowerCase().trim();
  if (storageMode === 'mysql') {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [res] = await conn.execute(
        'INSERT INTO users (full_name, email, password_hash, role, is_verified) VALUES (?, ?, ?, ?, ?)',
        [fullName, cleanEmail, passwordHash, role, isVerified ? 1 : 0]
      );
      const userId = res.insertId;

      if (role === 'vendor' && vendor) {
        await conn.execute(
          `INSERT INTO vendors (user_id, contact_person, business_name, phone, address, description, status)
           VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
          [
            userId,
            vendor.contactPerson,
            vendor.businessName,
            vendor.phone,
            vendor.address,
            vendor.description
          ]
        );
      }

      await conn.commit();
      return findUserById(userId);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  const store = loadFallbackStore();
  const now = new Date().toISOString();
  const userId = store.nextUserId++;
  store.users.push({
    id: userId,
    full_name: fullName,
    email: cleanEmail,
    password_hash: passwordHash,
    role,
    is_verified: isVerified ? 1 : 0,
    created_at: now
  });

  if (role === 'vendor' && vendor) {
    store.vendors.push({
      id: store.nextVendorId++,
      user_id: userId,
      contact_person: vendor.contactPerson,
      business_name: vendor.businessName,
      phone: vendor.phone,
      address: vendor.address,
      description: vendor.description,
      status: 'pending',
      created_at: now
    });
  }

  saveFallbackStore(store);
  return findUserById(userId);
}

async function markUserVerified(userId) {
  const numId = Number(userId);
  if (storageMode === 'mysql') {
    await pool.execute('UPDATE users SET is_verified = 1 WHERE id = ?', [numId]);
    return;
  }
  const store = loadFallbackStore();
  const u = store.users.find((item) => item.id === numId);
  if (u) {
    u.is_verified = 1;
    saveFallbackStore(store);
  }
}

async function updateUserPassword(userId, newPasswordHash) {
  const numId = Number(userId);
  if (storageMode === 'mysql') {
    await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [newPasswordHash, numId]);
    return;
  }
  const store = loadFallbackStore();
  const u = store.users.find((item) => item.id === numId);
  if (u) {
    u.password_hash = newPasswordHash;
    saveFallbackStore(store);
  }
}

async function createAuthToken({ userId, tokenHash, type, expiresAt }) {
  const numId = Number(userId);
  if (storageMode === 'mysql') {
    // Invalidate older unused tokens of the same type for this user
    await pool.execute(
      'UPDATE auth_tokens SET used_at = NOW() WHERE user_id = ? AND type = ? AND used_at IS NULL',
      [numId, type]
    );
    await pool.execute(
      'INSERT INTO auth_tokens (user_id, token_hash, type, expires_at) VALUES (?, ?, ?, ?)',
      [numId, tokenHash, type, expiresAt]
    );
    return;
  }

  const store = loadFallbackStore();
  const nowIso = new Date().toISOString();
  store.authTokens.forEach((t) => {
    if (t.user_id === numId && t.type === type && !t.used_at) {
      t.used_at = nowIso;
    }
  });
  store.authTokens.push({
    id: store.nextTokenId++,
    user_id: numId,
    token_hash: tokenHash,
    type,
    expires_at: expiresAt.toISOString(),
    used_at: null,
    created_at: nowIso
  });
  saveFallbackStore(store);
}

async function consumeAuthToken({ tokenHash, type }) {
  if (storageMode === 'mysql') {
    const [rows] = await pool.execute(
      `SELECT * FROM auth_tokens
       WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > NOW()
       LIMIT 1`,
      [tokenHash, type]
    );
    if (!rows.length) return null;
    const tokenRow = rows[0];
    await pool.execute('UPDATE auth_tokens SET used_at = NOW() WHERE id = ?', [tokenRow.id]);
    return tokenRow.user_id;
  }

  const store = loadFallbackStore();
  const now = Date.now();
  const tokenRow = store.authTokens.find(
    (t) =>
      t.token_hash === tokenHash &&
      t.type === type &&
      !t.used_at &&
      new Date(t.expires_at).getTime() > now
  );
  if (!tokenRow) return null;
  tokenRow.used_at = new Date().toISOString();
  saveFallbackStore(store);
  return tokenRow.user_id;
}

module.exports = {
  initDatabase,
  getStorageMode,
  findUserByEmail,
  findUserById,
  createUser,
  markUserVerified,
  updateUserPassword,
  createAuthToken,
  consumeAuthToken
};
