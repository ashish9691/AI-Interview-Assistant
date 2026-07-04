const Groq = require("groq-sdk");
const dotenv = require('dotenv');
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function main() {
    console.log("Testing llama-3.3-70b-versatile...");
    try {
        await groq.chat.completions.create({
            messages: [{ role: "user", content: "hi" }],
            model: "llama-3.3-70b-versatile",
        });
        console.log("Success: llama-3.3-70b-versatile is working.");
    } catch (e) {
        console.log("Error with llama-3.3-70b-versatile:", e.message);
    }

    console.log("Testing llama-3.1-8b-instant...");
    try {
        await groq.chat.completions.create({
            messages: [{ role: "user", content: "hi" }],
            model: "llama-3.1-8b-instant",
        });
        console.log("Success: llama-3.1-8b-instant is working.");
    } catch (e) {
        console.log("Error with llama-3.1-8b-instant:", e.message);
    }
}

main();
