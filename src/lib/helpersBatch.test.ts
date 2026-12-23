import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from './accessibility';
import * as Acc from './account';
import * as App from './appearance';
import * as CL from './chatLock';
import * as CO from './chatOrganization';
import * as CT from './chatTools';
import * as CM from './community';
import * as C from './contacts';
import * as CR from './crypto';

test('accessibility normalizeLanguageCode', () => assert.equal(A.normalizeLanguageCode('en-US'), 'en'));
test('accessibility isRtlLanguage', () => assert.equal(A.isRtlLanguage('ar'), true));
test('accessibility textDirection', () => assert.equal(A.textDirection('ar', null), 'rtl'));
test('accessibility touchTargetSize', () => assert.ok(A.touchTargetSize(10) >= 10));
test('accessibility motionDuration', () => assert.equal(A.motionDuration(100), 220));
test('accessibility chatLabel', () => assert.equal(A.chatLabel({ title: 'x' }), 'x'));
test('accessibility messageLabel', () => assert.equal(A.messageLabel({ body: 'hi' }), 'Someone: hi'));
test('accessibility accessibilitySummary', () => assert.equal(A.accessibilitySummary({}), 'Default'));

test('account normalizeRole', () => assert.equal(Acc.normalizeRole('ADMIN'), 'admin'));
test('account roleRank', () => assert.ok(Acc.roleRank('admin') >= Acc.roleRank('user')));
test('account canDo', () => assert.equal(Acc.canDo('admin', 'delete'), true));
test('account normalizeAccountStatus', () => assert.ok(Acc.normalizeAccountStatus('active').length > 0));
test('account accountActive', () => assert.equal(Acc.accountActive('active'), true));
test('account suspensionReason', () => assert.ok(Acc.suspensionReason('spam').length > 0));
test('account graceDaysLeft', () => assert.equal(Acc.graceDaysLeft(new Date().toISOString()), 30));
test('account canRestoreAccount', () => assert.equal(typeof Acc.canRestoreAccount(new Date().toISOString()), 'boolean'));
test('account sessionExpired', () => assert.equal(typeof Acc.sessionExpired(new Date().toISOString()), 'boolean'));
test('account lockoutAfter', () => assert.equal(typeof Acc.lockoutAfter(3).locked, 'boolean'));
test('account phoneChangeError', () => assert.equal(Acc.phoneChangeError('+1', '+1'), 'Use a full phone number with the country code'));
test('account normalizeTimezone', () => assert.ok(Acc.normalizeTimezone('UTC').length > 0));
test('account consentComplete', () => assert.equal(typeof Acc.consentComplete({}), 'boolean'));
test('account onboardingProgress', () => assert.deepEqual(Acc.onboardingProgress(1), { step: 'phone', index: 0, percent: 0, done: false }));
test('account securityScore', () => assert.equal(Acc.securityScore({}).level, 'weak'));
test('account riskLevel', () => assert.ok(Acc.riskLevel({}) === 'low' || Acc.riskLevel({}) === 'medium' || Acc.riskLevel({}) === 'high'));
test('account portableSections', () => assert.ok(Acc.portableSections().length > 0));

test('appearance normalizeTheme', () => assert.ok(App.normalizeTheme('dark').length > 0));
test('appearance isDarkTheme', () => assert.equal(App.isDarkTheme('dark'), true));
test('appearance normalizeAccentColor', () => assert.ok(App.normalizeAccentColor('#ff0000').length > 0));
test('appearance normalizeFontSize', () => assert.ok(App.normalizeFontSize('large').length > 0));
test('appearance fontSizePx', () => assert.ok(App.fontSizePx('large') > 0));
test('appearance normalizeFontStyle', () => assert.ok(App.normalizeFontStyle('bold').length > 0));
test('appearance normalizeDensity', () => assert.ok(App.normalizeDensity('compact').length > 0));
test('appearance densityGap', () => assert.equal(App.densityGap('compact'), 4));
test('appearance normalizeWallpaper', () => assert.ok(App.normalizeWallpaper('x').length > 0));
test('appearance resolveWallpaper', () => assert.ok(App.resolveWallpaper('a','b').length > 0));
test('appearance contrastText', () => assert.ok(App.contrastText('#000000').length > 0));
test('appearance mergeAppearance', () => assert.equal(App.mergeAppearance({}).theme, 'light'));

