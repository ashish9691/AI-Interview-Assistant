import React, { useEffect, useState } from 'react';
import { useLocation, Link, useSearchParams } from 'react-router-dom';
import { CheckCircle, XCircle } from 'lucide-react';
import api from '../api';

const Result = () => {
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const candidateId = (searchParams.get('candidateId') || '').trim();
    const [result, setResult] = useState(location.state?.result || null);
    const [loading, setLoading] = useState(Boolean(!location.state?.result && candidateId));
    const [error, setError] = useState('');

    useEffect(() => {
        if (location.state?.result) {
            setResult(location.state.result);
            setLoading(false);
            setError('');
            return;
        }

        if (!candidateId) {
            setLoading(false);
            return;
        }

        let cancelled = false;

        const loadResult = async () => {
            setLoading(true);
            setError('');
            try {
                const response = await api.get(`/resume/result/${candidateId}`);
                if (!cancelled) {
                    setResult({
                        score: response.data.score,
                        total: response.data.totalQuestions,
                        status: response.data.status,
                        results: response.data.questions,
                        skills: response.data.skills,
                        createdAt: response.data.createdAt
                    });
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.error || 'Failed to load result.');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadResult();
        return () => {
            cancelled = true;
        };
    }, [candidateId, location.state]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center text-center py-20">
                <p className="text-gray-500">Loading result...</p>
            </div>
        );
    }

    if (!result) {
        return (
            <div className="flex flex-col items-center justify-center text-center py-20">
                <p className="text-gray-500">{error || 'No results found.'}</p>
                <Link to="/" className="mt-4 text-blue-600 hover:underline">Return Home</Link>
            </div>
        );
    }

    const { score, total, status, results, createdAt } = result;
    const percentage = Math.round((score / total) * 100);
    const isPass = status === 'Pass';

    return (
        <div className="max-w-4xl mx-auto py-10">
            {/* Score Header */}
            <div className={`text-center p-10 rounded-2xl mb-8 ${isPass ? 'bg-green-50' : 'bg-red-50'}`}>
                <div className="inline-block p-4 rounded-full bg-white shadow-sm mb-4">
                    {isPass ? (
                        <CheckCircle className="w-16 h-16 text-green-500" />
                    ) : (
                        <XCircle className="w-16 h-16 text-red-500" />
                    )}
                </div>
                <h1 className={`text-4xl font-bold mb-2 ${isPass ? 'text-green-800' : 'text-red-800'}`}>
                    {isPass ? 'Congratulations! Passed' : 'Assessment Failed'}
                </h1>
                <p className="text-gray-600 text-lg">
                    You scored <span className="font-bold">{score}</span> out of <span className="font-bold">{total}</span> ({percentage}%)
                </p>
                {createdAt && (
                    <p className="text-sm text-gray-500 mt-3">
                        Attempted on {new Date(createdAt).toLocaleString()}
                    </p>
                )}
            </div>

            {/* Actions */}
            <div className="flex justify-center gap-4 mb-10">
                <Link
                    to="/history"
                    className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
                >
                    Previous Scores
                </Link>
                <Link
                    to="/"
                    className="px-6 py-3 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors"
                >
                    Back to Home
                </Link>
            </div>

            {/* Key Stats / Improvements could go here */}

            {/* Detailed Review */}
            <div className="space-y-6">
                <h3 className="text-xl font-bold text-gray-800 mb-4">Detailed Review</h3>
                {results.map((q, idx) => (
                    <div key={idx} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                        <div className="flex gap-3">
                            <span className="font-mono text-gray-400 text-sm mt-1">{idx + 1}.</span>
                            <div className="flex-grow">
                                <p className="font-medium text-gray-900 mb-3">{q.questionText}</p>
                                <p className={`text-sm mb-3 ${q.isCorrect ? 'text-green-700' : 'text-red-700'}`}>
                                    {q.isCorrect ? 'Correct' : 'Incorrect'}{q.userAnswer ? ` - Your answer: ${q.userAnswer}` : ''}
                                </p>
                                {!q.isCorrect && q.correctAnswer && (
                                    <p className="text-sm mb-3 text-green-700 font-medium">
                                        Correct answer: {q.correctAnswer}
                                    </p>
                                )}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                                    {q.options.map((opt, optIdx) => {
                                        let style = "bg-gray-50 border-gray-200 text-gray-600";
                                        if (opt === q.correctAnswer) {
                                            style = "bg-green-100 border-green-300 text-green-800 font-medium";
                                        }

                                        if (opt === q.userAnswer) {
                                            style = q.isCorrect
                                                ? "bg-green-100 border-green-300 text-green-800 font-medium"
                                                : "bg-red-100 border-red-300 text-red-800";
                                        }

                                        return (
                                            <div key={optIdx} className={`p-3 rounded border ${style}`}>
                                                {opt}
                                                {opt === q.correctAnswer && opt === q.userAnswer && (
                                                    <span className="float-right text-xs uppercase font-bold tracking-wider">Correct Answer</span>
                                                )}
                                                {opt === q.correctAnswer && opt !== q.userAnswer && (
                                                    <span className="float-right text-xs uppercase font-bold tracking-wider">Correct</span>
                                                )}
                                                {opt !== q.correctAnswer && opt === q.userAnswer && (
                                                    <span className="float-right text-xs uppercase font-bold tracking-wider">Your Answer</span>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Result;
