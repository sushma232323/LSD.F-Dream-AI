
import React, { useState, FormEvent, useRef, useEffect } from 'react';
import { generateVideo, pollVideoOperation } from '../services/geminiService';
import { Loader } from '../components/Loader';
import { ApiKeySelector } from '../components/ApiKeySelector';

const POLLING_INTERVAL_MS = 10000;

const loadingMessages = [
  "Summoning digital muses...",
  "Warming up the rendering engine...",
  "Composing pixels into motion...",
  "This can take a few minutes, hang tight!",
  "Choreographing the digital ballet...",
  "Translating your vision into a video stream...",
];

export const VisionaryVideo: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState(loadingMessages[0]);
  const [isKeyReady, setIsKeyReady] = useState(false);

  const operationRef = useRef<any | null>(null);
  const pollIntervalRef = useRef<number | null>(null);
  const messageIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (messageIntervalRef.current) clearInterval(messageIntervalRef.current);
    };
  }, []);

  const handlePolling = () => {
    pollIntervalRef.current = window.setInterval(async () => {
      if (!operationRef.current) return;
      try {
        const updatedOp = await pollVideoOperation(operationRef.current);
        operationRef.current = updatedOp;

        if (updatedOp.done) {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          if (messageIntervalRef.current) clearInterval(messageIntervalRef.current);
          
          const downloadLink = updatedOp.response?.generatedVideos?.[0]?.video?.uri;
          if (downloadLink) {
            const finalUrl = `${downloadLink}&key=${process.env.API_KEY}`;
            setVideoUrl(finalUrl);
          } else {
            setError("Video generation complete, but no video URL was found.");
          }
          setIsLoading(false);
        }
      } catch (err) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        if (messageIntervalRef.current) clearInterval(messageIntervalRef.current);
        const errorMessage = err instanceof Error ? err.message : 'Polling failed.';
        if (errorMessage.includes("Requested entity was not found")) {
            setError("API Key error. Please re-select your API key.");
            setIsKeyReady(false); // Force re-selection
        } else {
            setError(`Error polling for video status: ${errorMessage}`);
        }
        setIsLoading(false);
      }
    }, POLLING_INTERVAL_MS);
  };
  
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !imageFile || isLoading) return;

    setIsLoading(true);
    setError(null);
    setVideoUrl(null);
    operationRef.current = null;

    messageIntervalRef.current = window.setInterval(() => {
        setLoadingMessage(prev => {
            const currentIndex = loadingMessages.indexOf(prev);
            const nextIndex = (currentIndex + 1) % loadingMessages.length;
            return loadingMessages[nextIndex];
        });
    }, 4000);

    try {
      const initialOp = await generateVideo(prompt, imageFile, aspectRatio);
      operationRef.current = initialOp;
      handlePolling();
    } catch (err) {
      if (messageIntervalRef.current) clearInterval(messageIntervalRef.current);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
       if (errorMessage.includes("API key not valid")) {
            setError("API Key error. Please re-select your API key.");
            setIsKeyReady(false); // Force re-selection
        } else {
            setError(errorMessage);
        }
      setIsLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImageFile(e.target.files[0]);
    }
  };

  if (!isKeyReady) {
    return <ApiKeySelector onKeySelected={() => setIsKeyReady(true)} />;
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-center mb-4 bg-gradient-to-r from-red-500 to-yellow-500 text-transparent bg-clip-text">Visionary Video</h2>
      <p className="text-center text-gray-400 mb-6">Craft cinematic shorts from text or an initial image.</p>
      
      <form onSubmit={handleSubmit} className="space-y-4 mb-6">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="A cat in a tiny business suit giving a presentation..."
          className="w-full h-24 bg-gray-800 border border-gray-600 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-red-500"
          disabled={isLoading}
        />
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-400 mb-1">Initial Image (Optional)</label>
            <input
              type="file"
              onChange={handleFileChange}
              accept="image/*"
              className="w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-700"
              disabled={isLoading}
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-400 mb-1">Aspect Ratio</label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16')}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg p-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
              disabled={isLoading}
            >
              <option value="16:9">16:9 (Landscape)</option>
              <option value="9:16">9:16 (Portrait)</option>
            </select>
          </div>
        </div>
        <button type="submit" disabled={isLoading || (!prompt.trim() && !imageFile)} className="w-full bg-red-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-red-700 disabled:bg-gray-500 disabled:cursor-not-allowed">
          Generate Video
        </button>
      </form>

      <div className="flex justify-center items-center min-h-[40vh] bg-black bg-opacity-20 rounded-lg p-4">
        {isLoading && <Loader message={loadingMessage} />}
        {error && <p className="text-red-400 text-center">{error}</p>}
        {videoUrl && !isLoading && (
          <video src={videoUrl} controls autoPlay loop className="rounded-lg max-w-full max-h-[50vh] shadow-2xl" />
        )}
        {!isLoading && !error && !videoUrl && (
          <p className="text-gray-500">Your generated video will appear here.</p>
        )}
      </div>
    </div>
  );
};
