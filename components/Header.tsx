
import React from 'react';
import { BrainCircuitIcon } from './icons';

export const Header: React.FC = () => {
  return (
    <header className="bg-white shadow-sm">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-center py-4">
          <BrainCircuitIcon className="h-8 w-8 text-emerald-500" />
          <h1 className="ml-3 text-2xl font-bold text-gray-800 tracking-tight">
            AI Longevity Coach
          </h1>
        </div>
      </div>
    </header>
  );
};
