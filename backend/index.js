const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 5000;
const jwtSecret = process.env.JWT_SECRET || 'meisdesk-dev-secret-change-me';
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d';
const projectStatuses = new Set(['To Do', 'In Progress', 'Done']);

app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'meisdesk_db',
    waitForConnections: true,
    connectionLimit: 10,
});

pool.getConnection()
    .then((connection) => {
        connection.release();
        console.log('Database connected successfully!');
    })
    .catch((err) => console.error('Database connection failed:', err.message));

const publicUser = (user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
});

const signToken = (user) => jwt.sign(publicUser(user), jwtSecret, { expiresIn: jwtExpiresIn });

const sendAuthResponse = (res, user) => {
    res.json({
        user: publicUser(user),
        token: signToken(user),
    });
};

const isBlank = (value) => typeof value !== 'string' || value.trim() === '';

const authRequired = async (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Authentication required' });
    }

    try {
        const payload = jwt.verify(token, jwtSecret);
        const [rows] = await pool.query('SELECT id, name, email FROM users WHERE id = ?', [payload.id]);

        if (rows.length === 0) {
            return res.status(401).json({ error: 'Invalid session' });
        }

        req.user = rows[0];
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Invalid or expired token' });
    }
};

const validateDeadline = (deadline) => {
    if (deadline === undefined || deadline === null || deadline === '') {
        return null;
    }

    if (typeof deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
        return undefined;
    }

    return deadline;
};

const getProjectForUser = async (projectId, userId) => {
    const [rows] = await pool.query(
        `SELECT
            p.id,
            p.client_id,
            p.title,
            p.status,
            DATE_FORMAT(p.deadline, '%Y-%m-%d') AS deadline,
            c.name AS client_name
        FROM projects p
        INNER JOIN clients c ON p.client_id = c.id
        WHERE p.id = ? AND c.user_id = ?`,
        [projectId, userId]
    );

    return rows[0];
};

const clientBelongsToUser = async (clientId, userId) => {
    const [rows] = await pool.query(
        'SELECT id FROM clients WHERE id = ? AND user_id = ?',
        [clientId, userId]
    );

    return rows.length > 0;
};

app.get('/api/health', (req, res) => {
    res.json({ ok: true });
});

// ==========================================
// AUTH
// ==========================================

