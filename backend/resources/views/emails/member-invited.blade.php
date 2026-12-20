@extends('emails.layout')

@section('title', __('admin.invite_email_subject', ['colla' => $collaName]))

@section('content')
    <h1 style="margin: 0 0 16px 0; font-size: 26px; line-height: 32px; font-weight: 700; color: #ffffff; text-align: left;">
        {{ __('admin.invite_email_title', ['colla' => $collaName]) }}
    </h1>

    <p style="margin: 0 0 28px 0; color: #ffffff; text-align: left;">
        {{ __('admin.invite_email_line', ['colla' => $collaName]) }}
    </p>

    <p style="margin: 0 0 28px 0; text-align: left;">
        <a href="{{ $registerUrl }}"
            style="display: inline-block; padding: 9px 24px; font-size: 16px; line-height: 20px; font-weight: 600; color: #ffffff; background-color: transparent; border: 1.5px solid #ffffff; border-radius: 6px; text-decoration: none; text-transform: uppercase;">
            {{ __('admin.invite_email_cta') }}
        </a>
    </p>

    <p
        style="margin: 0; font-size: 13px; line-height: 20px; color: rgba(255, 255, 255, 0.8); word-break: break-all; text-align: left;">
        {{ __('admin.invite_email_fallback_link') }}<br>
        <a href="{{ $registerUrl }}" style="color: #ffffff; text-decoration: underline;">{{ $registerUrl }}</a>
    </p>
@endsection

@section('footer', __('admin.invite_email_footer'))
