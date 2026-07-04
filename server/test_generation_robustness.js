const { generateQuestions } = require('./services/aiService');

async function testRobustness() {
    console.log("Testing generation robustness...");
    const skills = ["JavaScript", "React", "Node.js", "Express", "MongoDB"];

    for (let i = 0; i < 3; i++) {
        console.log(`Attempt ${i + 1}...`);
        try {
            const questions = await generateQuestions(skills);
            if (questions.length > 0) {
                console.log(`Attempt ${i + 1} Success: Got ${questions.length} questions.`);
                // Verify structure
                const q = questions[0];
                if (q.questionText && q.options && q.correctAnswer) {
                    console.log("Structure looks good.");
                } else {
                    console.error("Structure invalid:", JSON.stringify(q));
                }
            } else {
                console.error(`Attempt ${i + 1} Failed: Returned empty array.`);
            }
        } catch (error) {
            console.error(`Attempt ${i + 1} Error:`, error);
        }
    }
}

testRobustness();
