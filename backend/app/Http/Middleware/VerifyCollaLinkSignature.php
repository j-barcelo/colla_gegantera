<?php

namespace App\Http\Middleware;

use App\Models\TrustedColla;
use App\Services\CollaLinkService;
use App\Support\TrustedCollaUrlValidator;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyCollaLinkSignature {
    public const int MAX_TIMESTAMP_DRIFT_SECONDS = 300;

    public function __construct(
        private readonly TrustedCollaUrlValidator $urlValidator,
        private readonly CollaLinkService $collaLinkService,
    ) {}

    /**
     * Verify HMAC-SHA256 colla-link headers and attach the resolved TrustedColla to the request.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response {
        $result = $this->authenticate($request);
        if (is_string($result)) {
            return response()->json(['message' => __($result)], 401);
        }

        $request->attributes->set('trusted_colla', $result);

        return $next($request);
    }

    private function authenticate(Request $request): TrustedColla|string {
        $rawSourceUrl = (string) $request->header('X-Colla-Url', '');
        $timestampHeader = (string) $request->header('X-Colla-Timestamp', '');
        $signatureHeader = (string) $request->header('X-Colla-Signature', '');

        $headerError = $this->validateHeaders($rawSourceUrl, $timestampHeader, $signatureHeader);
        if ($headerError !== null) return $headerError;

        $normalizedUrl = $this->urlValidator->normalize($rawSourceUrl);
        $colla = $normalizedUrl !== null
            ? TrustedColla::query()->where('api_url', $normalizedUrl)->first()
            : null;

        if (!$colla) return 'colla_links.unknown_colla';

        $expected = $this->collaLinkService->computeSignature(
            (string) $colla->shared_secret,
            $request->getContent(),
            $timestampHeader,
        );

        return hash_equals($expected, $signatureHeader) ? $colla : 'colla_links.invalid_signature';
    }

    private function validateHeaders(string $rawSourceUrl, string $timestampHeader, string $signatureHeader): ?string {
        if ($rawSourceUrl === '' || $timestampHeader === '' || $signatureHeader === '') {
            return 'colla_links.missing_signature_headers';
        }

        if (!ctype_digit($timestampHeader) || abs(now()->getTimestamp() - (int) $timestampHeader) > self::MAX_TIMESTAMP_DRIFT_SECONDS) {
            return 'colla_links.invalid_timestamp';
        }

        return null;
    }
}
