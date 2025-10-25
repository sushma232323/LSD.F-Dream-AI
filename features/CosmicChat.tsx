import React, { useState, FormEvent, useEffect } from 'react';
import { generateText, generateGroundedSearch, generateGroundedMaps } from '../services/geminiService';
import { Loader } from '../components/Loader';
import { GroundingChunk } from '../types';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';

interface Message {
  sender: 'user' | 'ai';
  text: string;
  chunks?: GroundingChunk[];
}

type GroundingMode = 'none' | 'search' | 'maps';

export const CosmicChat: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [groundingMode, setGroundingMode] = useState<GroundingMode>('none');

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

    const userMessage: Message = { sender: 'user', text: prompt };
    setMessages(prev => [...prev, userMessage]);
    setPrompt('');
    setIsLoading(true);
    setError(null);

    try {
      let response;
      if (groundingMode === 'search') {
        response = await generateGroundedSearch(prompt);
      } else if (groundingMode === 'maps') {
        const location = await new Promise<{ latitude: number, longitude: number }>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            pos => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
            err => reject(err)
          );
        });
        response = await generateGroundedMaps(prompt, location);
      } else {
        response = await generateText(prompt);
      }
      
      const aiMessage: Message = {
        sender: 'ai',
        text: response.text,
        chunks: response.candidates?.[0]?.groundingMetadata?.groundingChunks as GroundingChunk[] || []
      };
      setMessages(prev => [...prev, aiMessage]);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(errorMessage);
      setMessages(prev => [...prev, { sender: 'ai', text: `Error: ${errorMessage}` }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-center mb-4 bg-gradient-to-r from-purple-400 to-pink-500 text-transparent bg-clip-text">Cosmic Chat</h2>
      <p className="text-center text-gray-400 mb-6">Engage in conversation, or ground your queries with real-time Search and Maps data.</p>
      
      <div className="flex justify-center gap-4 mb-4">
        <button onClick={() => setGroundingMode('none')} className={`px-4 py-2 rounded-lg ${groundingMode === 'none' ? 'bg-purple-600' : 'bg-gray-700'}`}>Standard</button>
        <button onClick={() => setGroundingMode('search')} className={`px-4 py-2 rounded-lg ${groundingMode === 'search' ? 'bg-purple-600' : 'bg-gray-700'}`}>Search Grounded</button>
        <button onClick={() => setGroundingMode('maps')} className={`px-4 py-2 rounded-lg ${groundingMode === 'maps' ? 'bg-purple-600' : 'bg-gray-700'}`}>Maps Grounded</button>
      </div>
      
      <div className="h-[50vh] overflow-y-auto p-4 bg-black bg-opacity-20 rounded-lg mb-4 space-y-4">
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-xl p-3 rounded-xl ${msg.sender === 'user' ? 'bg-blue-600' : 'bg-gray-700'}`}>
              <p className="whitespace-pre-wrap">{msg.text}</p>
              {msg.chunks && msg.chunks.length > 0 && (
                <div className="mt-2 border-t border-gray-500 pt-2">
                  <h4 className="text-sm font-semibold text-gray-300">Sources:</h4>
                  <ul className="text-xs list-disc pl-5">
                    {msg.chunks.map((chunk, i) => (
                      <li key={i}>
                        {chunk.web && <a href={chunk.web.uri} target="_blank" rel="noopener noreferrer" className="text-blue-300 hover:underline">{chunk.web.title}</a>}
                        {chunk.maps && <a href={chunk.maps.uri} target="_blank" rel="noopener noreferrer" className="text-blue-300 hover:underline">{chunk.maps.title}</a>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && <div className="flex justify-start"><Loader message="Thinking..." /></div>}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 md:gap-4">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={isListening ? 'Listening...' : 'Ask the cosmos...'}
          className="flex-grow bg-gray-800 border border-gray-600 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-purple-500"
          disabled={isLoading}
        />
        {isSupported && (
          <button
            type="button"
            onClick={isListening ? stopListening : startListening}
            className={`p-3 rounded-lg font-semibold transition-colors text-white ${isListening ? 'bg-red-600 hover:bg-red-700 animate-pulse' : 'bg-purple-600 hover:bg-purple-700'}`}
            aria-label={isListening ? 'Stop listening' : 'Start listening'}
            disabled={isLoading}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </button>
        )}
        <button type="submit" disabled={isLoading || !prompt.trim()} className="bg-purple-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
          Send
        </button>
      </form>
      <div className="text-center mt-2">
        {error && <p className="text-red-400">{error}</p>}
        {speechError && <p className="text-yellow-400">Speech Recognition: {speechError}</p>}
      </div>
    </div>
  );
};
