<?php

namespace Web\Controllers;

use Illuminate\Http\Response;

class AppController {
    /**
     * Serve the compiled Ionic PWA entry point with a dynamic <base href> supporting root and subdirectory installs.
     */
    public function index(): Response {
        $indexPath = public_path('app/index.html');
        abort_unless(is_file($indexPath), 404);

        $baseHref = e(rtrim(url('/app'), '/') . '/');
        $html = (string) file_get_contents($indexPath);
        $html = (string) preg_replace('/<base\s+href="[^"]*"\s*\/?>/i', "<base href=\"{$baseHref}\" />", $html, 1);

        return response($html, 200, ['Content-Type' => 'text/html; charset=UTF-8']);
    }
}
