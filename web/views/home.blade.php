<!DOCTYPE html>
<html lang="ca">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description"
        content="{{ $branding['colla_name'] ?? ($title ?? 'Colla Gegantera') }} — Web pública i estat del sistema">
    <meta name="app-base-url" content="{{ rtrim(url('/'), '/') }}">
    <title>{{ $branding['colla_name'] ?? ($title ?? 'Colla Gegantera') }}</title>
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
            alt="{{ $branding['colla_name'] ?? 'Colla Gegantera' }}" width="520" height="260" fetchpriority="high">
        <h1 class="c-web-home__title">{{ $branding['colla_name'] ?? 'Colla Gegantera' }}</h1>
        <p class="c-web-home__subtitle">L'aplicació s'ha instal·lat correctament</p>

        <section class="c-api-status" aria-live="polite">
            <span class="c-api-status__badge">Estat del sistema</span>
            <p class="c-api-status__message">
                <strong id="api-status-label" class="c-api-status__label" hidden>Backend operatiu</strong>
                <span id="api-status">Comprovant connexió amb el backend...</span>
            </p>
            <small id="api-timestamp" class="c-api-status__timestamp"></small>
        </section>
    </main>
</body>

</html>
