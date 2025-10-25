
import React, { useState, FormEvent, useRef, useEffect } from 'react';
import { generateSpeech } from '../services/geminiService';
import { decode, decodeAudioData } from '../services/audioUtils';
import { Loader } from '../components/Loader';

export const VoiceSynth: React.FC = () => {
  const [text, setText] = useState('Hello! I am an AI voice. Have a wonderful day!');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    // Initialize AudioContext on user interaction (or component mount)
    if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    return () => {
        audioContextRef.current?.close();
        audioContextRef.current = null;
    };
  }, []);

  const playAudio = async (base64Audio: string) => {
    if (!audioContextRef.current) return;
    if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
    }
    const decodedBytes = decode(base64Audio);
    const audioBuffer = await decodeAudioData(decodedBytes, audioContextRef.current, 24000, 1);
    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    source.start();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);
    
    try {
      const audioData = await generateSpeech(text);
      if (audioData) {
        await playAudio(audioData);
      } else {
        setError("Received empty audio data from API.");
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-center mb-4 bg-gradient-to-r from-pink-400 to-orange-500 text-transparent bg-clip-text">Voice Synth</h2>
      <p className="text-center text-gray-400 mb-6">Breathe life into text with AI-powered speech synthesis.</p>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter text to synthesize..."
          className="w-full h-40 bg-gray-800 border border-gray-600 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-pink-500"
          disabled={isLoading}
        />
        <button type="submit" disabled={isLoading || !text.trim()} className="w-full bg-pink-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-pink-700 disabled:bg-gray-500 disabled:cursor-not-allowed flex justify-center items-center">
          {isLoading ? <Loader message="Synthesizing..."/> : 'Generate & Play Speech'}
        </button>
      </form>
      {error && <p className="text-red-400 mt-2 text-center">{error}</p>}
    </div>
  );
};
