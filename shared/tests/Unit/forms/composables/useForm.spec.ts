import { describe, expect, it, vi } from 'vitest';
import { FORM_MESSAGES } from '../../../../src/core/constants/messages';
import { ApiError } from '../../../../src/core/utils/api';
import { useForm } from '../../../../src/forms/composables/useForm';

describe('useForm composable', () => {
  it('initializes empty errors and generalError', () => {
    const form = useForm(['email', 'password'] as const);

    expect(form.errors).toEqual({ email: '', password: '' });
    expect(form.generalError.value).toBe('');
  });

  it('validates all registered inputs, clears generalError, and resets errors', () => {
    const form = useForm(['email', 'password'] as const);
    const validateEmail = vi.fn().mockReturnValue(false);
    const validatePassword = vi.fn().mockReturnValue(true);

    form.registerInput('email')({ validate: validateEmail, validateIfTouched: vi.fn() } as never);
    form.registerInput('password')({ validate: validatePassword, validateIfTouched: vi.fn() } as never);
    form.generalError.value = 'Previous error';

    expect(form.validate()).toBe(false);
    expect(form.generalError.value).toBe('');
    expect(validateEmail).toHaveBeenCalledOnce();
    expect(validatePassword).toHaveBeenCalledOnce();

    form.errors.email = 'Error';
    form.generalError.value = 'General';
    form.resetErrors();

    expect(form.errors.email).toBe('');
    expect(form.generalError.value).toBe('');
  });

  it('unregisters inputs when receiving null or non-validatable elements', () => {
    const form = useForm(['email', 'password'] as const);
    const validateEmail = vi.fn().mockReturnValue(false);
    const validatePassword = vi.fn().mockReturnValue(false);

    form.registerInput('email')({ validate: validateEmail, validateIfTouched: vi.fn() } as never);
    form.registerInput('password')({ validate: validatePassword, validateIfTouched: vi.fn() } as never);
    expect(form.validate()).toBe(false);

    form.registerInput('email')(null);
    form.registerInput('password')({ validate: 'not-a-function' } as never);

    expect(form.validate()).toBe(true);
    expect(validateEmail).toHaveBeenCalledTimes(1);
    expect(validatePassword).toHaveBeenCalledTimes(1);

    form.registerInput('email')({} as never);
    expect(form.validate()).toBe(true);
  });

  it('delegates validateFieldIfTouched only for registered fields', () => {
    const form = useForm(['email', 'password'] as const);
    const validateIfTouched = vi.fn();

    form.registerInput('email')({ validate: vi.fn().mockReturnValue(true), validateIfTouched } as never);

    form.validateFieldIfTouched('email');
    expect(validateIfTouched).toHaveBeenCalledOnce();

    expect(() => form.validateFieldIfTouched('password')).not.toThrow();
  });

  it('maps ApiError field errors and credentials errors', () => {
    const form = useForm(['email', 'password'] as const, {
      credentialsMessage: 'Credencials incorrectes',
      connectionMessage: 'Sense connexió',
    });

    form.handleServerErrors(new ApiError('Invalid', 422, { email: ['These credentials do not match'] }));
    expect(form.generalError.value).toBe('Credencials incorrectes');

    form.resetErrors();
    form.handleServerErrors(new ApiError('Invalid', 422, { email: ['Email invàlid'], password: ['Curta'] }));
    expect(form.errors.email).toBe('Email invàlid');
    expect(form.errors.password).toBe('Curta');

    form.resetErrors();
    form.handleServerErrors(new ApiError('Invalid', 422, { password: ['Només contrasenya'] }));
    expect(form.generalError.value).toBe('');
    expect(form.errors.email).toBe('');
    expect(form.errors.password).toBe('Només contrasenya');

    form.resetErrors();
    form.handleServerErrors(new TypeError('Network failure'));
    expect(form.generalError.value).toBe('Sense connexió');
  });

  it('maps credentials-like email errors to field error when credentialsMessage option is omitted', () => {
    const form = useForm(['email', 'password'] as const);

    form.handleServerErrors(new ApiError('Invalid', 422, { email: ['These credentials do not match'] }));

    expect(form.generalError.value).toBe('');
    expect(form.errors.email).toBe('These credentials do not match');
    expect(form.errors.password).toBe('');
  });

  it('resolves fallback messages in priority order: err.message, overrideFallback, options.fallbackMessage, genericError', () => {
    const defaultForm = useForm(['email'] as const);

    defaultForm.handleServerErrors(new ApiError('Server error', 500));
    expect(defaultForm.generalError.value).toBe('Server error');

    defaultForm.handleServerErrors(new ApiError('', 500));
    expect(defaultForm.generalError.value).toBe(FORM_MESSAGES.genericError);

    defaultForm.handleServerErrors(new ApiError('', 500), 'Override fallback');
    expect(defaultForm.generalError.value).toBe('Override fallback');

    const customForm = useForm(['email'] as const, { fallbackMessage: 'Custom fallback' });

    customForm.handleServerErrors(new ApiError('', 500));
    expect(customForm.generalError.value).toBe('Custom fallback');

    customForm.handleServerErrors(new ApiError('', 500), 'Override wins');
    expect(customForm.generalError.value).toBe('Override wins');
  });

  it('uses Error.message for non-ApiError when connectionMessage is not configured, otherwise connectionError', () => {
    const form = useForm(['email'] as const);

    form.handleServerErrors(new Error('Unexpected failure'));
    expect(form.generalError.value).toBe('Unexpected failure');

    form.handleServerErrors(new Error(''));
    expect(form.generalError.value).toBe(FORM_MESSAGES.connectionError);

    form.handleServerErrors({ message: 'Not an Error instance' });
    expect(form.generalError.value).toBe(FORM_MESSAGES.connectionError);
  });
});

