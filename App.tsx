
import React, { useState, useCallback } from 'react';
import { Header } from './components/Header';
import { TabButton } from './components/TabButton';
import { CosmicChat } from './features/CosmicChat';
import { DreamWeaver } from './features/DreamWeaver';
import { VisionaryVideo } from './features/VisionaryVideo';
import { EchoScribe } from './features/EchoScribe';
import { VoiceSynth } from './features/VoiceSynth';

type Feature = 'chat' | 'image' | 'video' | 'live' | 'tts';

const App: React.FC = () => {
  const [activeFeature, setActiveFeature] = useState<Feature>('chat');

  const renderFeature = useCallback(() => {
    switch (activeFeature) {
      case 'chat':
        return <CosmicChat />;
      case 'image':
        return <DreamWeaver />;
      case 'video':
        return <VisionaryVideo />;
      case 'live':
        return <EchoScribe />;
      case 'tts':
        return <VoiceSynth />;
      default:
        return <CosmicChat />;
    }
  }, [activeFeature]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900 to-blue-900 text-gray-100 font-sans">
      <Header />
      <main className="container mx-auto p-4 md:p-6">
        <div className="mb-6 bg-black bg-opacity-20 backdrop-blur-md rounded-xl p-2 md:p-3 flex flex-wrap justify-center gap-2">
          <TabButton
            label="Cosmic Chat"
            isActive={activeFeature === 'chat'}
            onClick={() => setActiveFeature('chat')}
          />
          <TabButton
            label="Dream Weaver (Image)"
            isActive={activeFeature === 'image'}
            onClick={() => setActiveFeature('image')}
          />
          <TabButton
            label="Visionary Video"
            isActive={activeFeature === 'video'}
            onClick={() => setActiveFeature('video')}
          />
          <TabButton
            label="Echo Scribe (Live & Transcribe)"
            isActive={activeFeature === 'live'}
            onClick={() => setActiveFeature('live')}
          />
          <TabButton
            label="Voice Synth (TTS)"
            isActive={activeFeature === 'tts'}
            onClick={() => setActiveFeature('tts')}
          />
        </div>

        <div className="bg-black bg-opacity-30 backdrop-blur-lg rounded-2xl shadow-2xl p-4 md:p-8 min-h-[60vh]">
          {renderFeature()}
        </div>
      </main>
      <footer className="text-center p-4 text-xs text-gray-400">
        <p>Lucid Dream AI © 2024. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default App;
