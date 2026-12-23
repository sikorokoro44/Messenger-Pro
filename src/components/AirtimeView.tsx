import React, { useState } from 'react';
import { isValidEswatiniPhone, normalizeEswatiniPhone, validateAmount, buildAirtimeUssd, buildDataUssd, type Network } from '../lib/momo';

export function AirtimeView() {
  const [network, setNetwork] = useState<Network>('mtn');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [bundle, setBundle] = useState('');
  const [mode, setMode] = useState<'airtime' | 'data'>('airtime');

  const phoneOk = isValidEswatiniPhone(phone);
  const amountCheck = validateAmount(amount, 1, 1000);

  const openUssd = () => {
    if (!phoneOk) return;
    const p = normalizeEswatiniPhone(phone);
    const res = mode === 'airtime'
      ? buildAirtimeUssd(network, p, amountCheck.ok ? amountCheck.amount : 0)
      : buildDataUssd(network, p, bundle);
    window.open(res.tel, '_self');
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="text-sm font-semibold">Airtime and data top-up</div>
      <div className="text-xs text-muted">Opens the network USSD code. Free, no paid API.</div>
      <div className="flex gap-2">
        <button type="button" className={`px-3 py-2 rounded-xl text-sm ${mode === 'airtime' ? 'bg-accent text-white' : 'surface border border-line'}`} onClick={() => setMode('airtime')}>Airtime</button>
        <button type="button" className={`px-3 py-2 rounded-xl text-sm ${mode === 'data' ? 'bg-accent text-white' : 'surface border border-line'}`} onClick={() => setMode('data')}>Data bundle</button>
      </div>
      <select
        className="px-3 py-2 rounded-xl surface border border-line"
        value={network}
        onChange={(e) => setNetwork(e.target.value as Network)}
      >
        <option value="mtn">MTN Eswatini</option>
        <option value="eswatini-mobile">Eswatini Mobile</option>
      </select>
      <input
        className="px-3 py-2 rounded-xl surface border border-line"
        placeholder="Phone (+268 ...)"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      {!phoneOk && phone.length > 0 && <div className="text-xs text-red-500">Enter a valid Eswatini number</div>}
      {mode === 'airtime' ? (
        <input
          className="px-3 py-2 rounded-xl surface border border-line"
          placeholder="Amount (SZL)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      ) : (
        <input
          className="px-3 py-2 rounded-xl surface border border-line"
          placeholder="Bundle code (e.g. D5)"
          value={bundle}
          onChange={(e) => setBundle(e.target.value)}
        />
      )}
      <button
        type="button"
        className="px-3 py-2 rounded-xl bg-accent text-white text-sm disabled:opacity-50"
        disabled={!phoneOk || (mode === 'airtime' && !amountCheck.ok)}
        onClick={openUssd}
      >
        Open USSD
      </button>
    </div>
  );
}
