import React, { useState } from 'react';
import { BabyStation } from './components/BabyStation';
import { ParentStation } from './components/ParentStation';
import { AppRole } from './types';
import { Baby, Smartphone, ShieldCheck } from 'lucide-react';

const App: React.FC = () => {
  const [role, setRole] = useState<AppRole>(AppRole.NONE);

  if (role === AppRole.BABY) {
    return (
      <div className="h-full bg-slate-100 p-4 md:p-8 flex flex-col">
        <button 
          onClick={() => setRole(AppRole.NONE)}
          className="self-start mb-4 text-sm text-slate-500 hover:text-slate-800 underline"
        >
          &larr; Switch Mode
        </button>
        <BabyStation />
      </div>
    );
  }

  if (role === AppRole.PARENT) {
    return (
      <div className="h-full bg-slate-100 p-4 md:p-8 flex flex-col">
        <button 
          onClick={() => setRole(AppRole.NONE)}
          className="self-start mb-4 text-sm text-slate-500 hover:text-slate-800 underline"
        >
          &larr; Switch Mode
        </button>
        <ParentStation />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-8">
        <div className="space-y-2">
          <div className="flex justify-center mb-4">
            <div className="bg-blue-600 p-4 rounded-2xl shadow-lg shadow-blue-200">
              <ShieldCheck className="w-12 h-12 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">NannyAI</h1>
          <p className="text-slate-500">
            Intelligent Baby Monitor powered by Gemini. <br/>
            Select a role for this device.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <button
            onClick={() => setRole(AppRole.BABY)}
            className="group relative flex items-center p-6 bg-white border-2 border-slate-100 rounded-xl hover:border-blue-500 hover:shadow-lg transition-all text-left"
          >
            <div className="flex-shrink-0 w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center group-hover:bg-blue-100 transition-colors">
              <Baby className="w-7 h-7 text-blue-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-semibold text-slate-900">Baby Station</h3>
              <p className="text-sm text-slate-500">Place this device near the baby to monitor sounds.</p>
            </div>
          </button>

          <button
            onClick={() => setRole(AppRole.PARENT)}
            className="group relative flex items-center p-6 bg-white border-2 border-slate-100 rounded-xl hover:border-purple-500 hover:shadow-lg transition-all text-left"
          >
            <div className="flex-shrink-0 w-12 h-12 bg-purple-50 rounded-full flex items-center justify-center group-hover:bg-purple-100 transition-colors">
              <Smartphone className="w-7 h-7 text-purple-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-lg font-semibold text-slate-900">Parent Station</h3>
              <p className="text-sm text-slate-500">Carry this device to receive alerts and stream audio.</p>
            </div>
          </button>
        </div>

        <p className="text-xs text-slate-400 mt-8">
          Note: For this demo, open two tabs in the same browser to simulate two devices.
        </p>
      </div>
    </div>
  );
};

export default App;