app.post('/api/auth/register', async (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (isBlank(name) || isBlank(email) || isBlank(password)) {
        return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    if (name.length > 100 || email.length > 100) {
        return res.status(400).json({ error: 'Name and email must be 100 characters or less' });
    }

    if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    try {
        const passwordHash = await bcrypt.hash(password, 10);
        const [result] = await pool.query(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            [name, email, passwordHash]
        );

        sendAuthResponse(res.status(201), { id: result.insertId, name, email });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Email is already registered' });
        }

        res.status(500).json({ error: err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (isBlank(email) || isBlank(password)) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const [rows] = await pool.query(
            'SELECT id, name, email, password FROM users WHERE email = ?',
            [email]
        );

        if (rows.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const user = rows[0];
        const passwordMatches = await bcrypt.compare(password, user.password);

        if (!passwordMatches) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        sendAuthResponse(res, user);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/auth/me', authRequired, (req, res) => {
    res.json({ user: publicUser(req.user) });
});

// ==========================================
// CLIENTS
// ==========================================

app.get('/api/clients', authRequired, async (req, res) => {
    try {
        const [rows] = await pool.query(
            'SELECT id, name, email, company, user_id FROM clients WHERE user_id = ? ORDER BY id DESC',
            [req.user.id]
        );

        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/clients', authRequired, async (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : null;
    const company = typeof req.body.company === 'string' ? req.body.company.trim() : null;

    if (isBlank(name)) {
        return res.status(400).json({ error: 'Client name is required' });
    }

    try {
        const [result] = await pool.query(
            'INSERT INTO clients (name, email, company, user_id) VALUES (?, ?, ?, ?)',
            [name, email || null, company || null, req.user.id]
        );

        res.status(201).json({
            id: result.insertId,
            name,
            email: email || null,
            company: company || null,
            user_id: req.user.id,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/clients/:id', authRequired, async (req, res) => {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : null;
    const company = typeof req.body.company === 'string' ? req.body.company.trim() : null;

    if (isBlank(name)) {
        return res.status(400).json({ error: 'Client name is required' });
    }

    try {
        const [result] = await pool.query(
            'UPDATE clients SET name = ?, email = ?, company = ? WHERE id = ? AND user_id = ?',
            [name, email || null, company || null, req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Client not found' });
        }

        res.json({
            id: Number(req.params.id),
            name,
            email: email || null,
            company: company || null,
            user_id: req.user.id,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/clients/:id', authRequired, async (req, res) => {
    try {
        const [result] = await pool.query(
            'DELETE FROM clients WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Client not found' });
        }

        res.json({ message: 'Client deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// PROJECTS
// ==========================================

app.get('/api/projects', authRequired, async (req, res) => {
    try {
        const [rows] = await pool.query(
            `SELECT
                p.id,
                p.client_id,
                p.title,
                p.status,
                DATE_FORMAT(p.deadline, '%Y-%m-%d') AS deadline,
                c.name AS client_name
            FROM projects p
            INNER JOIN clients c ON p.client_id = c.id
            WHERE c.user_id = ?
            ORDER BY p.deadline IS NULL, p.deadline ASC, p.id DESC`,
            [req.user.id]
        );

        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/projects/:id', authRequired, async (req, res) => {
    try {
        const project = await getProjectForUser(req.params.id, req.user.id);

        if (!project) {
            return res.status(404).json({ error: 'Project not found' });
        }

        res.json(project);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/projects', authRequired, async (req, res) => {
    const clientId = Number(req.body.client_id);
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const status = req.body.status || 'To Do';
    const deadline = validateDeadline(req.body.deadline);

    if (!Number.isInteger(clientId) || clientId <= 0) {
        return res.status(400).json({ error: 'A valid client is required' });
    }

    if (isBlank(title)) {
        return res.status(400).json({ error: 'Project title is required' });
    }

    if (!projectStatuses.has(status)) {
        return res.status(400).json({ error: 'Invalid project status' });
    }

    if (deadline === undefined) {
        return res.status(400).json({ error: 'Deadline must use YYYY-MM-DD format' });
    }

    try {
        const ownsClient = await clientBelongsToUser(clientId, req.user.id);

        if (!ownsClient) {
            return res.status(404).json({ error: 'Client not found' });
        }

        const [result] = await pool.query(
            'INSERT INTO projects (client_id, title, status, deadline) VALUES (?, ?, ?, ?)',
            [clientId, title, status, deadline]
        );
        const project = await getProjectForUser(result.insertId, req.user.id);

        res.status(201).json(project);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/api/projects/:id', authRequired, async (req, res) => {
    try {
        const existingProject = await getProjectForUser(req.params.id, req.user.id);

        if (!existingProject) {
            return res.status(404).json({ error: 'Project not found' });
        }

        const nextClientId = req.body.client_id === undefined
            ? existingProject.client_id
            : Number(req.body.client_id);
        const nextTitle = req.body.title === undefined
            ? existingProject.title
            : String(req.body.title).trim();
        const nextStatus = req.body.status === undefined
            ? existingProject.status
            : req.body.status;
        const nextDeadline = req.body.deadline === undefined
            ? existingProject.deadline
            : validateDeadline(req.body.deadline);

        if (!Number.isInteger(nextClientId) || nextClientId <= 0) {
            return res.status(400).json({ error: 'A valid client is required' });
        }

        if (isBlank(nextTitle)) {
            return res.status(400).json({ error: 'Project title is required' });
        }

        if (!projectStatuses.has(nextStatus)) {
            return res.status(400).json({ error: 'Invalid project status' });
        }

        if (nextDeadline === undefined) {
            return res.status(400).json({ error: 'Deadline must use YYYY-MM-DD format' });
        }

        const ownsClient = await clientBelongsToUser(nextClientId, req.user.id);

        if (!ownsClient) {
            return res.status(404).json({ error: 'Client not found' });
        }

        await pool.query(
            'UPDATE projects SET client_id = ?, title = ?, status = ?, deadline = ? WHERE id = ?',
            [nextClientId, nextTitle, nextStatus, nextDeadline, req.params.id]
        );

        const project = await getProjectForUser(req.params.id, req.user.id);
        res.json(project);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/projects/:id', authRequired, async (req, res) => {
    try {
        const [result] = await pool.query(
            `DELETE p
            FROM projects p
            INNER JOIN clients c ON p.client_id = c.id
            WHERE p.id = ? AND c.user_id = ?`,
            [req.params.id, req.user.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Project not found' });
        }

        res.json({ message: 'Project deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(port, () => {
    console.log(`Backend server is running on http://localhost:${port}`);
});
