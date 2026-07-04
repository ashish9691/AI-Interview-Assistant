const dotenv = require('dotenv');
dotenv.config();

let missingKeyWarningShown = false;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
const REQUIRE_GEMINI = (process.env.REQUIRE_GEMINI || 'true').toLowerCase() !== 'false';
const GEMINI_MAX_RETRIES = 3;
const KNOWN_SKILLS = [
  'javascript', 'typescript', 'react', 'node.js', 'express', 'mongodb', 'mongoose',
  'python', 'java', 'c++', 'sql', 'html', 'css', 'tailwind', 'git', 'docker',
  'aws', 'rest api', 'data structures', 'algorithms', 'communication', 'leadership'
];
const EXPERIENCE_KEYWORDS = ['intern', 'internship', 'project', 'projects', 'developer', 'engineer', 'api', 'backend', 'frontend', 'database', 'deployment', 'testing'];
const FALLBACK_QUESTION_PATTERNS = [
  {
    build: ({ skill, contextLabel, focusArea }) =>
      `While working on ${contextLabel}, which approach best demonstrates strong ${skill} practice for ${focusArea}?`,
    options: ({ skill }) => [
      `Implement the feature with validation, clear structure, and test coverage around ${skill}`,
      `Ship quickly without reviewing edge cases or maintainability concerns`,
      `Avoid using ${skill} even when it is central to the work`,
      `Delay decisions until production issues reveal the design gaps`
    ],
    answerIndex: 0
  },
  {
    build: ({ skill, contextLabel, focusArea }) =>
      `In a ${contextLabel} scenario, what is the best way to explain your ${skill} decisions when improving ${focusArea}?`,
    options: ({ skill }) => [
      `Describe the tradeoffs, implementation choices, and measurable impact of the ${skill} work`,
      `Only mention the final tool name and skip the reasoning`,
      `Focus on unrelated coursework instead of the actual implementation`,
      `Say the result worked without discussing design or debugging`
    ],
    answerIndex: 0
  },
  {
    build: ({ skill, contextLabel, focusArea }) =>
      `If a problem appears in ${focusArea} during ${contextLabel}, which response best reflects practical ${skill} experience?`,
    options: ({ skill }) => [
      `Debug the root cause systematically, verify the fix, and document the ${skill}-related changes`,
      `Rewrite everything immediately without isolating the issue`,
      `Ignore the failure because the feature worked once before`,
      `Blame the toolchain before checking the implementation details`
    ],
    answerIndex: 0
  },
  {
    build: ({ skill, contextLabel, focusArea }) =>
      `For ${contextLabel}, which choice best shows you can apply ${skill} to deliver reliable ${focusArea}?`,
    options: ({ skill }) => [
      `Use ${skill} in a way that improves correctness, maintainability, and team handoff`,
      `Optimize only for speed even if the solution becomes fragile`,
      `Treat documentation and testing as unnecessary overhead`,
      `Prefer ad hoc fixes over a repeatable implementation`
    ],
    answerIndex: 0
  }
];

function normalizeSkill(skill) {
  if (!skill) return '';
  return skill.toLowerCase().replace(/\s+/g, ' ').trim();
}

function uniqueSkills(skills, limit = 10) {
  const seen = new Set();
  const result = [];
  for (const rawSkill of skills || []) {
    const skill = String(rawSkill || '').trim();
    if (!skill) continue;
    const key = normalizeSkill(skill);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(skill);
    if (result.length >= limit) break;
  }
  return result;
}

