import { describe, expect, it } from 'vitest';
import { validators } from '../../../../src/forms/utils/validators';

describe('validators', () => {
  it('validates required fields and supports custom messages', () => {
    const defaultRequired = validators.required();
    const customMsg = 'CUSTOM_REQUIRED_MESSAGE';
    const customRequired = validators.required(customMsg);

    expect(defaultRequired('   ')).not.toBe('');
    expect(defaultRequired('Miquel')).toBe('');
    expect(customRequired('')).toBe(customMsg);
    expect(customRequired('Pons Gomila')).toBe('');
  });

  it('validates email format and supports custom messages', () => {
    const defaultEmail = validators.email();
    const customEmptyMsg = 'CUSTOM_EMPTY_EMAIL';
    const customInvalidMsg = 'CUSTOM_INVALID_EMAIL';
    const customEmail = validators.email(customEmptyMsg, customInvalidMsg);

    expect(defaultEmail('')).not.toBe('');
    expect(customEmail('')).toBe(customEmptyMsg);
    expect(defaultEmail('invalid-email')).not.toBe('');
    expect(customEmail('invalid@domain')).toBe(customInvalidMsg);
    expect(defaultEmail('miquel@geganters.cat')).toBe('');
  });

  it('accepts empty or valid phone numbers and rejects invalid formats', () => {
    const defaultPhone = validators.phone();
    expect(defaultPhone('')).toBe('');
    expect(defaultPhone('abc')).not.toBe('');
    expect(defaultPhone('123')).not.toBe('');
    expect(defaultPhone('668 30 58 60')).toBe('');
  });

  it('enforces minimum password length and dynamic password confirmation match', () => {
    const defaultPassword = validators.password();
    expect(defaultPassword('1234567')).not.toBe('');
    expect(defaultPassword('12345678')).toBe('');

    let current = 'secret123';
    const confirmValidator = validators.passwordConfirmation(() => current);
    expect(confirmValidator('')).not.toBe('');
    expect(confirmValidator('mismatch')).not.toBe('');
    expect(confirmValidator('secret123')).toBe('');
    current = 'updated123';
    expect(confirmValidator('secret123')).not.toBe('');
  });

  it('validates avatar file MIME type and size limits', () => {
    const validateAvatar = validators.avatarFile('INVALID_TYPE', 'MAX_SIZE');
    const validPng = new File(['img-bytes'], 'avatar.png', { type: 'image/png' });
    const invalidPdf = new File(['pdf-bytes'], 'doc.pdf', { type: 'application/pdf' });
    const oversizedJpg = new File([new Uint8Array(10 * 1024 * 1024 + 10)], 'huge.jpg', { type: 'image/jpeg' });

    expect(validateAvatar(validPng)).toBe('');
    expect(validateAvatar(invalidPdf)).toBe('INVALID_TYPE');
    expect(validateAvatar(oversizedJpg)).toBe('MAX_SIZE');
  });

  it('validates poster file MIME type and 5 MB size limit', () => {
    const validatePoster = validators.posterFile('INVALID_TYPE', 'MAX_POSTER_SIZE');
    const validWebp = new File([new Uint8Array(5 * 1024 * 1024)], 'poster.webp', { type: 'image/webp' });
    const invalidGif = new File(['gif-bytes'], 'poster.gif', { type: 'image/gif' });
    const oversizedPng = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge-poster.png', { type: 'image/png' });

    expect(validatePoster(validWebp)).toBe('');
    expect(validatePoster(invalidGif)).toBe('INVALID_TYPE');
    expect(validatePoster(oversizedPng)).toBe('MAX_POSTER_SIZE');
  });

  it('validates 6-digit hex color format', () => {
    const validateHex = validators.hexColor('EMPTY_COLOR', 'INVALID_COLOR');

    expect(validateHex('')).toBe('EMPTY_COLOR');
    expect(validateHex('#123')).toBe('INVALID_COLOR');
    expect(validateHex('00aae3')).toBe('INVALID_COLOR');
    expect(validateHex('#00AAE3')).toBe('');
  });

  it('allows up to 10 MB and empty MIME fallback with valid extension for gallery photos', () => {
    const validateGallery = validators.galleryFile('INVALID_TYPE', 'MAX_GALLERY_SIZE');
    const validEmptyMime = new File(['img-bytes'], 'IMG_20261201.JPG', { type: '' });
    const invalidEmptyMime = new File(['heic-bytes'], 'IMG_20261201.HEIC', { type: '' });
    const oversized = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'huge.jpg', { type: 'image/jpeg' });

    expect(validateGallery(validEmptyMime)).toBe('');
    expect(validateGallery(invalidEmptyMime)).toBe('INVALID_TYPE');
    expect(validateGallery(oversized)).toBe('MAX_GALLERY_SIZE');
  });
});
