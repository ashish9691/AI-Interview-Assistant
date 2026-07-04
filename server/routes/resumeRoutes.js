const express = require('express');
const router = express.Router();
const multer = require('multer');
const pdf = require('pdf-parse');
const mongoose = require('mongoose');
const crypto = require('crypto');
const { extractSkills, generateQuestions, normalizeQuestionCount } = require('../services/aiService');
const Candidate = require('../models/Candidate');
const User = require('../models/User');
const { getSessionFromRequest } = require('../utils/authSession');
const inMemoryCandidates = new Map();
const DEFAULT_TIME_LIMIT_SEC = 60;

function normalizeTimeLimit(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return DEFAULT_TIME_LIMIT_SEC;
    return Math.max(15, Math.min(300, Math.round(parsed)));
}

const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const isPdfMime = file.mimetype === 'application/pdf';
        const isPdfExt = file.originalname && file.originalname.toLowerCase().endsWith('.pdf');
        if (isPdfMime || isPdfExt) {
            cb(null, true);
            return;
        }
        cb(new Error('Only PDF files are allowed'));
    }
});

function sanitizeQuestionsForResponse(questions) {
    return questions.map((q) => ({
        questionText: q.questionText,
        options: q.options,
        correctAnswer: q.correctAnswer,
        userAnswer: q.userAnswer,
        isCorrect: q.isCorrect,
        timeLimitSec: normalizeTimeLimit(q.timeLimitSec)
    }));
}

function normalizeQuestions(questions) {
    return (questions || []).map((q) => ({
        questionText: q.questionText,
        options: q.options,
        correctAnswer: q.correctAnswer,
        timeLimitSec: normalizeTimeLimit(q.timeLimitSec)
    }));
}

function isDbConnected() {
    return mongoose.connection.readyState === 1;
}

function createMemoryCandidate({ resumeText, skills, questions }) {
    return {
        _id: crypto.randomUUID(),
        userId: null,
        resumeText,
        skills,
        questions: questions.map((q) => ({
            questionText: q.questionText,
            options: q.options,
            correctAnswer: q.correctAnswer,
            timeLimitSec: normalizeTimeLimit(q.timeLimitSec),
            userAnswer: null,
            isCorrect: false
        })),
        score: 0,
        totalQuestions: questions.length,
        status: 'Pending',
        createdAt: new Date()
    };
}

function normalizeAnswer(answer) {
    return String(answer || '').trim().toLowerCase();
}

async function getAuthenticatedUser(req) {
    if (!isDbConnected()) {
        return null;
    }

    const session = getSessionFromRequest(req);
    if (!session?.userId) {
        return null;
    }

    const user = await User.findById(session.userId).select('_id name email');
    return user || null;
}

async function requireAuthenticatedUser(req, res) {
    const user = await getAuthenticatedUser(req);
    if (!user) {
        res.status(401).json({ error: 'Unauthorized' });
        return null;
    }
    return user;
}

function isOwnedByUser(candidate, user) {
    if (!candidate || !user) return false;
    return String(candidate.userId || '') === String(user._id);
}

// Upload Resume and Generate Assessment
router.post('/upload', upload.single('resume'), async (req, res) => {
    try {
        const user = await requireAuthenticatedUser(req, res);
        if (!user) {
            return;
        }

        const requestedQuestionCount = normalizeQuestionCount(req.body?.questionCount);
        if (String(req.body?.questionCount || '').trim() && requestedQuestionCount !== Number(req.body.questionCount)) {
            return res.status(400).json({ error: 'Question count must be 10, 20, 30, 40, or 50.' });
        }

        if (!req.file) {
            return res.status(400).json({ error: 'No resume file uploaded' });
        }

        // 1. Parse PDF
        const dataBuffer = req.file.buffer;
        let resumeText = '';
        try {
            const pdfData = await pdf(dataBuffer);
            resumeText = pdfData.text || '';
        } catch (parseError) {
            console.warn('PDF parse failed, using fallback text extraction:', parseError.message);
            resumeText = `${req.file.originalname} uploaded`;
        }

        console.log("PDF Parsed. Text Length:", resumeText.length);
        if (resumeText.trim().length < 80) {
            return res.status(400).json({
                error: 'Could not extract enough text from the PDF. Please upload a text-based resume PDF (not image/scanned only).'
            });
        }

        // 2. Extract Skills using AI
        const skills = await extractSkills(resumeText);

        if (skills.length === 0) {
            return res.status(500).json({ error: 'Failed to extract skills from resume' });
        }

        // 3. Generate Questions using AI
        const generatedQuestions = await generateQuestions(skills, resumeText, requestedQuestionCount);
        const questions = normalizeQuestions(generatedQuestions);

        if (questions.length === 0) {
            return res.status(500).json({ error: 'Failed to generate questions' });
        }

        // 4. Create Candidate Record
        let candidate;
        if (isDbConnected()) {
            candidate = new Candidate({
                userId: user._id,
                name: user.name,
                email: user.email,
                resumeText: resumeText,
                skills: skills,
                questions: questions,
                totalQuestions: questions.length,
                status: 'Pending'
            });
            await candidate.save();
        } else {
            candidate = createMemoryCandidate({ resumeText, skills, questions });
            inMemoryCandidates.set(candidate._id, candidate);
        }

        res.json({
            message: 'Resume processed successfully',
            candidateId: candidate._id,
            skills: skills,
            totalQuestions: questions.length,
            questions: questions // Sending questions to frontend to start interview
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: error.message || 'Server error processing resume' });
    }
});

