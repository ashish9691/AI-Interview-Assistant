const { extractSkills, generateQuestions } = require('./services/aiService');

async function main() {
    console.log("Testing extractSkills...");
    try {
        const skills = await extractSkills("I am a software engineer with experience in Node.js, React, and MongoDB.");
        console.log("Skills:", skills);
        if (skills.length > 0) {
            console.log("extractSkills passed.");

            console.log("Testing generateQuestions...");
            const questions = await generateQuestions(skills);
            console.log("Questions:", JSON.stringify(questions, null, 2));
            if (questions.length > 0) {
                console.log("generateQuestions passed.");
            } else {
                console.log("generateQuestions returned empty array.");
            }
        } else {
            console.log("extractSkills returned empty array.");
        }
    } catch (error) {
        console.error("Test failed:", error);
    }
}

main();
