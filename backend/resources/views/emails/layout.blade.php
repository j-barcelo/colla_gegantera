<!DOCTYPE html>
<html lang="ca">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>@yield('title', $collaName)</title>
</head>

<body
    style="margin: 0; padding: 0; background-color: {{ $primaryColor }}; font-family: 'Rubik', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #ffffff; -webkit-font-smoothing: antialiased;">
    <div style="background-color: {{ $primaryColor }}; width: 100%; padding: 40px 20px; box-sizing: border-box;">
        <div style="max-width: 560px; width: 100%; margin: 0 auto; text-align: left;">
            <header style="padding: 0 0 28px 0;">
                @if (!empty($logoUrl))
                    <img src="{{ $logoUrl }}" alt="{{ $collaName }}"
                        style="display: block; max-height: 48px; max-width: 200px; width: auto; height: auto; margin: 0 0 12px 0;">
                @endif
                <p
                    style="margin: 0; font-size: 15px; line-height: 20px; font-weight: 600; color: #ffffff; letter-spacing: 0.02em; text-transform: uppercase;">
                    {{ $collaName }}
                </p>
            </header>

            <main style="padding: 0 0 32px 0; color: #ffffff; font-size: 16px; line-height: 24px; text-align: left;">
                @yield('content')
            </main>

            <footer
                style="padding: 20px 0 0 0; border-top: 1px solid rgba(255, 255, 255, 0.3); font-size: 12px; line-height: 18px; color: rgba(255, 255, 255, 0.8); text-align: left;">
                <p style="margin: 0; font-weight: 600; color: #ffffff;">{{ $collaName }}</p>
                @hasSection('footer')
                    <p style="margin: 6px 0 0 0; color: rgba(255, 255, 255, 0.8);">@yield('footer')</p>
                @endif
            </footer>
        </div>
    </div>
</body>

</html>
