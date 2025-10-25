
import React from 'react';

export const Header: React.FC = () => {
  return (
    <header className="p-4 md:p-6 text-center">
      <h1 className="text-4xl md:text-5xl font-bold bg-gradient-to-r from-purple-400 via-pink-500 to-red-500 text-transparent bg-clip-text">
        Lucid Dream AI
      </h1>
      <p className="text-gray-300 mt-2">Your Portal to Generative Worlds</p>
    </header>
  );
};
