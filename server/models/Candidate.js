const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: false,
        index: true
    },
    name: {
        type: String,
        required: false
    },
    email: {
        type: String,
        required: false
    },
    resumeText: {
        type: String,
        required: true
    },
    skills: {
        type: [String],
        default: []
    },
    questions: [{
        questionText: String,
        options: [String],
        correctAnswer: String,
        timeLimitSec: {
            type: Number,
            default: 60
        },
        userAnswer: String,
        isCorrect: Boolean
    }],
    score: {
        type: Number,
        default: 0
    },
    totalQuestions: {
        type: Number,
        default: 0
    },
    status: {
        type: String,
        enum: ['Pass', 'Fail', 'Pending'],
        default: 'Pending'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Candidate', candidateSchema);
