import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// PKG-F1 / F-CHT-001 (AD-006): gameplay chat is posted through SWSEChat. The v13 document-api wrapper createChatMessage() is SWSEChat's own transport;
// no other runtime module imports it, so no gameplay chat path can bypass the chat authority.
const files = execFileSync('git', ['ls-files', 'scripts', 'index.js'], { encoding: 'utf8' }).split('\n').filter(f => f.endsWith('.js'));
const allowed = new Set(['scripts/chat/swse-chat.js', 'scripts/core/document-api-v13.js']);
const offenders = files.filter(f => !allowed.has(f)).filter(f => /createChatMessage\s*[,}]\s*(?:from|=)|\{\s*createChatMessage\s*\}\s*(?:=|from)|import\s*\{[^}]*\bcreateChatMessage\b[^}]*\}\s*from/.test(readFileSync(f, 'utf8')));
assert.deepEqual(offenders, [], `modules that bypass SWSEChat via the document-api wrapper: ${offenders.join(', ')}`);
console.log('chat single-authority callers: ok');
