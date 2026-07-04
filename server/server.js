const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();
mongoose.set('bufferCommands', false);

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
const resumeRoutes = require('./routes/resumeRoutes');
const authRoutes = require('./routes/authRoutes');
app.use('/api/resume', resumeRoutes);
app.use('/api/auth', authRoutes);

app.get('/health', (req, res) => {
    res.send({ status: 'API is running' });
});

function canBindToPort(port) {
    return new Promise((resolve) => {
        const probe = app.listen(port, () => {
            probe.close(() => resolve(true));
        });

        probe.on('error', (error) => {
            if (error.code === 'EADDRINUSE') {
                resolve(false);
                return;
            }

            resolve(false);
        });
    });
}

function checkExistingServer(port) {
    return new Promise((resolve) => {
        const request = http.get(`http://127.0.0.1:${port}/health`, (response) => {
            let body = '';

            response.on('data', (chunk) => {
                body += chunk;
            });

            response.on('end', () => {
                try {
                    const payload = JSON.parse(body);
                    resolve(payload.status === 'API is running');
                } catch (error) {
                    resolve(false);
                }
            });
        });

        request.on('error', () => resolve(false));
        request.setTimeout(2000, () => {
            request.destroy();
            resolve(false);
        });
    });
}

async function startServer() {
    try {
        if (!process.env.MONGO_URI) {
            throw new Error('MONGO_URI is missing. Add it to server/.env so user accounts are persisted in MongoDB.');
        }

        const portAvailable = await canBindToPort(PORT);
        if (!portAvailable) {
            const existingServerDetected = await checkExistingServer(PORT);
            if (existingServerDetected) {
                console.log(`Server is already running on port ${PORT}. Reusing the existing instance.`);
                return;
            }

            throw new Error(`Port ${PORT} is already in use by another process. Stop that process or change PORT in server/.env.`);
        }

        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB Connected');

        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

        server.on('error', (error) => {
            console.error('Server start error:', error);
            process.exit(1);
        });
    } catch (error) {
        console.error('Failed to start server:', error.message || error);
        process.exit(1);
    }
}

startServer();