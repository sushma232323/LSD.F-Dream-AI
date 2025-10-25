import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { decode, decodeAudioData, createPcmBlob } from '../services/audioUtils';
import { transcribeAudio } from '../services/geminiService';
import { Loader } from '../components/Loader';

type Mode = 'live' | 'transcribe';
type LiveStatus = 'idle' | 'connecting' | 'active' | 'error';
type TranscribeStatus = 'idle' | 'recording' | 'processing' | 'done' | 'error';

export const EchoScribe: React.FC = () => {
  const [mode, setMode] = useState<Mode>('live');
  
  // Live State
  const [liveStatus, setLiveStatus] = useState<LiveStatus>('idle');
  const [transcription, setTranscription] = useState<{ user: string; model: string; history: string[] }>({ user: '', model: '', history: [] });
  
  // Live Refs
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const microphoneStreamRef = useRef<MediaStream | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const mediaStreamSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const outputSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  // Transcription State
  const [transcribeStatus, setTranscribeStatus] = useState<TranscribeStatus>('idle');
  const [transcribedText, setTranscribedText] = useState('');
  const [transcribeError, setTranscribeError] = useState('');

  // Transcription Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const cleanupLive = useCallback(() => {
    sessionPromiseRef.current?.then(session => session.close()).catch(console.error);
    sessionPromiseRef.current = null;

    microphoneStreamRef.current?.getTracks().forEach(track => track.stop());
    microphoneStreamRef.current = null;
    
    scriptProcessorRef.current?.disconnect();
    scriptProcessorRef.current = null;
    
    mediaStreamSourceRef.current?.disconnect();
    mediaStreamSourceRef.current = null;
    
    inputAudioContextRef.current?.close().catch(console.error);
    inputAudioContextRef.current = null;
    
    outputAudioContextRef.current?.close().catch(console.error);
    outputAudioContextRef.current = null;
    
    outputSourcesRef.current.forEach(source => source.stop());
    outputSourcesRef.current.clear();
    
    setLiveStatus('idle');
  }, []);

  useEffect(() => {
    return () => cleanupLive();
  }, [cleanupLive]);

  const startLiveConversation = async () => {
    if (liveStatus !== 'idle') return;
    setLiveStatus('connecting');
    setTranscription({ user: '', model: '', history: [] });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      microphoneStreamRef.current = stream;

      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      nextStartTimeRef.current = 0;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      sessionPromiseRef.current = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          // FIX: Use Modality.AUDIO enum instead of string literal 'AUDIO' as per API guidelines.
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            const source = inputAudioContextRef.current!.createMediaStreamSource(stream);
            mediaStreamSourceRef.current = source;

            const scriptProcessor = inputAudioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;

            scriptProcessor.onaudioprocess = (audioEvent) => {
              const inputData = audioEvent.inputBuffer.getChannelData(0);
              const pcmBlob = createPcmBlob(inputData);
              sessionPromiseRef.current?.then(session => session.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputAudioContextRef.current!.destination);
            setLiveStatus('active');
          },
          onmessage: async (message: LiveServerMessage) => {
            // Handle audio playback
            const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (audioData && outputAudioContextRef.current) {
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputAudioContextRef.current.currentTime);
              const audioBuffer = await decodeAudioData(decode(audioData), outputAudioContextRef.current, 24000, 1);
              const source = outputAudioContextRef.current.createBufferSource();
              source.buffer = audioBuffer;
              source.connect(outputAudioContextRef.current.destination);
              source.addEventListener('ended', () => outputSourcesRef.current.delete(source));
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += audioBuffer.duration;
              outputSourcesRef.current.add(source);
            }

            // Handle interruption
            if (message.serverContent?.interrupted) {
              outputSourcesRef.current.forEach(s => s.stop());
              outputSourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }

            // Handle transcriptions
            if (message.serverContent?.inputTranscription) {
              setTranscription(prev => ({ ...prev, user: prev.user + message.serverContent!.inputTranscription!.text }));
            }
            if (message.serverContent?.outputTranscription) {
              setTranscription(prev => ({ ...prev, model: prev.model + message.serverContent!.outputTranscription!.text }));
            }
            if (message.serverContent?.turnComplete) {
              setTranscription(prev => {
                const history = [...prev.history];
                if(prev.user.trim()) history.push(`You: ${prev.user.trim()}`);
                if(prev.model.trim()) history.push(`AI: ${prev.model.trim()}`);
                return { user: '', model: '', history };
              });
            }
          },
          onerror: (e: ErrorEvent) => {
            console.error('Live session error:', e);
            setLiveStatus('error');
            cleanupLive();
          },
          onclose: () => {
            cleanupLive();
          }
        }
      });
    } catch (err) {
      console.error("Failed to start live session:", err);
      setLiveStatus('error');
    }
  };

  const startRecording = async () => {
    setTranscribeStatus('recording');
    setTranscribedText('');
    setTranscribeError('');
    audioChunksRef.current = [];
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorderRef.current = new MediaRecorder(stream);
        mediaRecorderRef.current.ondataavailable = (event) => {
            audioChunksRef.current.push(event.data);
        };
        mediaRecorderRef.current.start();
    } catch(err) {
        setTranscribeError('Could not access microphone.');
        setTranscribeStatus('error');
    }
  };

  const stopRecording = () => {
      if(mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.onstop = async () => {
              setTranscribeStatus('processing');
              const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
              try {
                  const text = await transcribeAudio(audioBlob as File);
                  setTranscribedText(text);
                  setTranscribeStatus('done');
              } catch(err) {
                  setTranscribeError('Failed to transcribe audio.');
                  setTranscribeStatus('error');
              }
              mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop());
          };
          mediaRecorderRef.current.stop();
      }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-center mb-2 bg-gradient-to-r from-green-400 to-cyan-500 text-transparent bg-clip-text">Echo Scribe</h2>
      <p className="text-center text-gray-400 mb-6">Converse in real-time or record and transcribe your thoughts.</p>
      
      <div className="flex justify-center gap-4 mb-4 border-b border-gray-700 pb-4">
        <button onClick={() => setMode('live')} className={`px-4 py-2 rounded-lg ${mode === 'live' ? 'bg-cyan-600' : 'bg-gray-700'}`}>Live Conversation</button>
        <button onClick={() => setMode('transcribe')} className={`px-4 py-2 rounded-lg ${mode === 'transcribe' ? 'bg-cyan-600' : 'bg-gray-700'}`}>Transcribe Audio</button>
      </div>

      {mode === 'live' && (
        <div className="text-center">
            {liveStatus === 'idle' && <button onClick={startLiveConversation} className="px-6 py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700">Start Conversation</button>}
            {liveStatus === 'connecting' && <p>Connecting...</p>}
            {liveStatus === 'active' && <button onClick={cleanupLive} className="px-6 py-3 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700">End Conversation</button>}
            {liveStatus === 'error' && <p className="text-red-400">Connection error. Please try again.</p>}
            <div className="mt-4 h-[40vh] overflow-y-auto p-4 bg-black bg-opacity-20 rounded-lg text-left space-y-2">
                {transcription.history.map((line, i) => <p key={i} className={line.startsWith('You:') ? 'text-cyan-300' : 'text-green-300'}>{line}</p>)}
                {transcription.user && <p className="text-cyan-300 italic">You: {transcription.user}</p>}
                {transcription.model && <p className="text-green-300 italic">AI: {transcription.model}</p>}
            </div>
        </div>
      )}

      {mode === 'transcribe' && (
        <div className="text-center">
            {(transcribeStatus === 'idle' || transcribeStatus === 'done' || transcribeStatus === 'error') && <button onClick={startRecording} className="px-6 py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700">Start Recording</button>}
            {transcribeStatus === 'recording' && <button onClick={stopRecording} className="px-6 py-3 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 animate-pulse">Stop Recording</button>}
            {transcribeStatus === 'processing' && <Loader message="Transcribing..." />}

            <div className="mt-4 min-h-[20vh] p-4 bg-black bg-opacity-20 rounded-lg text-left">
              {transcribedText && <p>{transcribedText}</p>}
              {transcribeError && <p className="text-red-400">{transcribeError}</p>}
              {!transcribedText && !transcribeError && transcribeStatus !== 'processing' && <p className="text-gray-500">Your transcription will appear here.</p>}
            </div>
        </div>
      )}
    </div>
  );
};