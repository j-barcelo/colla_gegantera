@extends('emails.layout')

@section('title', __('auth.reset_email_subject'))

@section('content')
    <h1 style="margin: 0 0 16px 0; font-size: 26px; line-height: 32px; font-weight: 700; color: #ffffff; text-align: left;">
        {{ __('auth.reset_email_title') }}
    </h1>

    <p style="margin: 0 0 24px 0; color: #ffffff; text-align: left;">
        {{ __('auth.reset_email_line') }}
    </p>

    <p
        style="margin: 0 0 24px 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 32px; line-height: 38px; font-weight: 700; letter-spacing: 0.2em; color: #ffffff; text-align: left;">
        {{ $code }}
    </p>

    <p style="margin: 0 0 10px 0; font-size: 14px; line-height: 20px; color: rgba(255, 255, 255, 0.85); text-align: left;">
        {{ __('auth.reset_email_expire', ['minutes' => $expireMinutes]) }}
    </p>

    <p style="margin: 0; font-size: 14px; line-height: 20px; color: rgba(255, 255, 255, 0.75); text-align: left;">
        {{ __('auth.reset_email_ignore') }}
    </p>
@endsection

@section('footer', __('auth.reset_email_footer'))
