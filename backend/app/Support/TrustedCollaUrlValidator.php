<?php

namespace App\Support;

use Illuminate\Validation\ValidationException;

class TrustedCollaUrlValidator {
    /**
     * Normalize a colla base URL (scheme, origin, path without trailing slash or /api).
     */
    public function normalize(string $rawUrl): ?string {
        $trimmed = trim($rawUrl);
        if ($trimmed === '') return null;

        $withScheme = preg_match('/^[a-z][a-z0-9+.-]*:\/\//i', $trimmed) === 1
            ? $trimmed
            : "https://{$trimmed}";

        $parts = parse_url($withScheme);
        $scheme = is_array($parts) ? strtolower((string) ($parts['scheme'] ?? '')) : '';
        $host = is_array($parts) ? strtolower((string) ($parts['host'] ?? '')) : '';

        if (!in_array($scheme, ['http', 'https'], true) || $host === '') return null;

        $port = isset($parts['port']) ? ':' . (int) $parts['port'] : '';
        $path = $this->cleanPath((string) ($parts['path'] ?? ''));

        return "{$scheme}://{$host}{$port}{$path}";
    }

    /**
     * Validate and normalize an outbound URL, blocking self-links and private/reserved hosts in production.
     *
     * @throws ValidationException
     */
    public function validateOutboundUrl(
        string $rawUrl,
        ?string $selfUrl = null,
        ?bool $allowPrivateHosts = null,
    ): string {
        $normalized = $this->normalize($rawUrl);
        if ($normalized === null) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.invalid_url')]]);
        }

        if ($selfUrl !== null) {
            $normalizedSelf = $this->normalize($selfUrl);
            if ($normalizedSelf !== null && $normalized === $normalizedSelf) {
                throw ValidationException::withMessages(['api_url' => [__('colla_links.self_link_forbidden')]]);
            }
        }

        $allowPrivate = $allowPrivateHosts ?? app()->environment(['local', 'testing']);
        $host = strtolower((string) parse_url($normalized, PHP_URL_HOST));

        if (!$allowPrivate && $this->isPrivateOrReservedHost($host)) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.unsafe_url')]]);
        }

        return $normalized;
    }

    /**
     * Determine whether a host is localhost or resolves to a private/reserved IP address.
     */
    public function isPrivateOrReservedHost(string $host): bool {
        $cleanHost = trim($host, '[]');
        if ($cleanHost === '' || $cleanHost === 'localhost' || str_ends_with($cleanHost, '.local')) {
            return true;
        }

        if (filter_var($cleanHost, FILTER_VALIDATE_IP) !== false) {
            $ipsToCheck = [$cleanHost];
        } else {
            $resolved = gethostbynamel($cleanHost);
            $ipsToCheck = is_array($resolved) ? $resolved : [];
        }

        foreach ($ipsToCheck as $ip) {
            if ($this->isNonPublicIp($ip)) return true;
        }

        return false;
    }

    private function isNonPublicIp(string $ip): bool {
        return filter_var(
            $ip,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE,
        ) === false;
    }

    private function cleanPath(string $path): string {
        $clean = rtrim($path, '/');
        if (str_ends_with(strtolower($clean), '/api')) {
            $clean = substr($clean, 0, -4);
        }

        return rtrim($clean, '/');
    }
}
