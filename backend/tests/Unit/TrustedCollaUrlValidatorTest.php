<?php

namespace Tests\Unit;

use App\Models\TrustedCollaInvitation;
use App\Support\TrustedCollaUrlValidator;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class TrustedCollaUrlValidatorTest extends TestCase {
    private const string COLLA_A_URL = 'https://colla-a.cat';

    public function test_normalize_adds_https_and_strips_trailing_slash_and_api_suffix(): void {
        $validator = new TrustedCollaUrlValidator;

        $this->assertSame(self::COLLA_A_URL, $validator->normalize('  colla-a.cat/  '));
        $this->assertSame(self::COLLA_A_URL, $validator->normalize('HTTPS://COLLA-A.CAT/API/'));
        $this->assertSame('http://colla-b.cat:8080/sub', $validator->normalize('http://colla-b.cat:8080/sub//api/'));
        $this->assertSame('https://colla-c.cat/web', $validator->normalize('colla-c.cat/web/'));
        $this->assertNull($validator->normalize('ftp://colla-a.cat'));
        $this->assertNull($validator->normalize('https://'));
        $this->assertNull($validator->normalize('   '));
    }

    public function test_validate_outbound_url_returns_normalized_url_and_handles_invalid_and_self_links(): void {
        $validator = new TrustedCollaUrlValidator;

        $this->assertSame(
            self::COLLA_A_URL,
            $validator->validateOutboundUrl('COLLA-A.CAT/api/', 'https://other.cat', true),
        );

        try {
            $validator->validateOutboundUrl('ftp://colla-a.cat', self::COLLA_A_URL, true);
            $this->fail('Expected ValidationException for invalid URL');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.invalid_url')], $e->errors()['api_url']);
        }

        try {
            $validator->validateOutboundUrl(self::COLLA_A_URL . '/api/', self::COLLA_A_URL, true);
            $this->fail('Expected ValidationException for self link');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.self_link_forbidden')], $e->errors()['api_url']);
        }
    }

    public function test_validate_outbound_url_blocks_private_and_reserved_hosts_when_disallowed(): void {
        $validator = new TrustedCollaUrlValidator;

        $this->assertTrue($validator->isPrivateOrReservedHost(''));
        $this->assertTrue($validator->isPrivateOrReservedHost('localhost'));
        $this->assertTrue($validator->isPrivateOrReservedHost('nas.local'));
        $this->assertTrue($validator->isPrivateOrReservedHost('[::1]'));
        $this->assertTrue($validator->isPrivateOrReservedHost('127.0.0.1'));
        $this->assertTrue($validator->isPrivateOrReservedHost('192.168.1.10'));
        $this->assertTrue($validator->isPrivateOrReservedHost('10.0.0.5'));
        $this->assertFalse($validator->isPrivateOrReservedHost('8.8.8.8'));

        $this->assertSame(
            'http://127.0.0.1:8000',
            $validator->validateOutboundUrl('http://127.0.0.1:8000', self::COLLA_A_URL, true),
        );

        try {
            $validator->validateOutboundUrl('http://127.0.0.1:8000', self::COLLA_A_URL, false);
            $this->fail('Expected ValidationException for private host');
        } catch (ValidationException $e) {
            $this->assertSame([__('colla_links.unsafe_url')], $e->errors()['api_url']);
        }
    }

    public function test_invitation_code_generation_normalization_and_formatting(): void {
        $code = TrustedCollaInvitation::generateRawCode();

        $this->assertSame(6, strlen($code));
        $this->assertMatchesRegularExpression('/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/', $code);
        $this->assertSame('K7M4PX', TrustedCollaInvitation::normalizeCode(' k7m-4px '));
        $this->assertSame('K7M-4PX', TrustedCollaInvitation::formatCode('K7M4PX'));
    }
}
