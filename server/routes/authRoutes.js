const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const { sessions, getTokenFromRequest, getSessionFromRequest } = require('../utils/authSession');

const router = express.Router();

function isDbConnected() {
    return mongoose.connection.readyState === 1;
}

function normalizeEmail(email) {
    return String(email || '').trim().toLowerCase();
}

function hashPassword(password, salt) {
    return crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
}

function createPasswordDigest(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    return { salt, passwordHash };
}

function verifyPassword(password, salt, passwordHash) {
    const computedHash = hashPassword(password, salt);
    return crypto.timingSafeEqual(Buffer.from(computedHash, 'hex'), Buffer.from(passwordHash, 'hex'));
}

function createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { userId, createdAt: new Date() });
    return token;
}

function createResetToken() {
    return crypto.randomBytes(32).toString('hex');
}

function hashResetToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function requireDb(res) {
    if (isDbConnected()) {
        return true;
    }
    res.status(503).json({
        error: 'Authentication database is not connected. Set MONGO_URI in server/.env and restart the server.'
    });
    return false;
}

async function findUserByEmail(email) {
    return User.findOne({ email });
}

async function findUserById(id) {
    return User.findById(id);
}

router.post('/register', async (req, res) => {
    try {
        if (!requireDb(res)) {
            return;
        }

        const name = String(req.body.name || '').trim();
        const email = normalizeEmail(req.body.email);
        const password = String(req.body.password || '');

        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Name, email, and password are required' });
        }
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }

        const existingUser = await findUserByEmail(email);
        if (existingUser) {
            return res.status(409).json({ error: 'An account with this email already exists' });
        }

        const { salt, passwordHash } = createPasswordDigest(password);
        const createdUser = await User.create({ name, email, passwordHash, passwordSalt: salt });

        const token = createSession(String(createdUser._id));
        return res.status(201).json({
            message: 'Account created successfully',
            token,
            user: {
                id: String(createdUser._id),
                name: createdUser.name,
                email: createdUser.email
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Failed to create account' });
    }
});

router.post('/login', async (req, res) => {
    try {
        if (!requireDb(res)) {
            return;
        }

        const email = normalizeEmail(req.body.email);
        const password = String(req.body.password || '');

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const user = await findUserByEmail(email);
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const isValidPassword = verifyPassword(password, user.passwordSalt, user.passwordHash);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = createSession(String(user._id));
        return res.json({
            message: 'Login successful',
            token,
            user: {
                id: String(user._id),
                name: user.name,
                email: user.email
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Failed to login' });
    }
});

router.get('/me', async (req, res) => {
    try {
        if (!requireDb(res)) {
            return;
        }

        const token = getTokenFromRequest(req);
        const session = getSessionFromRequest(req);
        if (!session) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const user = await findUserById(session.userId);
        if (!user) {
            sessions.delete(token);
            return res.status(401).json({ error: 'Unauthorized' });
        }

        return res.json({
            user: {
                id: String(user._id),
                name: user.name,
                email: user.email
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Failed to fetch user' });
    }
});

router.post('/logout', (req, res) => {
    const token = getTokenFromRequest(req);
    if (token) {
        sessions.delete(token);
    }
    return res.json({ message: 'Logged out successfully' });
});

router.post('/forgot-password', async (req, res) => {
    try {
        if (!requireDb(res)) {
            return;
        }

        const email = normalizeEmail(req.body.email);
        if (!email) {
            return res.status(400).json({ error: 'Email is required' });
        }

        const user = await findUserByEmail(email);
        if (!user) {
            return res.json({
                message: 'If this email exists, a password reset link has been generated.'
            });
        }

        const resetToken = createResetToken();
        const resetTokenHash = hashResetToken(resetToken);
        const resetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

        user.passwordResetTokenHash = resetTokenHash;
        user.passwordResetExpiresAt = resetExpiresAt;
        await user.save();

        const frontendBaseUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        const resetLink = `${frontendBaseUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;

        return res.json({
            message: 'Password reset link generated. Use it to set a new password.',
            resetLink
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Failed to process forgot password request' });
    }
});

router.post('/reset-password', async (req, res) => {
    try {
        if (!requireDb(res)) {
            return;
        }

        const token = String(req.body.token || '').trim();
        const newPassword = String(req.body.newPassword || '');

        if (!token || !newPassword) {
            return res.status(400).json({ error: 'Token and new password are required' });
        }
        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }

        const tokenHash = hashResetToken(token);
        const user = await User.findOne({
            passwordResetTokenHash: tokenHash,
            passwordResetExpiresAt: { $gt: new Date() }
        });

        if (!user) {
            return res.status(400).json({ error: 'Invalid or expired reset token' });
        }

        const { salt, passwordHash } = createPasswordDigest(newPassword);
        user.passwordSalt = salt;
        user.passwordHash = passwordHash;
        user.passwordResetTokenHash = null;
        user.passwordResetExpiresAt = null;
        await user.save();

        return res.json({ message: 'Password updated successfully. Please login with your new password.' });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ error: 'Failed to reset password' });
    }
});

module.exports = router;
