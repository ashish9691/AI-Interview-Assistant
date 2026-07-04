import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import api from '../api';

const DEFAULT_TIME_LIMIT_SEC = 60;

const getQuestionTimeLimit = (question) => {
    const raw = Number(question?.timeLimitSec);
    if (!Number.isFinite(raw)) return DEFAULT_TIME_LIMIT_SEC;
    return Math.max(15, Math.min(300, Math.round(raw)));
};

const Interview = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { questions, candidateId, skills } = location.state || {};
    const hasSession = Boolean(questions && candidateId);

    const [currentIndex, setCurrentIndex] = useState(0);
    const [answers, setAnswers] = useState(new Array(questions?.length).fill(null));
    const [submitting, setSubmitting] = useState(false);
    const [timeLeft, setTimeLeft] = useState(getQuestionTimeLimit(questions?.[0]));

    const handleOptionSelect = (option) => {
        const newAnswers = [...answers];
        newAnswers[currentIndex] = option;
        setAnswers(newAnswers);
    };

    const handleNext = () => {
        if (currentIndex < questions.length - 1) {
            setCurrentIndex(currentIndex + 1);
        }
    };

    const handlePrev = () => {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
        }
    };

    const handleSubmit = useCallback(async () => {
        if (!hasSession) return;
        setSubmitting(true);
        try {
            const response = await api.post(`/resume/submit/${candidateId}`, {
                answers: answers
            });

            navigate('/result', { state: { result: response.data } });
        } catch (error) {
            console.error(error);
            alert("Failed to submit answers.");
        } finally {
            setSubmitting(false);
        }
    }, [answers, candidateId, hasSession, navigate]);

    const currentQuestion = questions?.[currentIndex];
    const isLastQuestion = Boolean(questions) && currentIndex === questions.length - 1;
    const allAnswered = answers.every(a => a !== null);
    const questionTimeLimit = getQuestionTimeLimit(currentQuestion);

    useEffect(() => {
        setTimeLeft(questionTimeLimit);
    }, [questionTimeLimit, currentIndex]);

    useEffect(() => {
        if (!hasSession) return undefined;
        if (submitting) return undefined;
        if (timeLeft <= 0) {
            if (isLastQuestion) {
                handleSubmit();
            } else {
                setCurrentIndex((prev) => prev + 1);
            }
            return undefined;
        }

        const timerId = setTimeout(() => {
            setTimeLeft((prev) => prev - 1);
        }, 1000);

        return () => clearTimeout(timerId);
    }, [timeLeft, isLastQuestion, submitting, handleSubmit, hasSession]);

    if (!hasSession) {
        return (
            <div className="flex flex-col items-center justify-center h-64">
                <p className="text-red-500 mb-4">No interview session found.</p>
                <button onClick={() => navigate('/')} className="text-blue-600 underline">Go Home</button>
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto py-10">
            {/* Header */}
            <div className="mb-8 flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Technical Assessment</h2>
                    <p className="text-sm text-gray-500">Skills: {skills?.join(', ')}</p>
                </div>
                <div className="text-right">
                    <p className={`text-sm font-semibold ${timeLeft <= 10 ? 'text-red-600' : 'text-gray-600'}`}>
                        Time left: {timeLeft}s
                    </p>
                    <span className="text-2xl font-bold text-blue-600">{currentIndex + 1}</span>
                    <span className="text-gray-400">/{questions.length}</span>
                </div>
            </div>

            {/* Question Card */}
            <div className="bg-white p-8 rounded-xl shadow-md border border-gray-200 min-h-[400px] flex flex-col">
                <h3 className="text-lg font-medium text-gray-900 mb-6">
                    {currentQuestion.questionText}
                </h3>

                <div className="space-y-3 flex-grow">
                    {currentQuestion.options.map((option, idx) => (
                        <button
                            key={idx}
                            onClick={() => handleOptionSelect(option)}
                            className={`w-full text-left p-4 rounded-lg border-2 transition-all flex items-center ${answers[currentIndex] === option
                                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                                    : 'border-gray-200 hover:border-gray-300'
                                }`}
                        >
                            {answers[currentIndex] === option ? (
                                <CheckCircle2 className="w-5 h-5 mr-3 text-blue-600" />
                            ) : (
                                <Circle className="w-5 h-5 mr-3 text-gray-300" />
                            )}
                            {option}
                        </button>
                    ))}
                </div>

                {/* Navigation */}
                <div className="mt-8 flex justify-between pt-4 border-t border-gray-100">
                    <button
                        onClick={handlePrev}
                        disabled={currentIndex === 0}
                        className={`px-6 py-2 rounded-lg font-medium ${currentIndex === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100'
                            }`}
                    >
                        Previous
                    </button>

                    {isLastQuestion ? (
                        <button
                            onClick={handleSubmit}
                            disabled={!allAnswered || submitting}
                            className={`px-8 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition-colors ${(!allAnswered || submitting) ? 'opacity-50 cursor-not-allowed' : ''
                                }`}
                        >
                            {submitting ? 'Submitting...' : 'Submit Interview'}
                        </button>
                    ) : (
                        <button
                            onClick={handleNext}
                            className="px-8 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors"
                        >
                            Next
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Interview;
