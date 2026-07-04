import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload as UploadIcon, Loader2, AlertCircle } from 'lucide-react';
import api from '../api';

const QUESTION_COUNT_OPTIONS = [10, 20, 30, 40, 50];

const Upload = () => {
    const [file, setFile] = useState(null);
    const [questionCount, setQuestionCount] = useState(10);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const navigate = useNavigate();

    const handleFileChange = (e) => {
        setFile(e.target.files[0]);
        setError(null);
    };

    const handleUpload = async () => {
        if (!file) {
            setError("Please select a file first.");
            return;
        }

        const formData = new FormData();
        formData.append('resume', file);
        formData.append('questionCount', String(questionCount));

        setLoading(true);
        try {
            const response = await api.post('/resume/upload', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });

            // Navigate to interview page with data
            navigate('/interview', {
                state: {
                    candidateId: response.data.candidateId,
                    questions: response.data.questions,
                    skills: response.data.skills,
                    totalQuestions: response.data.totalQuestions
                }
            });

        } catch (err) {
            console.error(err);
            setError(err.response?.data?.error || "Failed to upload resume. Ensure backend is running.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-md mx-auto mt-10 bg-white p-8 rounded-xl shadow-md border border-gray-200">
            <h2 className="text-2xl font-bold mb-6 text-center">Upload Resume</h2>

            <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select PDF Resume
                </label>
                <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                            <UploadIcon className="w-8 h-8 mb-3 text-gray-400" />
                            <p className="mb-2 text-sm text-gray-500">
                                <span className="font-semibold">Click to upload</span>
                            </p>
                            <p className="text-xs text-gray-500">PDF (MAX. 5MB)</p>
                        </div>
                        <input
                            type="file"
                            className="hidden"
                            accept=".pdf"
                            onChange={handleFileChange}
                        />
                    </label>
                </div>
                {file && (
                    <p className="mt-2 text-sm text-green-600 font-medium">
                        Selected: {file.name}
                    </p>
                )}
            </div>

            <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                    Number of Questions
                </label>
                <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 focus:border-blue-500 focus:outline-none"
                >
                    {QUESTION_COUNT_OPTIONS.map((count) => (
                        <option key={count} value={count}>
                            {count} Questions
                        </option>
                    ))}
                </select>
                <p className="mt-2 text-xs text-gray-500">
                    Students can choose 10, 20, 30, 40, or 50 questions.
                </p>
            </div>

            {error && (
                <div className="flex items-center text-red-600 text-sm mb-4 bg-red-50 p-2 rounded">
                    <AlertCircle className="w-4 h-4 mr-2" />
                    {error}
                </div>
            )}

            <button
                onClick={handleUpload}
                disabled={loading}
                className={`w-full flex items-center justify-center py-3 px-4 rounded-lg text-white font-semibold transition-colors ${loading ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
                    }`}
            >
                {loading ? (
                    <>
                        <Loader2 className="animate-spin mr-2 h-5 w-5" />
                        Processing...
                    </>
                ) : (
                    'Upload & Start Interview'
                )}
            </button>
        </div>
    );
};

export default Upload;