// Submit Answers
router.post('/submit/:id', async (req, res) => {
    try {
        const user = await requireAuthenticatedUser(req, res);
        if (!user) {
            return;
        }

        const { answers } = req.body; // Array of { questionText, userAnswer } or index based
        let candidate;
        if (isDbConnected()) {
            candidate = await Candidate.findById(req.params.id);
        } else {
            candidate = inMemoryCandidates.get(req.params.id);
        }

        if (!candidate) {
            return res.status(404).json({ error: 'Candidate not found' });
        }
        if (!isOwnedByUser(candidate, user)) {
            return res.status(403).json({ error: 'You do not have access to this assessment' });
        }

        let score = 0;

        // Evaluate answers
        // We expect answers to be an array matching indices of questions
        // Or better, map by question ID if we had one. Simple index for now.

        if (!answers || !Array.isArray(answers)) {
            return res.status(400).json({ error: 'Invalid answers format' });
        }

        // Update candidate questions with user answers
        candidate.questions.forEach((q, index) => {
            const userAns = answers[index];
            // userAns could be the string value selected
            if (userAns) {
                q.userAnswer = userAns;
                if (normalizeAnswer(userAns) === normalizeAnswer(q.correctAnswer)) {
                    score++;
                    q.isCorrect = true;
                } else {
                    q.isCorrect = false;
                }
            }
        });

        candidate.score = score;
        candidate.status = score >= (candidate.totalQuestions * 0.6) ? 'Pass' : 'Fail'; // 60% passing mark

        if (isDbConnected()) {
            await candidate.save();
        } else {
            inMemoryCandidates.set(candidate._id, candidate);
        }

        res.json({
            score: candidate.score,
            total: candidate.totalQuestions,
            status: candidate.status,
            results: sanitizeQuestionsForResponse(candidate.questions)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error submitting answers' });
    }
});

// Get Result
router.get('/result/:id', async (req, res) => {
    try {
        const user = await requireAuthenticatedUser(req, res);
        if (!user) {
            return;
        }

        let candidate;
        if (isDbConnected()) {
            candidate = await Candidate.findById(req.params.id);
        } else {
            candidate = inMemoryCandidates.get(req.params.id);
        }
        if (!candidate) {
            return res.status(404).json({ error: 'Candidate not found' });
        }
        if (!isOwnedByUser(candidate, user)) {
            return res.status(403).json({ error: 'You do not have access to this assessment' });
        }
        res.json({
            _id: candidate._id,
            skills: candidate.skills,
            score: candidate.score,
            totalQuestions: candidate.totalQuestions,
            status: candidate.status,
            createdAt: candidate.createdAt,
            questions: sanitizeQuestionsForResponse(candidate.questions)
        });
    } catch (error) {
        res.status(500).json({ error: 'Error fetching result' });
    }
});

router.get('/history', async (req, res) => {
    try {
        const user = await requireAuthenticatedUser(req, res);
        if (!user) {
            return;
        }

        const candidates = await Candidate.find({ userId: user._id })
            .sort({ createdAt: -1 })
            .select('_id skills score totalQuestions status createdAt');

        const attempts = candidates.map((candidate) => ({
            _id: candidate._id,
            skills: candidate.skills || [],
            score: candidate.score || 0,
            totalQuestions: candidate.totalQuestions || 0,
            status: candidate.status || 'Pending',
            createdAt: candidate.createdAt,
            percentage: candidate.totalQuestions > 0
                ? Math.round((candidate.score / candidate.totalQuestions) * 100)
                : 0
        }));

        res.json({ attempts });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error fetching assessment history' });
    }
});

router.use((error, req, res, next) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File too large. Max size is 5MB.' });
    }
    if (error && error.message === 'Only PDF files are allowed') {
        return res.status(400).json({ error: error.message });
    }
    return next(error);
});

module.exports = router;
