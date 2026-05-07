<?php

namespace Tests\Unit\Services\Audit;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\AuditLog;
use App\Models\Document;
use App\Models\DocumentRequest;
use App\Services\Audit\AuditLogDescriptionBuilder;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

class AuditLogDescriptionBuilderTest extends TestCase
{
    #[Test]
    public function it_describes_state_transition(): void
    {
        $log = $this->makeLog([
            'action' => AuditAction::RequestStateChanged->value,
            'entity_type' => (string) DocumentRequest::class,
            'entity_id' => '42',
            'before_state' => ['state' => 'draft'],
            'after_state' => ['state' => 'sent'],
            'metadata' => [
                'transition' => 'App\Domain\Requests\Transitions\MarkSent',
            ],
        ]);
        $text = AuditLogDescriptionBuilder::render($log);
        $this->assertStringContainsString('draft', $text);
        $this->assertStringContainsString('sent', $text);
    }

    #[Test]
    public function it_describes_file_uploaded(): void
    {
        $log = $this->makeLog([
            'action' => AuditAction::FileUploaded->value,
            'entity_type' => (string) \App\Models\DocumentFile::class,
            'entity_id' => '9',
            'after_state' => [
                'document_id' => 3,
                'version' => 2,
                'size_bytes' => 1_200_000,
                'mime_type' => 'application/pdf',
            ],
        ]);
        $this->assertStringContainsString('version 2', AuditLogDescriptionBuilder::render($log));
        $this->assertStringContainsString('document #3', AuditLogDescriptionBuilder::render($log));
    }

    #[Test]
    public function it_describes_request_created(): void
    {
        $log = $this->makeLog([
            'action' => AuditAction::RequestCreated->value,
            'entity_type' => (string) DocumentRequest::class,
            'entity_id' => '1',
            'after_state' => [
                'document_count' => 2,
                'applicant_email' => 'a@b.com',
            ],
        ]);
        $s = AuditLogDescriptionBuilder::render($log);
        $this->assertStringContainsString('a@b.com', $s);
        $this->assertStringContainsString('2', $s);
    }

    #[Test]
    public function it_describes_portal_unavailable_by_applicant(): void
    {
        $log = $this->makeLog([
            'action' => AuditAction::DocumentMarkedUnavailable->value,
            'entity_type' => (string) Document::class,
            'entity_id' => '4',
            'actor_type' => ActorType::Applicant,
            'actor_user_id' => null,
            'after_state' => [
                'request_uuid' => '6ce7a6d4-0d7d-4d7d-8d7d-000000000001',
                'document_uuid' => '1ce7a6d4-0d7d-4d7d-8d7d-000000000002',
            ],
        ]);
        $this->assertStringContainsString('not applicable', AuditLogDescriptionBuilder::render($log));
    }

    /**
     * @param  array<string, mixed>  $attrs
     */
    private function makeLog(array $attrs): AuditLog
    {
        $m = new AuditLog;
        $m->forceFill(array_merge([
            'uuid' => '3ce7a6d4-0d7d-4d7d-8d7d-0000000000aa',
            'organization_id' => 1,
            'actor_type' => ActorType::User,
            'actor_user_id' => 1,
        ], $attrs));

        return $m;
    }
}
