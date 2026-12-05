<?php

namespace Tests\Unit\Support;

use App\Support\SvgSanitizer;
use PHPUnit\Framework\TestCase;

class SvgSanitizerTest extends TestCase {
    public function test_preserves_valid_svg_graphics(): void {
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#00aae3"/></svg>';

        $sanitized = SvgSanitizer::sanitize($svg);

        $this->assertNotNull($sanitized);
        $this->assertStringContainsString('<svg', $sanitized);
        $this->assertStringContainsString('<circle', $sanitized);
        $this->assertStringContainsString('fill="#00aae3"', $sanitized);
    }

    public function test_accepts_standard_w3c_svg_public_doctype_from_design_tools(): void {
        $svg = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"no\"?>\n<!DOCTYPE svg PUBLIC \"-//W3C//DTD SVG 1.1//EN\" \"http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd\">\n<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 188 62\"><path d=\"M0,0L10,10\" style=\"fill:white;\"/></svg>";

        $sanitized = SvgSanitizer::sanitize($svg);

        $this->assertNotNull($sanitized);
        $this->assertStringNotContainsString('DOCTYPE', $sanitized);
        $this->assertStringContainsString('<path', $sanitized);
    }

    public function test_strips_scripts_event_handlers_and_dangerous_urls(): void {
        $malicious = '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)"><rect width="10" height="10" onclick="evil()"/></a><foreignObject><iframe src="https://evil.test"></iframe></foreignObject></svg>';

        $sanitized = SvgSanitizer::sanitize($malicious);

        $this->assertNotNull($sanitized);
        $this->assertStringNotContainsString('<script', $sanitized);
        $this->assertStringNotContainsString('onload', $sanitized);
        $this->assertStringNotContainsString('onclick', $sanitized);
        $this->assertStringNotContainsString('javascript:', $sanitized);
        $this->assertStringNotContainsString('foreignObject', $sanitized);
        $this->assertStringNotContainsString('<iframe', $sanitized);
        $this->assertStringContainsString('<rect', $sanitized);
    }

    public function test_strips_css_escape_and_comment_bypass_attempts(): void {
        $svg = '<svg xmlns="http://www.w3.org/2000/svg"><style>@\69mport "https://evil.test/x.css"; rect { fill: \75rl(https://evil.test/x.svg); background: u/**/rl(https://evil.test/y.svg); }</style><rect width="10" height="10"/></svg>';

        $sanitized = SvgSanitizer::sanitize($svg);

        $this->assertNotNull($sanitized);
        $this->assertStringNotContainsString('evil.test/x', $sanitized);
        $this->assertStringNotContainsString('url(', strtolower($sanitized));
        $this->assertStringNotContainsString('@import', strtolower($sanitized));
    }

    public function test_rejects_doctype_xxe_and_non_svg_documents(): void {
        $xxe = '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg>&xxe;</svg>';

        $this->assertNull(SvgSanitizer::sanitize($xxe));
        $this->assertNull(SvgSanitizer::sanitize('<html><body>not svg</body></html>'));
        $this->assertNull(SvgSanitizer::sanitize('not xml at all'));
        $this->assertNull(SvgSanitizer::sanitize(''));
    }
}
