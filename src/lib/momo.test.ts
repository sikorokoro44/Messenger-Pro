import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from './momo';

test('MoMo helpers: phone check', () => {
  assert.equal(M.normalizeEswatiniPhone('+268 76 123 456'), '+26876123456');
  assert.equal(M.normalizeEswatiniPhone('26876123456'), '+26876123456');
  assert.equal(M.normalizeEswatiniPhone('76123456'), '+26876123456');
  assert.equal(M.normalizeEswatiniPhone('1234'), '');
  assert.equal(M.normalizeEswatiniPhone(''), '');
  assert.equal(M.isValidEswatiniPhone('76123456'), true);
  assert.equal(M.isValidEswatiniPhone('1234'), false);
});

test('MoMo helpers: amount limits', () => {
  assert.equal(M.validateAmount('50').ok, true);
  assert.equal(M.validateAmount('50').amount, 50);
  assert.equal(M.validateAmount('0').ok, false);
  assert.equal(M.validateAmount('0').error, 'Minimum is 1 SZL');
  assert.equal(M.validateAmount('99999').ok, false);
  assert.equal(M.validateAmount('99999').error, 'Maximum is 10000 SZL');
  assert.equal(M.validateAmount('abc').ok, false);
  assert.equal(M.validateAmount('abc').error, 'Enter an amount');
  assert.equal(M.formatSz(50), 'SZL 50.00');
});

test('MoMo helpers: USSD and request text', () => {
  const air = M.buildAirtimeUssd('mtn', '76123456', 10);
  assert.equal(air.code, '*136*76123456*10#');
  assert.match(air.tel, /^tel:/);
  const data = M.buildDataUssd('eswatini-mobile', '76123456', 'D5');
  assert.equal(data.code, '*123*76123456*D5#');
  const link = M.buildMomoPayLink('76123456', 25);
  assert.match(link, /^tel:/);
  const text = M.buildMomoRequestText({ amount: 50, phone: '+26876123456', reason: 'lunch', requester: 'Sam' });
  assert.match(text, /SZL 50\.00/);
  assert.match(text, /Reason: lunch/);
  assert.match(text, /From Sam/);
  assert.equal(M.buildShareText('  hi  '), 'hi');
});
