const fs = require('fs');
const pdf = require('pdf-parse');
const { extractSkills, generateQuestions } = require('./services/aiService');

async function testFullFlow() {
    try {
        console.log("Starting full flow test...");

        // Mock PDF data (since I don't have a real PDF handy, I'll create a dummy buffer)
        // In a real scenario, this would be fs.readFileSync('resume.pdf')
        // For this test, I'll just skip the PDF parsing part or mock its output 
        // if I can't easily create a valid PDF buffer.
        // But wait, the user's error might be in PDF parsing.

        // Let's assume PDF parsing works for a moment and test the text -> AI -> DB flow.
        const mockResumeText = "Software Developer with 5 years of experience in JavaScript, Node.js, and React. Strong background in database management with MongoDB.";

        console.log("Mock Resume Text:", mockResumeText);

        console.log("Calling extractSkills...");
        const skills = await extractSkills(mockResumeText);
        console.log("Skills:", skills);

        if (skills.length === 0) {
            console.error("Failed to extract skills.");
            return;
        }

        console.log("Calling generateQuestions...");
        const questions = await generateQuestions(skills);
        console.log("Questions Generated:", questions.length);
        console.log(JSON.stringify(questions, null, 2));

    } catch (error) {
        console.error("Error in full flow:", error);
    }
}

testFullFlow();
