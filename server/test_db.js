const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

async function testDB() {
    console.log("Testing MongoDB Connection...");
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("MongoDB Connected Successfully.");

        // Test saving a dummy candidate
        const Candidate = require('./models/Candidate');
        const dummy = new Candidate({
            resumeText: "Test Resume",
            skills: ["Test Skill"],
            questions: [],
            totalQuestions: 0,
            status: 'Pending'
        });
        await dummy.save();
        console.log("Dummy candidate saved.");

        await mongoose.disconnect();
        console.log("Disconnected.");
    } catch (error) {
        console.error("MongoDB Error:", error);
    }
}

testDB();
