import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

const History = () => {
    const [attempts, setAttempts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelled = false;

        const loadHistory = async () => {
            setLoading(true);
            setError('');
            try {
                const response = await api.get('/resume/history');
                if (!cancelled) {
                    setAttempts(response.data.attempts || []);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.response?.data?.error || 'Failed to load previous scores.');
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        loadHistory();
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <div className="max-w-5xl mx-auto py-10">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Previous Scores</h1>
                    <p className="text-gray-500 mt-2">Review your earlier interview attempts and open any result again.</p>
                </div>
                <Link
                    to="/upload"
                    className="px-5 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
                >
                    Start New Interview
                </Link>
            </div>

            {loading && (
                <div className="bg-white border border-gray-200 rounded-xl p-6 text-gray-500">
                    Loading your previous scores...
                </div>
            )}

            {!loading && error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-700">
                    {error}
                </div>
            )}

            {!loading && !error && attempts.length === 0 && (
                <div className="bg-white border border-gray-200 rounded-xl p-6 text-gray-500">
                    No previous interview scores found yet.
                </div>
            )}

            {!loading && !error && attempts.length > 0 && (
                <div className="space-y-4">
                    {attempts.map((attempt, index) => (
                        <div key={attempt._id} className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                <div>
                                    <p className="text-sm text-gray-500">Attempt {attempts.length - index}</p>
                                    <h2 className="text-xl font-semibold text-gray-900">
                                        {attempt.score}/{attempt.totalQuestions} marks
                                    </h2>
                                    <p className="text-sm text-gray-500 mt-1">
                                        {attempt.percentage}% • {attempt.status} • {new Date(attempt.createdAt).toLocaleString()}
                                    </p>
                                    <p className="text-sm text-gray-600 mt-2">
                                        Skills: {attempt.skills?.length ? attempt.skills.join(', ') : 'Not available'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${attempt.status === 'Pass'
                                        ? 'bg-green-100 text-green-700'
                                        : attempt.status === 'Fail'
                                            ? 'bg-red-100 text-red-700'
                                            : 'bg-yellow-100 text-yellow-700'
                                        }`}>
                                        {attempt.status}
                                    </span>
                                    <Link
                                        to={`/result?candidateId=${attempt._id}`}
                                        className="px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-800"
                                    >
                                        View Result
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default History;
