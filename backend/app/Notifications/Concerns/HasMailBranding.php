<?php

namespace App\Notifications\Concerns;

use App\Services\BrandingService;

trait HasMailBranding {
    /**
     * Resolve colla branding values safe for HTML and plain-text email templates.
     *
     * @return array{collaName: string, primaryColor: string, logoUrl: ?string}
     */
    protected function mailBranding(): array {
        $branding = app(BrandingService::class)->getBranding();
        $rawLogo = $branding['logo_url'];
        $logoUrl = null;

        if ($rawLogo !== null && !str_ends_with(strtolower($rawLogo), '.svg')) {
            $logoUrl = str_starts_with($rawLogo, 'http://') || str_starts_with($rawLogo, 'https://') ? $rawLogo : url($rawLogo);
        }

        return [
            'collaName' => $branding['colla_name'],
            'primaryColor' => $branding['primary_color'],
            'logoUrl' => $logoUrl,
        ];
    }
}
