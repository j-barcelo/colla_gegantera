<?php

namespace App\Support;

use enshrined\svgSanitize\Sanitizer;

class SvgSanitizer {
    /**
     * Sanitize raw SVG markup using an allowlist sanitizer. Returns null if markup is not a valid SVG document.
     */
    public static function sanitize(string $rawSvg): ?string {
        $trimmed = trim($rawSvg);
        if ($trimmed === '' || preg_match('/<!ENTITY\b|<!DOCTYPE\b[^>]*\[/i', $trimmed) === 1) {
            return null;
        }

        $sanitizer = new Sanitizer;
        $sanitizer->removeRemoteReferences(true);
        $sanitizer->removeXMLTag(true);

        $sanitized = $sanitizer->sanitize($trimmed);
        $clean = is_string($sanitized) ? trim($sanitized) : '';

        return ($clean !== '' && preg_match('/^<svg\b/i', $clean) === 1) ? $clean : null;
    }
}
