<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\TrustedColla;
use App\Models\TrustedCollaInvitation;
use App\Models\User;
use App\Support\TrustedCollaUrlValidator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Throwable;

class CollaLinkService {
    public const string KEY_COLLA_LINKS_ENABLED = 'colla_links_enabled';

    public const int BRANDING_REFRESH_COOLDOWN_HOURS = 24;

    public const string JSON_CONTENT_TYPE = 'application/json';

    private const int OUTBOUND_TIMEOUT_SECONDS = 5;

    private const int REFRESH_TIMEOUT_SECONDS = 3;

    public function __construct(
        private readonly BrandingService $brandingService,
        private readonly TrustedCollaUrlValidator $urlValidator,
    ) {}

    /**
     * Check whether colla links are enabled for this instance.
     */
    public function isCollaLinksEnabled(): bool {
        $raw = Setting::query()->where('key', self::KEY_COLLA_LINKS_ENABLED)->value('value');
        if ($raw === null) return true;

        return filter_var($raw, FILTER_VALIDATE_BOOLEAN);
    }

    /**
     * Enable or disable colla links for this instance.
     */
    public function setCollaLinksEnabled(bool $enabled): bool {
        Setting::query()->updateOrCreate(
            ['key' => self::KEY_COLLA_LINKS_ENABLED],
            ['value' => $enabled ? '1' : '0'],
        );

        return $enabled;
    }

    /**
     * Compute the HMAC-SHA256 signature for a colla-link payload.
     */
    public function computeSignature(string $sharedSecret, string $rawBody, string $timestamp): string {
        return hash_hmac('sha256', "{$timestamp}.{$rawBody}", $sharedSecret);
    }

    /**
     * Build HMAC-SHA256 signed colla-link headers for an outbound request.
     *
     * @return array<string, string>
     */
    public function signedHeaders(TrustedColla $colla, string $selfUrl, string $rawBody = '', ?string $timestamp = null): array {
        $timestamp ??= (string) now()->getTimestamp();

        return [
            'Accept' => self::JSON_CONTENT_TYPE,
            'X-Colla-Url' => $selfUrl,
            'X-Colla-Timestamp' => $timestamp,
            'X-Colla-Signature' => $this->computeSignature((string) $colla->shared_secret, $rawBody, $timestamp),
        ];
    }

    /**
     * Resolve this instance's normalized public base URL.
     */
    public function resolveSelfUrl(?string $requestBaseUrl = null): string {
        $configured = trim((string) config('app.url'));
        $candidate = $configured !== '' ? $configured : (string) $requestBaseUrl;

        return $this->urlValidator->normalize($candidate) ?? rtrim($candidate, '/');
    }

    /**
     * Resolve a relative or absolute remote asset URL against a base URL.
     */
    public function resolveRemoteAssetUrl(string $baseUrl, ?string $path): ?string {
        if ($path === null || trim($path) === '') return null;

        $trimmed = trim($path);
        if (str_starts_with($trimmed, 'http://') || str_starts_with($trimmed, 'https://')) {
            return $trimmed;
        }

        return rtrim($baseUrl, '/') . '/' . ltrim($trimmed, '/');
    }

    /**
     * Return normalized local branding fields shared during handshake and status sync.
     *
     * @return array{colla_name: string, logo_url: ?string, primary_color: ?string}
     */
    public function getLocalBrandingSnapshot(?string $requestBaseUrl = null): array {
        $selfUrl = $this->resolveSelfUrl($requestBaseUrl);
        $localBranding = $this->brandingService->getBranding();

        return [
            'colla_name' => (string) ($localBranding['colla_name'] ?? config('app.name')),
            'logo_url' => $this->resolveRemoteAssetUrl(
                $selfUrl,
                is_string($localBranding['logo_url'] ?? null) ? $localBranding['logo_url'] : null,
            ),
            'primary_color' => $this->brandingService->normalizeHexColor($localBranding['primary_color'] ?? null),
        ];
    }

    /**
     * Generate a single-use 6-character alphanumeric invitation code valid for 15 minutes.
     *
     * @return array{code: string, formatted_code: string, expires_at: string, api_url: string}
     */
    public function generateInvitation(User $creator, ?string $requestBaseUrl = null): array {
        $rawCode = TrustedCollaInvitation::generateRawCode();
        $expiresAt = now()->addMinutes(TrustedCollaInvitation::TTL_MINUTES);

        TrustedCollaInvitation::create([
            'created_by' => $creator->id,
            'code_hash' => TrustedCollaInvitation::hashCode($rawCode),
            'expires_at' => $expiresAt,
        ]);

        return [
            'code' => $rawCode,
            'formatted_code' => TrustedCollaInvitation::formatCode($rawCode),
            'expires_at' => $expiresAt->toIso8601String(),
            'api_url' => $this->resolveSelfUrl($requestBaseUrl),
        ];
    }

