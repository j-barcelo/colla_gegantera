<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="app-base-url" content="{{ $detectedAppUrl ?? rtrim(url('/'), '/') }}">
    <title>{{ $title ?? __('web::install.page_title') }}</title>
    @vite(['css/app.scss', 'js/app.ts'])
</head>

<body>
    <main class="c-install">
        <h1 id="install-heading" class="u-visually-hidden">{{ __('web::install.heading') }}</h1>
        <div id="install-app" data-action="{{ route('install.store') }}"
            data-test-db-url="{{ route('install.test-database') }}" data-csrf="{{ csrf_token() }}"
            data-app-url="{{ $detectedAppUrl ?? rtrim(url('/'), '/') }}"
            data-old="{{ json_encode(session()->getOldInput(), JSON_HEX_APOS | JSON_HEX_QUOT) }}"
            data-errors="{{ json_encode($errors->toArray(), JSON_HEX_APOS | JSON_HEX_QUOT) }}"
            data-messages="{{ json_encode(__('web::install.wizard'), JSON_HEX_APOS | JSON_HEX_QUOT) }}"></div>
    </main>
</body>

</html>
