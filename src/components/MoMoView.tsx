import React, { useState } from 'react';
import { isValidEswatiniPhone, normalizeEswatiniPhone, validateAmount, buildMomoRequestText, buildMomoPayLink, formatSz } from '../lib/momo';

export function MoMoView() {
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');

  const phoneOk = isValidEswatiniPhone(phone);
  const amountCheck = validateAmount(amount);

  const request = () => {
    if (!phoneOk || !amountCheck.ok) return;
    const p = normalizeEswatiniPhone(phone);
    const text = buildMomoRequestText({ amount: amountCheck.amount, phone: p, reason, requester: 'me' });
    setMsg(text);
  };

  const pay = () => {
    if (!phoneOk || !amountCheck.ok) return;
    const p = normalizeEswatiniPhone(phone);
    window.open(buildMomoPayLink(p, amountCheck.amount), '_self');
  };

  return (
    <div className="flex flex-col gap-3 p-4">
      <div className="text-sm font-semibold">MoMo money request</div>
      <div className="text-xs text-muted">
        This opens the MoMo USSD code on your phone. No real money moves here yet; a real payout needs the owner's merchant account.
      </div>
      <input
        className="px-3 py-2 rounded-xl surface border border-line"
        placeholder="Phone (+268 ...)"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      {!phoneOk && phone.length > 0 && <div className="text-xs text-red-500">Enter a valid Eswatini number</div>}
      <input
        className="px-3 py-2 rounded-xl surface border border-line"
        placeholder="Amount (SZL)"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      {!amountCheck.ok && amount.length > 0 && <div className="text-xs text-red-500">{amountCheck.error}</div>}
      <input
        className="px-3 py-2 rounded-xl surface border border-line"
        placeholder="Reason (optional)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <div className="flex gap-2">
        <button
          type="button"
          className="px-3 py-2 rounded-xl bg-accent text-white text-sm disabled:opacity-50"
          disabled={!phoneOk || !amountCheck.ok}
          onClick={request}
        >
          Request money
        </button>
        <button
          type="button"
          className="px-3 py-2 rounded-xl surface border border-line text-sm disabled:opacity-50"
          disabled={!phoneOk || !amountCheck.ok}
          onClick={pay}
        >
          Send money
        </button>
      </div>
      {msg && <div className="text-xs surface border border-line rounded-xl p-3">{msg}</div>}
      {amountCheck.ok && <div className="text-xs text-muted">Amount: {formatSz(amountCheck.amount)}</div>}
    </div>
  );
}
