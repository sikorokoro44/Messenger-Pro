import React, { useState } from 'react';
import { MoMoView } from './MoMoView';
import { AirtimeView } from './AirtimeView';

export function MoneyView() {
  const [tab, setTab] = useState<'momo' | 'airtime'>('momo');
  return (
    <div className="flex flex-col h-full">
      <div className="flex gap-2 p-3 border-b border-line">
        <button
          type="button"
          className={`px-3 py-2 rounded-xl text-sm ${tab === 'momo' ? 'bg-accent text-white' : 'surface border border-line'}`}
          onClick={() => setTab('momo')}
        >
          MoMo
        </button>
        <button
          type="button"
          className={`px-3 py-2 rounded-xl text-sm ${tab === 'airtime' ? 'bg-accent text-white' : 'surface border border-line'}`}
          onClick={() => setTab('airtime')}
        >
          Airtime
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {tab === 'momo' ? <MoMoView /> : <AirtimeView />}
      </div>
    </div>
  );
}