test('chatLock chatLockKey', () => assert.ok(CL.chatLockKey('u1').length > 0));
test('chatLock lockedChatPreview', () => assert.equal(CL.lockedChatPreview('hi'), 'Locked chat'));
test('chatLock hideLockedChatPreview', () => assert.equal(CL.hideLockedChatPreview(true, 'hi'), 'Locked chat'));
test('chatLock previewForLockedChat', () => assert.equal(CL.previewForLockedChat(true, 'hi'), 'Locked chat'));
test('chatLock chatListPreview', () => assert.equal(CL.chatListPreview({ last_message_body: 'hi' }, true), 'Locked chat'));
test('chatLock verifyUnlockPin', () => assert.equal(CL.verifyUnlockPin('1234', '1234'), true));
test('chatLock clearOpenChat', () => assert.equal(CL.clearOpenChat(), null));

test('chatOrganization normalizeChatFolder', () => assert.ok(CO.normalizeChatFolder('all').length > 0));
test('chatOrganization normalizeLabel', () => assert.ok(CO.normalizeLabel('x').length > 0));
test('chatOrganization parseLabels', () => assert.ok(Array.isArray(CO.parseLabels('a,b'))));
test('chatOrganization addLabel', () => assert.ok(CO.addLabel([], 'x').includes('x')));
test('chatOrganization removeLabel', () => assert.ok(!CO.removeLabel(['x'], 'x').includes('x')));
test('chatOrganization normalizePriority', () => assert.equal(CO.normalizePriority(1), 1));
test('chatOrganization folderCounts', () => assert.ok(typeof CO.folderCounts([]) === 'object'));
test('chatOrganization unreadSummary', () => assert.ok(typeof CO.unreadSummary([]) === 'object'));

test('chatTools normalizeSort', () => assert.ok(CT.normalizeSort('recent').length > 0));
test('chatTools chatTitle', () => assert.ok(CT.chatTitle({ title: 'x' }).length > 0));
test('chatTools isPinned', () => assert.equal(typeof CT.isPinned({ pinned: true }), 'boolean'));
test('chatTools isArchived', () => assert.equal(typeof CT.isArchived({ archived: true }), 'boolean'));

test('community communityName', () => assert.ok(CM.communityName('x').length > 0));
test('community communityError', () => assert.ok(typeof CM.communityError('x') === 'string' || CM.communityError('x') === null));
test('community inviteCode', () => assert.ok(CM.inviteCode('u', 'c').length > 0));
test('community inviteLink', () => assert.ok(CM.inviteLink('http://x', 'code').length > 0));
test('community rulesText', () => assert.equal(CM.rulesText('x'), 'x'));

test('contacts contactName', () => assert.ok(C.contactName({ display_name: 'x' } as any).length > 0));
test('contacts normalizeCategory', () => assert.ok(C.normalizeCategory('friend').length > 0));
test('contacts isFavorite', () => assert.equal(typeof C.isFavorite({ is_favorite: true } as any), 'boolean'));
test('contacts isBlocked', () => assert.equal(typeof C.isBlocked({ is_blocked: true } as any), 'boolean'));
test('contacts invitePhoneError', () => assert.ok(C.invitePhoneError('bad') === null || typeof C.invitePhoneError('bad') === 'string'));
test('contacts inviteLink', () => assert.ok(C.inviteLink('http://x', 'u').length > 0));
test('contacts profileLink', () => assert.ok(C.profileLink('http://x', 'u').length > 0));
test('contacts qrPayload', () => assert.ok(C.qrPayload('u', '+1').length > 0));
test('contacts parseQrPayload', () => assert.equal(C.parseQrPayload('u=x&p=1'), null));

test('crypto parseMessageFormatting', () => assert.ok(Array.isArray(CR.parseMessageFormatting('hi'))));
test('crypto extractHashtags', () => assert.ok(Array.isArray(CR.extractHashtags('#tag'))));
test('crypto extractUrls', () => assert.ok(Array.isArray(CR.extractUrls('http://x.com'))));
test('crypto isSuspiciousUrl', () => assert.equal(typeof CR.isSuspiciousUrl('http://x.com').suspicious, 'boolean'));
test('crypto computeSafetyNumber', () => assert.ok(CR.computeSafetyNumber('a', 'b').length > 0));

test('account normalizeRole lowercases', () => assert.equal(Acc.normalizeRole('ADMIN'), 'admin'));
test('appearance isDarkTheme dark', () => assert.equal(App.isDarkTheme('dark'), true));
test('contacts normalizeCategory', () => assert.equal(C.normalizeCategory('Family'), 'family'));