function extractResumeKeywords(resumeText, limit = 10) {
  const stopWords = new Set([
    'the', 'and', 'with', 'for', 'from', 'that', 'this', 'have', 'has', 'had', 'using', 'used',
    'work', 'worked', 'role', 'roles', 'project', 'projects', 'experience', 'years', 'year',
    'responsible', 'developed', 'built', 'team', 'skills', 'resume', 'education', 'summary'
  ]);

  const counts = new Map();
  const words = (resumeText || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\- ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const word of words) {
    if (word.length < 3 || stopWords.has(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

function fallbackSkillExtraction(resumeText) {
  const lower = (resumeText || '').toLowerCase();
  const matched = KNOWN_SKILLS.filter((skill) => lower.includes(skill)).map((s) => s.trim());
  const keywords = extractResumeKeywords(resumeText, 10);
  const combined = uniqueSkills([...matched, ...keywords], 10);
  if (combined.length > 0) return combined;
  return ['problem solving', 'communication', 'software engineering'];
}

function normalizeQuestionCount(questionCount) {
  const parsed = Number(questionCount);
  if (!Number.isFinite(parsed)) return 10;
  const rounded = Math.round(parsed);
  if (rounded < 10 || rounded > 50 || rounded % 10 !== 0) return 10;
  return rounded;
}

function cleanResumeLines(resumeText = '') {
  return String(resumeText || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function inferResumeContext(resumeText = '', skills = []) {
  const lines = cleanResumeLines(resumeText);
  const lowerLines = lines.map((line) => line.toLowerCase());

  const projectLines = lines.filter((line, index) =>
    /project|built|developed|implemented|created/.test(lowerLines[index])
  ).slice(0, 6);

  const internshipLines = lines.filter((line, index) =>
    /intern|internship|trainee|apprentice/.test(lowerLines[index])
  ).slice(0, 4);

  const experienceLines = lines.filter((line, index) =>
    EXPERIENCE_KEYWORDS.some((keyword) => lowerLines[index].includes(keyword))
  ).slice(0, 10);

  const focusAreas = uniqueSkills([
    ...skills,
    ...extractResumeKeywords(
      [...projectLines, ...internshipLines, ...experienceLines].join(' '),
      12
    )
  ], 12);

  return {
    projectLines,
    internshipLines,
    experienceLines,
    focusAreas
  };
}

function shortenContextLine(line = '', maxLength = 100) {
  return String(line).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function shuffleArray(items = []) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleQuestionOptions(question) {
  const options = Array.isArray(question?.options) ? question.options.filter(Boolean) : [];
  const correctAnswer = String(question?.correctAnswer || '').trim();
  if (options.length < 4 || !correctAnswer) {
    return question;
  }

  const shuffledOptions = shuffleArray(options);
  const matchedAnswer = shuffledOptions.find(
    (option) => option.toLowerCase() === correctAnswer.toLowerCase()
  );

  if (!matchedAnswer) {
    return question;
  }

  return {
    ...question,
    options: shuffledOptions,
    correctAnswer: matchedAnswer
  };
}

function fallbackQuestionGeneration(skills, resumeText = '', questionCount = 10) {
  const totalQuestions = normalizeQuestionCount(questionCount);
  const selectedSkills = (skills && skills.length > 0 ? skills : ['JavaScript']).slice(0, 10);
  const context = inferResumeContext(resumeText, selectedSkills);
  const contextPool = [
    ...context.projectLines.map((line) => `the project "${shortenContextLine(line)}"`),
    ...context.internshipLines.map((line) => `the internship experience "${shortenContextLine(line)}"`),
    ...context.experienceLines.map((line) => `the resume experience "${shortenContextLine(line)}"`)
  ];
  const defaultContext = context.projectLines.length > 0
    ? 'one of the candidate projects'
    : context.internshipLines.length > 0
      ? 'the candidate internship work'
      : 'the candidate hands-on experience';

  return Array.from({ length: totalQuestions }, (_, idx) => {
    const skill = selectedSkills[idx % selectedSkills.length];
    const focusArea = context.focusAreas[idx % Math.max(context.focusAreas.length, 1)] || skill;
    const pattern = FALLBACK_QUESTION_PATTERNS[idx % FALLBACK_QUESTION_PATTERNS.length];
    const contextLabel = contextPool[idx % Math.max(contextPool.length, 1)] || defaultContext;
    const options = pattern.options({ skill, contextLabel, focusArea });

    return shuffleQuestionOptions({
      questionText: `(${idx + 1}) ${pattern.build({ skill, contextLabel, focusArea })}`,
      options,
      correctAnswer: options[pattern.answerIndex],
      timeLimitSec: 60
    });
  });
}

function getGeminiApiKey() {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const isPlaceholder = !apiKey || apiKey === 'your_real_gemini_key';
  if (!apiKey) {
    if (!missingKeyWarningShown) {
      console.error("GEMINI_API_KEY is missing. AI features are disabled until it is set.");
      missingKeyWarningShown = true;
    }
    return null;
  }
  if (isPlaceholder) {
    if (!missingKeyWarningShown) {
      console.error("GEMINI_API_KEY is a placeholder. Set a real Gemini API key in server/.env.");
      missingKeyWarningShown = true;
    }
    return null;
  }
  return apiKey;
}

function extractJson(text) {
  const cleaned = (text || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  return JSON.parse(cleaned);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiStatus(status) {
  return [429, 500, 502, 503, 504].includes(Number(status));
}

function isTemporaryGeminiError(error) {
  return Boolean(error?.isRetryableGeminiError || isRetryableGeminiStatus(error?.status));
}

async function callGeminiForJson(prompt) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;
  for (let attempt = 1; attempt <= GEMINI_MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.5,
            responseMimeType: 'application/json'
          }
        })
      });

      if (!response.ok) {
        const errorBody = await response.text();
        const error = new Error(`Gemini API request failed (${response.status}): ${errorBody}`);
        error.status = response.status;
        error.isRetryableGeminiError = isRetryableGeminiStatus(response.status);

        if (error.isRetryableGeminiError && attempt < GEMINI_MAX_RETRIES) {
          await delay(400 * attempt);
          continue;
        }

        throw error;
      }

      const data = await response.json();
      const text = data?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text || '')
        .join('\n')
        .trim();

      if (!text) {
        throw new Error('Gemini returned an empty response');
      }

      return extractJson(text);
    } catch (error) {
      if (attempt < GEMINI_MAX_RETRIES && isTemporaryGeminiError(error)) {
        await delay(400 * attempt);
        continue;
      }
      throw error;
    }
  }

  return null;
}

function sanitizeQuestionItem(item) {
  const questionText = String(item?.questionText || '').trim();
  const options = Array.isArray(item?.options)
    ? item.options.map((option) => String(option || '').trim()).filter(Boolean).slice(0, 4)
    : [];
  const correctAnswer = String(item?.correctAnswer || '').trim();
  const optionMatch = options.find((option) => option.toLowerCase() === correctAnswer.toLowerCase());
  const timeLimitSec = Number.isFinite(Number(item?.timeLimitSec))
    ? Math.max(15, Math.min(300, Math.round(Number(item.timeLimitSec))))
    : 60;

  if (!questionText || options.length < 4 || !optionMatch) return null;
  return shuffleQuestionOptions({
    questionText,
    options,
    correctAnswer: optionMatch,
    timeLimitSec
  });
}

function sanitizeQuestions(result, questionCount = 10) {
  const requestedCount = normalizeQuestionCount(questionCount);
  const list = Array.isArray(result) ? result : result?.questions;
  if (!Array.isArray(list)) return [];
  return list.map(sanitizeQuestionItem).filter(Boolean).slice(0, requestedCount);
}

async function extractSkills(resumeText) {
  try {
    const prompt = `
Return valid JSON only in this shape:
{
  "skills": ["skill1", "skill2", "..."]
}

Task:
Extract up to 10 high-signal technical and role-relevant skills from this resume text.
Avoid duplicates.

Resume text:
${resumeText.substring(0, 10000)}
`;

    const result = await callGeminiForJson(prompt);
    if (!result) {
      if (REQUIRE_GEMINI) throw new Error('Gemini is not configured. Set GEMINI_API_KEY in server/.env.');
      return fallbackSkillExtraction(resumeText);
    }
    const skills = uniqueSkills(Array.isArray(result.skills) ? result.skills : [], 10);
    if (skills.length > 0) return skills;
    if (REQUIRE_GEMINI) throw new Error('Gemini skill extraction returned empty output.');
    return fallbackSkillExtraction(resumeText);
  } catch (error) {
    console.error("Error extracting skills:", error);
    if (isTemporaryGeminiError(error)) {
      console.warn('Gemini is temporarily unavailable. Falling back to local skill extraction.');
      return fallbackSkillExtraction(resumeText);
    }
    if (REQUIRE_GEMINI) throw error;
    return fallbackSkillExtraction(resumeText);
  }
}

async function generateQuestions(skills, resumeText = '', questionCount = 10) {
  try {
    const totalQuestions = normalizeQuestionCount(questionCount);
    const geminiApiKey = getGeminiApiKey();
    if (!geminiApiKey) {
      if (REQUIRE_GEMINI) throw new Error('Gemini is not configured. Set GEMINI_API_KEY in server/.env.');
      return fallbackQuestionGeneration(skills, resumeText, totalQuestions);
    }

    const selectedSkills = uniqueSkills(skills, 10);
    const resumeSnippet = (resumeText || '').slice(0, 3000);
    const skillCoverageList = selectedSkills.length > 0
      ? selectedSkills.map((skill, index) => `${index + 1}. ${skill}`).join('\n')
      : '1. General software engineering';
    const prompt = `
Return valid JSON only in this exact shape:
{
  "questions": [
    {
      "questionText": "string",
      "options": ["string", "string", "string", "string"],
      "correctAnswer": "one option exactly",
      "timeLimitSec": 60
    }
  ],
  "questionCount": ${totalQuestions}
}

Task:
Generate exactly ${totalQuestions} multiple-choice interview questions.
The questions must be based on both:
1. the extracted skills list
2. the candidate resume excerpt

Important rules:
- Prioritize the extracted skills list as the main source for question topics.
- Every question must clearly target at least one skill from the extracted skills list.
- At least ${Math.max(totalQuestions - 2, 8)} of the ${totalQuestions} questions must be directly skill-focused.
- Use the resume excerpt only to infer project context, internship responsibilities, engineering tasks, and seniority level.
- Do not copy resume lines or ask about raw text from the resume.
- Frame questions around what the candidate likely built, debugged, designed, tested, deployed, or supported in projects and internships.
- Do not generate generic resume-summary questions.
- Do not ask about technologies or skills that are not present in the extracted skills list unless they are clearly mentioned in the resume excerpt.
- Distribute questions across the listed skills. Avoid repeating the same skill more than 2 times unless there are very few skills.
- If the resume mentions projects, internships, deployments, APIs, databases, frontend, backend, cloud, testing, or tools, use that context to make the skill-based questions more specific.
- Prefer scenario questions such as implementation choices, debugging decisions, architecture tradeoffs, testing strategy, API behavior, deployment issues, or project ownership.
- Avoid templates like "based on the resume text" or questions that simply paraphrase the resume.
- Make the correct answer unambiguous and make all four options plausible.

Set timeLimitSec per question between 45 and 90 seconds.

Candidate resume excerpt:
"${resumeSnippet}"

Extracted skills to cover:
${skillCoverageList}
`;

    const result = await callGeminiForJson(prompt);
    if (!result) {
      if (REQUIRE_GEMINI) throw new Error('Gemini did not return question data.');
      return fallbackQuestionGeneration(selectedSkills, resumeText, totalQuestions);
    }

    if (result && typeof result === 'object' && !Array.isArray(result)) {
      result.questionCount = totalQuestions;
    }
    const sanitized = sanitizeQuestions(result, totalQuestions);
    if (sanitized.length === totalQuestions) return sanitized;
    if (REQUIRE_GEMINI) throw new Error('Gemini question output format was invalid.');
    return fallbackQuestionGeneration(selectedSkills, resumeText, totalQuestions);
  } catch (error) {
    console.error("Error generating questions:", error);
    if (isTemporaryGeminiError(error)) {
      console.warn('Gemini is temporarily unavailable. Falling back to local question generation.');
      return fallbackQuestionGeneration(skills, resumeText, questionCount);
    }
    if (REQUIRE_GEMINI) throw error;
    return fallbackQuestionGeneration(skills, resumeText, questionCount);
  }
}

module.exports = { extractSkills, generateQuestions, normalizeQuestionCount };
