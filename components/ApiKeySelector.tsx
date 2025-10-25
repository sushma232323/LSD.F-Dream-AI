
import React, { useState, useEffect, useCallback } from 'react';

interface ApiKeySelectorProps {
  onKeySelected: () => void;
}

// This is a mock of the aistudio object for environments where it might not exist.
// In the target environment, window.aistudio will be provided.
if (typeof window !== 'undefined' && !(window as any).aistudio) {
    console.log("Mocking window.aistudio for development.");
    (window as any).aistudio = {
        hasSelectedApiKey: async () => {
            return localStorage.getItem('aistudio_api_key_selected') === 'true';
        },
        openSelectKey: async () => {
            console.log("Opening mock API key selection dialog.");
            localStorage.setItem('aistudio_api_key_selected', 'true');
            return new Promise(resolve => setTimeout(() => resolve(true), 500));
        },
    };
}


export const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onKeySelected }) => {
    const [isKeySelected, setIsKeySelected] = useState(false);
    const [isChecking, setIsChecking] = useState(true);
    
    const checkApiKey = useCallback(async () => {
      setIsChecking(true);
      try {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        if (hasKey) {
            setIsKeySelected(true);
            onKeySelected();
        }
      } catch (error) {
        console.error("Error checking for API key:", error);
      } finally {
        setIsChecking(false);
      }
    }, [onKeySelected]);

    useEffect(() => {
        checkApiKey();
    }, [checkApiKey]);

    const handleSelectKey = async () => {
        try {
            await (window as any).aistudio.openSelectKey();
            // Assume success and proceed. Race condition is handled by re-instantiating GoogleGenAI before each call.
            setIsKeySelected(true);
            onKeySelected();
        } catch (error) {
            console.error("Error opening API key selection:", error);
        }
    };
    
    if (isChecking) {
        return (
            <div className="text-center p-8 bg-gray-800 rounded-lg">
                <p>Verifying API key status...</p>
            </div>
        );
    }
    
    if (!isKeySelected) {
        return (
            <div className="text-center p-8 bg-gray-800 rounded-lg shadow-lg flex flex-col items-center">
                <h3 className="text-2xl font-bold mb-4 text-purple-400">API Key Required for Video Generation</h3>
                <p className="mb-6 text-gray-300">
                    The Veo video generation model requires you to select an API key. This is a mandatory step.
                    Please note that video generation may incur costs.
                </p>
                <a 
                    href="https://ai.google.dev/gemini-api/docs/billing" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-blue-400 hover:underline mb-6"
                >
                    Learn more about billing
                </a>
                <button
                    onClick={handleSelectKey}
                    className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-lg transition-transform transform hover:scale-105"
                >
                    Select API Key
                </button>
            </div>
        );
    }

    return null; // Don't render anything if the key is selected
};
