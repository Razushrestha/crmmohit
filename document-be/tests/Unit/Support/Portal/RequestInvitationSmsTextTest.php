<?php

namespace Tests\Unit\Support\Portal;

use App\Support\Portal\RequestInvitationSmsText;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\TestCase;

#[CoversClass(RequestInvitationSmsText::class)]
class RequestInvitationSmsTextTest extends TestCase
{
    public function test_build_standard(): void
    {
        $text = RequestInvitationSmsText::build(
            RequestInvitationSmsText::TEMPLATE_STANDARD,
            'Rohit Kumar',
            'SmartDocs Demo',
            'First Home Buyer',
            'https://x.example/portal/abc?token=1',
        );
        $this->assertStringContainsString("Hi Rohit,\n", $text);
        $this->assertStringContainsString('SmartDocs Demo has requested documents for your application', $text);
        $this->assertStringContainsString('Please review the requirements and upload your files through your secure portal', $text);
        $this->assertStringContainsString('https://x.example/portal/abc?token=1', $text);
    }

    public function test_build_short_uses_first_name(): void
    {
        $text = RequestInvitationSmsText::build(
            RequestInvitationSmsText::TEMPLATE_SHORT,
            'Rohit Kumar',
            'Acme',
            'Loan',
            'https://l.test/p',
        );
        $this->assertStringContainsString("Hi Rohit,\n", $text);
        $this->assertStringContainsString('Documents have been requested for your application', $text);
        $this->assertStringContainsString('Please upload them via your secure portal', $text);
        $this->assertStringNotContainsString('Kumar', $text);
    }

    public function test_build_detailed_includes_template_name(): void
    {
        $text = RequestInvitationSmsText::build(
            RequestInvitationSmsText::TEMPLATE_DETAILED,
            'Jane Doe',
            'SmartDocs Demo',
            'Conveyancing',
            'https://l.test/p',
        );
        $this->assertStringContainsString("Hi Jane,\n", $text);
        $this->assertStringContainsString('Documents are now required for your Conveyancing application', $text);
        $this->assertStringContainsString('before the due date', $text);
    }
}
