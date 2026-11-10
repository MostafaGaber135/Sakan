import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hasArabicTranslation, translateMessage } from '@/lib/i18n/messages';

const SOURCE_ROOT = join(process.cwd(), 'src');
const SKIPPED_FOLDERS = new Set(['generated', 'i18n']);

// Where user-facing messages are written: thrown errors, form states and validation rules.
const MESSAGE_SITE =
  /(?:Error\(|\berror:\s*|\bmessage:\s*|\.(?:min|max|length|regex)\([^,()]+,\s*|z\.email\()(['"])((?:(?!\1)[^\\\n])+)\1/g;

function sourceFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) {
      return SKIPPED_FOLDERS.has(name) ? [] : sourceFiles(path);
    }
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

function looksLikeSentence(text: string) {
  return /^[A-Z]/.test(text) && /\s/.test(text) && /[.!?]$/.test(text);
}

function messagesInSource() {
  return sourceFiles(SOURCE_ROOT).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(MESSAGE_SITE)]
      .map((match) => match[2])
      .filter(looksLikeSentence)
      .map((message) => ({ file: file.slice(SOURCE_ROOT.length + 1), message })),
  );
}

describe('message translations', () => {
  it('every message the app shows has an Arabic translation', () => {
    const found = messagesInSource();
    // Guards the scan itself: if the pattern stopped matching, an empty list would pass.
    expect(found.length).toBeGreaterThan(80);
    const missing = found.filter(({ message }) => !hasArabicTranslation(message));
    expect(missing).toEqual([]);
  });

  it('fills numbers and names into translated messages', () => {
    expect(translateMessage('Too many attempts. Try again in 5 minutes.', 'ar')).toBe(
      'محاولات كثيرة. حاول مرة أخرى بعد 5 دقيقة.',
    );
    expect(translateMessage('Invitation sent to nour@example.com.', 'ar')).toBe(
      'تم إرسال الدعوة إلى nour@example.com.',
    );
    expect(
      translateMessage(
        'Password needs: uppercase and lowercase letters, at least one number.',
        'ar',
      ),
    ).toBe('كلمة المرور تحتاج إلى: حروف كبيرة وصغيرة، رقم واحد على الأقل.');
  });

  it('leaves English as it is, and unknown messages untouched', () => {
    expect(translateMessage('Unit not found.', 'en')).toBe('Unit not found.');
    expect(translateMessage('Something new.', 'ar')).toBe('Something new.');
  });
});