    /**
     * Validate a target colla URL and fetch its public branding for preview before linking.
     *
     * @return array{name: string, api_url: string, logo_url: ?string, primary_color: ?string}
     *
     * @throws ValidationException
     */
    public function previewColla(string $rawUrl, ?string $requestBaseUrl = null): array {
        $selfUrl = $this->resolveSelfUrl($requestBaseUrl);
        $normalizedUrl = $this->urlValidator->validateOutboundUrl($rawUrl, $selfUrl);

        if (TrustedColla::query()->where('api_url', $normalizedUrl)->exists()) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.already_linked')]]);
        }

        try {
            $response = Http::timeout(self::OUTBOUND_TIMEOUT_SECONDS)
                ->acceptJson()
                ->get("{$normalizedUrl}/api/branding");
        } catch (ConnectionException) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.unreachable_colla')]]);
        }

        if (!$response->ok()) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.unreachable_colla')]]);
        }

        $data = $response->json('data');
        if (!is_array($data) || !is_string($data['colla_name'] ?? null) || trim($data['colla_name']) === '') {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.invalid_colla_backend')]]);
        }

        return [
            'name' => trim($data['colla_name']),
            'api_url' => $normalizedUrl,
            'logo_url' => $this->resolveRemoteAssetUrl($normalizedUrl, is_string($data['logo_url'] ?? null) ? $data['logo_url'] : null),
            'primary_color' => $this->brandingService->normalizeHexColor($data['primary_color'] ?? null),
        ];
    }

    /**
     * Connect to a remote colla by performing the bilateral handshake with a 6-character code.
     *
     * @throws ValidationException
     */
    public function connectToColla(string $rawUrl, string $rawCode, ?string $requestBaseUrl = null): TrustedColla {
        $selfUrl = $this->resolveSelfUrl($requestBaseUrl);
        $normalizedUrl = $this->urlValidator->validateOutboundUrl($rawUrl, $selfUrl);
        $normalizedCode = $this->normalizeAndValidateCode($rawCode);

        if (TrustedColla::query()->where('api_url', $normalizedUrl)->exists()) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.already_linked')]]);
        }

        $localBranding = $this->getLocalBrandingSnapshot($selfUrl);

        try {
            $response = Http::timeout(self::OUTBOUND_TIMEOUT_SECONDS)
                ->acceptJson()
                ->post("{$normalizedUrl}/api/colla-links/handshake", [
                    'code' => $normalizedCode,
                    'api_url' => $selfUrl,
                    'name' => $localBranding['colla_name'],
                    'logo_url' => $localBranding['logo_url'],
                    'primary_color' => $localBranding['primary_color'],
                ]);
        } catch (ConnectionException) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.unreachable_colla')]]);
        }

        if (!$response->successful()) {
            $remoteMessage = $response->json('message');
            $errorField = $response->status() === 422 ? 'code' : 'api_url';
            $message = is_string($remoteMessage) && $remoteMessage !== ''
                ? $remoteMessage
                : __('colla_links.handshake_failed');

            throw ValidationException::withMessages([$errorField => [$message]]);
        }

        $payload = $response->json('data');
        if (
            !is_array($payload)
            || !is_string($payload['shared_secret'] ?? null)
            || $payload['shared_secret'] === ''
            || !is_string($payload['name'] ?? null)
            || trim($payload['name']) === ''
        ) {
            throw ValidationException::withMessages(['api_url' => [__('colla_links.handshake_failed')]]);
        }

        return TrustedColla::create([
            'name' => trim($payload['name']),
            'api_url' => $normalizedUrl,
            'logo_url' => $this->resolveRemoteAssetUrl($normalizedUrl, is_string($payload['logo_url'] ?? null) ? $payload['logo_url'] : null),
            'primary_color' => $this->brandingService->normalizeHexColor($payload['primary_color'] ?? null),
            'shared_secret' => $payload['shared_secret'],
            'can_send' => true,
            'can_receive' => true,
            'last_synced_at' => now(),
        ]);
    }

    /**
     * Accept an incoming handshake from a remote colla using a valid single-use invitation code.
     *
     * @return array{local_name: string, local_logo_url: ?string, local_primary_color: ?string, shared_secret: string}
     *
     * @throws ValidationException
     */
    public function acceptHandshake(
        string $rawCode,
        string $rawRemoteUrl,
        string $remoteName,
        ?string $remoteLogoUrl = null,
        ?string $remotePrimaryColor = null,
        ?string $requestBaseUrl = null,
    ): array {
        if (!$this->isCollaLinksEnabled()) {
            throw new HttpException(403, __('colla_links.colla_links_disabled'));
        }

        $selfUrl = $this->resolveSelfUrl($requestBaseUrl);
        $normalizedRemoteUrl = $this->urlValidator->validateOutboundUrl($rawRemoteUrl, $selfUrl);
        $normalizedCode = $this->normalizeAndValidateCode($rawCode);
        $codeHash = TrustedCollaInvitation::hashCode($normalizedCode);

        return DB::transaction(function () use ($codeHash, $normalizedRemoteUrl, $remoteName, $remoteLogoUrl, $remotePrimaryColor, $selfUrl): array {
            $invitation = TrustedCollaInvitation::query()
                ->where('code_hash', $codeHash)
                ->lockForUpdate()
                ->first();

            if (!$invitation || !$invitation->isUsable()) {
                throw ValidationException::withMessages(['code' => [__('colla_links.invalid_or_expired_code')]]);
            }

            $invitation->update(['used_at' => now()]);

            $sharedSecret = bin2hex(random_bytes(32));
            TrustedColla::updateOrCreate(
                ['api_url' => $normalizedRemoteUrl],
                [
                    'name' => trim($remoteName),
                    'logo_url' => $this->resolveRemoteAssetUrl($normalizedRemoteUrl, $remoteLogoUrl),
                    'primary_color' => $this->brandingService->normalizeHexColor($remotePrimaryColor),
                    'shared_secret' => $sharedSecret,
                    'can_send' => true,
                    'can_receive' => true,
                    'last_synced_at' => now(),
                ],
            );

            $snapshot = $this->getLocalBrandingSnapshot($selfUrl);

            return [
                'local_name' => $snapshot['colla_name'],
                'local_logo_url' => $snapshot['logo_url'],
                'local_primary_color' => $snapshot['primary_color'],
                'shared_secret' => $sharedSecret,
            ];
        });
    }

    /**
     * Lazily refresh branding and verify link status for stale linked colles via signed GET /api/colla-links/status.
     * Removes orphaned records on explicit 401 while preserving colles on temporary network/server errors.
     *
     * @return Collection<int, TrustedColla>
     */
    public function refreshCollasBranding(?string $requestBaseUrl = null): Collection {
        $collas = TrustedColla::query()->orderBy('name')->get();
        $staleCutoff = now()->subHours(self::BRANDING_REFRESH_COOLDOWN_HOURS);

        $staleCollas = $collas->filter(
            fn (TrustedColla $colla): bool => $colla->last_synced_at === null
                || $colla->primary_color === null
                || $colla->last_synced_at->lt($staleCutoff),
        )->values();

        if ($staleCollas->isEmpty()) return $collas;

        $selfUrl = $this->resolveSelfUrl($requestBaseUrl);
        $timestamp = (string) now()->getTimestamp();

        $responses = Http::pool(function (Pool $pool) use ($staleCollas, $selfUrl, $timestamp): void {
            foreach ($staleCollas as $colla) {
                $pool->as((string) $colla->id)
                    ->timeout(self::REFRESH_TIMEOUT_SECONDS)
                    ->withHeaders($this->signedHeaders($colla, $selfUrl, '', $timestamp))
                    ->get("{$colla->api_url}/api/colla-links/status");
            }
        });

        $changed = false;

        foreach ($staleCollas as $colla) {
            if ($this->syncCollaFromStatusResponse($colla, $responses[(string) $colla->id] ?? null)) {
                $changed = true;
            }
        }

        return $changed ? TrustedColla::query()->orderBy('name')->get() : $collas;
    }

    /**
     * Notify the remote colla (best-effort, HMAC-signed) and delete the local TrustedColla link.
     */
    public function unlinkColla(TrustedColla $colla, ?string $requestBaseUrl = null): void {
        $selfUrl = $this->resolveSelfUrl($requestBaseUrl);

        try {
            Http::timeout(self::REFRESH_TIMEOUT_SECONDS)
                ->withHeaders($this->signedHeaders($colla, $selfUrl))
                ->delete("{$colla->api_url}/api/colla-links/unlink");
        } catch (Throwable) {
            // Best-effort notification: local unlink always proceeds even if remote is unreachable
        }

        $colla->delete();
    }

    private function syncCollaFromStatusResponse(TrustedColla $colla, mixed $response): bool {
        if ($response instanceof Response && $response->status() === 401) {
            $colla->delete();

            return true;
        }

        $data = $response instanceof Response && $response->ok() ? $response->json('data') : null;
        if (!is_array($data) || !is_string($data['colla_name'] ?? null) || trim($data['colla_name']) === '') {
            return false;
        }

        $colla->update([
            'name' => trim($data['colla_name']),
            'logo_url' => $this->resolveRemoteAssetUrl($colla->api_url, is_string($data['logo_url'] ?? null) ? $data['logo_url'] : null),
            'primary_color' => $this->brandingService->normalizeHexColor($data['primary_color'] ?? null) ?? $colla->primary_color,
            'last_synced_at' => now(),
        ]);

        return true;
    }

    /**
     * Normalize an invitation code and ensure it matches the expected length.
     *
     * @throws ValidationException
     */
    private function normalizeAndValidateCode(string $rawCode): string {
        $normalizedCode = TrustedCollaInvitation::normalizeCode($rawCode);
        if (strlen($normalizedCode) !== TrustedCollaInvitation::CODE_LENGTH) {
            throw ValidationException::withMessages(['code' => [__('colla_links.invalid_or_expired_code')]]);
        }

        return $normalizedCode;
    }
}
