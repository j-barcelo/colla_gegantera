import { t } from '../../modules/i18n/instance';

export type FieldValidator = (value: string) => string;
export type ValidationMessage = string | (() => string);

const EMAIL_REGEX = /^[^\s@]+@[^\s@.]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9\s+()-]{6,20}$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const MIN_PASSWORD_LENGTH = 8;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const ALLOWED_LOGO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']);
const ALLOWED_LOGO_EXTENSIONS = /\.(jpe?g|png|webp|svg)$/i;
const MAX_AVATAR_BYTES = 10 * 1024 * 1024;
const MAX_POSTER_BYTES = 5 * 1024 * 1024;

const resolveMessage = (message: ValidationMessage | undefined, fallbackKey: string): string => {
  if (typeof message === 'function') return message();
  return message ?? t(fallbackKey);
};

export const createRequiredValidator = (message?: ValidationMessage): FieldValidator => {
  return (val: string): string => {
    return !val.trim() ? resolveMessage(message, 'validation.required') : '';
  };
};

export const createPhoneValidator = (invalidMessage?: ValidationMessage): FieldValidator => {
  return (val: string): string => {
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (!PHONE_REGEX.test(trimmed)) return resolveMessage(invalidMessage, 'validation.phoneInvalid');
    return '';
  };
};

export const createEmailValidator = (
  emptyMessage?: ValidationMessage,
  invalidMessage?: ValidationMessage,
): FieldValidator => {
  return (val: string): string => {
    const trimmed = val.trim();
    if (!trimmed) return resolveMessage(emptyMessage, 'validation.emailRequired');
    if (!EMAIL_REGEX.test(trimmed)) return resolveMessage(invalidMessage, 'validation.emailInvalid');
    return '';
  };
};

export const createPasswordValidator = (minLengthMessage?: ValidationMessage): FieldValidator => {
  return (val: string): string => {
    return val.length < MIN_PASSWORD_LENGTH ? resolveMessage(minLengthMessage, 'validation.passwordMinLength') : '';
  };
};

export const createPasswordConfirmationValidator = (
  getPassword: () => string,
  emptyMessage?: ValidationMessage,
  mismatchMessage?: ValidationMessage,
): FieldValidator => {
  return (val: string): string => {
    if (!val) return resolveMessage(emptyMessage, 'validation.passwordConfirmRequired');
    if (getPassword() !== val) return resolveMessage(mismatchMessage, 'validation.passwordMismatch');
    return '';
  };
};

const createImageFileValidator = (
  maxBytes: number,
  invalidTypeFallbackKey: string,
  maxSizeFallbackKey: string,
  invalidTypeMessage?: ValidationMessage,
  maxSizeMessage?: ValidationMessage,
  allowedTypes: ReadonlySet<string> = ALLOWED_IMAGE_TYPES,
  allowedExtensions: RegExp = ALLOWED_IMAGE_EXTENSIONS,
) => {
  return (file: File): string => {
    const hasAllowedType = allowedTypes.has(file.type);
    const hasAllowedExtensionFallback = file.type === '' && allowedExtensions.test(file.name);
    if (!hasAllowedType && !hasAllowedExtensionFallback) {
      return resolveMessage(invalidTypeMessage, invalidTypeFallbackKey);
    }
    if (file.size > maxBytes) return resolveMessage(maxSizeMessage, maxSizeFallbackKey);
    return '';
  };
};

export const createAvatarFileValidator = (
  invalidTypeMessage?: ValidationMessage,
  maxSizeMessage?: ValidationMessage,
) =>
  createImageFileValidator(
    MAX_AVATAR_BYTES,
    'validation.avatarInvalidType',
    'validation.avatarMaxSize',
    invalidTypeMessage,
    maxSizeMessage,
  );

export const createPosterFileValidator = (
  invalidTypeMessage?: ValidationMessage,
  maxSizeMessage?: ValidationMessage,
) =>
  createImageFileValidator(
    MAX_POSTER_BYTES,
    'validation.avatarInvalidType',
    'validation.posterMaxSize',
    invalidTypeMessage,
    maxSizeMessage,
  );

export const createLogoFileValidator = (
  invalidTypeMessage?: ValidationMessage,
  maxSizeMessage?: ValidationMessage,
) =>
  createImageFileValidator(
    MAX_POSTER_BYTES,
    'validation.logoInvalidType',
    'validation.posterMaxSize',
    invalidTypeMessage,
    maxSizeMessage,
    ALLOWED_LOGO_TYPES,
    ALLOWED_LOGO_EXTENSIONS,
  );

export const createGalleryFileValidator = (
  invalidTypeMessage?: ValidationMessage,
  maxSizeMessage?: ValidationMessage,
) =>
  createImageFileValidator(
    MAX_AVATAR_BYTES,
    'validation.avatarInvalidType',
    'validation.avatarMaxSize',
    invalidTypeMessage,
    maxSizeMessage,
  );

export const createHexColorValidator = (
  emptyMessage?: ValidationMessage,
  invalidMessage?: ValidationMessage,
): FieldValidator => {
  return (val: string): string => {
    const trimmed = val.trim();
    if (!trimmed) return resolveMessage(emptyMessage, 'validation.required');
    if (!HEX_COLOR_REGEX.test(trimmed)) return resolveMessage(invalidMessage, 'validation.hexColorInvalid');
    return '';
  };
};

const isHttpUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

export const createHttpUrlValidator = (
  emptyMessage?: ValidationMessage,
  invalidMessage?: ValidationMessage,
): FieldValidator => {
  return (val: string): string => {
    const trimmed = val.trim();
    if (!trimmed) return resolveMessage(emptyMessage, 'validation.urlRequired');
    return isHttpUrl(trimmed) ? '' : resolveMessage(invalidMessage, 'validation.urlInvalid');
  };
};

export const validators = {
  required: createRequiredValidator,
  phone: createPhoneValidator,
  email: createEmailValidator,
  hexColor: createHexColorValidator,
  httpUrl: createHttpUrlValidator,
  password: createPasswordValidator,
  passwordConfirmation: createPasswordConfirmationValidator,
  avatarFile: createAvatarFileValidator,
  posterFile: createPosterFileValidator,
  logoFile: createLogoFileValidator,
  galleryFile: createGalleryFileValidator,
} as const;
