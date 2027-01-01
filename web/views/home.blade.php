<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description"
        content="{{ __('web::home.meta_description', ['name' => $branding['colla_name'] ?? ($title ?? __('web::home.default_colla_name'))]) }}">
    <meta name="app-base-url" content="{{ rtrim(url('/'), '/') }}">
    <title>{{ $branding['colla_name'] ?? ($title ?? __('web::home.default_colla_name')) }}</title>
    @vite(['css/app.scss', 'js/app.ts'])
    @if (!empty($branding['tokens']))
        <style>
            html:root {
                @foreach ($branding['tokens'] as $cssVar => $cssValue)
                    {{ $cssVar }}: {{ $cssValue }};
                @endforeach
            }
        </style>
    @endif
</head>

<body class="c-web-home">
    <main class="o-container c-web-home__container u-text-center">
        @php
            $hasCustomLogo = !empty($branding['logo_url']);
        @endphp
        <img id="colla-logo" class="c-web-home__logo {{ $hasCustomLogo ? '' : 'c-web-home__logo--default' }}"
            src="{{ $hasCustomLogo ? asset(ltrim($branding['logo_url'], '/')) : Vite::asset('../shared/assets/images/logo-colla.svg') }}"
            alt="{{ $branding['colla_name'] ?? __('web::home.default_colla_name') }}" width="520" height="260" fetchpriority="high">
        <h1 class="c-web-home__title">{{ $branding['colla_name'] ?? __('web::home.default_colla_name') }}</h1>
        <p class="c-web-home__subtitle">{{ __('web::home.subtitle') }}</p>

        <section class="c-api-status" aria-live="polite">
            <span class="c-api-status__badge">{{ __('web::home.status_badge') }}</span>
            <p class="c-api-status__message">
                <strong id="api-status-label" class="c-api-status__label" hidden>{{ __('web::home.backend_ready') }}</strong>
                <span id="api-status" data-error-message="{{ __('web::home.backend_error') }}">{{ __('web::home.checking_backend') }}</span>
            </p>
            <small id="api-timestamp" class="c-api-status__timestamp" data-prefix="{{ __('web::home.timestamp_prefix') }}"></small>
        </section>
    </main>
</body>

</html>
