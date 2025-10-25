import React, { useState, FormEvent, useEffect } from 'react';
import { generateImage } from '../services/geminiService';
import { Loader } from '../components/Loader';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';

export const DreamWeaver: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    transcript,
    isListening,
    startListening,
    stopListening,
    isSupported,
    error: speechError,
  } = useSpeechRecognition();

  useEffect(() => {
    setPrompt(transcript);
  }, [transcript]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isLoading) return;

    if (isListening) {
      stopListening();
    }

    setIsLoading(true);
    setError(null);
    setImageUrl(null);

    try {
      const url = await generateImage(prompt);
      setImageUrl(url);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-center mb-4 bg-gradient-to-r from-teal-400 to-blue-500 text-transparent bg-clip-text">Dream Weaver</h2>
      <p className="text-center text-gray-400 mb-6">Weave visions into reality. Describe anything you can imagine.</p>
      
      <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-2 md:gap-4 mb-6">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={isListening ? "Listening..." : "e.g., A neon hologram of a cat driving at top speed"}
          className="flex-grow bg-gray-800 border border-gray-600 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-teal-500"
          disabled={isLoading}
        />
        {isSupported && (
            <button
                type="button"
                onClick={isListening ? stopListening : startListening}
                className={`p-3 rounded-lg font-semibold transition-colors text-white flex items-center justify-center ${isListening ? 'bg-red-600 hover:bg-red-700 animate-pulse' : 'bg-teal-600 hover:bg-teal-700'}`}
                aria-label={isListening ? 'Stop listening' : 'Start listening'}
                disabled={isLoading}
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
            </button>
        )}
        <button type="submit" disabled={isLoading || !prompt.trim()} className="bg-teal-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-teal-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
          Generate Image
        </button>
      </form>

      <div className="flex justify-center items-center min-h-[40vh] bg-black bg-opacity-20 rounded-lg p-4">
        {isLoading && <Loader message="Weaving your dream..." />}
        {error && !isLoading && <p className="text-red-400 text-center">{error}</p>}
        {imageUrl && !isLoading && (
          <img src={imageUrl} alt={prompt} className="rounded-lg max-w-full max-h-[50vh] shadow-2xl" />
        )}
        {!isLoading && !error && !imageUrl && (
          <p className="text-gray-500">Your generated image will appear here.</p>
        )}
      </div>
       <div className="text-center mt-2">
        {speechError && <p className="text-yellow-400">Speech Recognition: {speechError}</p>}
      </div>
    </div>
  );
};
