<?php

namespace Tests\Unit\Services\Audit;

use App\Domain\Enums\ActorType;
use App\Domain\Enums\AuditAction;
use App\Models\AuditLog;
use App\Services\Audit\AuditLogPresentationBuilder;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

class AuditLogPresentationBuilderTest extends TestCase
{
    #[Test]
    public function it_formats_document_rejection_with_transition_and_deep_link(): void
    {
        $log = $this->makeLog([
            'action' => AuditAction::DocumentRejected->value,
            'actor_type' => ActorType::User,
            'actor_user_id' => 5,
            'entity_type' => (string) \App\Models\Document::class,
            'entity_id' => '12',
            'before_state' => ['status' => 'submitted'],
            'after_state' => [
                'status' => 'rejected',
                'reject_reason' => 'Wrong document uploaded',
                'request_uuid' => '6ce7a6d4-0d7d-4d7d-8d7d-000000000001',
                'document_uuid' => '1ce7a6d4-0d7d-4d7d-8d7d-000000000002',
                'document_line_label' => 'Bank Statement',
                'primary_applicant_name' => 'Jane Doe',
                'primary_applicant_email' => 'jane@example.test',
            ],
        ]);

        $p = AuditLogPresentationBuilder::forLog($log);
        $this->assertSame('Document rejected', $p['title']);
        $this->assertStringContainsString('Bank Statement', (string) $p['subtitle']);
        $this->assertStringContainsString('Client Jane Doe', (string) $p['subtitle']);
        $this->assertSame('Wrong document uploaded', $p['reason']);
        $this->assertNotNull($p['status_transition']);
        $this->assertSame('Submitted', $p['status_transition']['from']);
        $this->assertSame('Rejected', $p['status_transition']['to']);
        $this->assertSame('document', $p['status_transition']['scope']);
        $this->assertSame('critical', $p['severity']);
        $this->assertSame('admin', $p['actor_kind']);
        $this->assertNotNull($p['deep_link']);
        $this->assertSame('6ce7a6d4-0d7d-4d7d-8d7d-000000000001', $p['deep_link']['request_uuid']);
        $this->assertSame('1ce7a6d4-0d7d-4d7d-8d7d-000000000002', $p['deep_link']['document_uuid']);
    }

    #[Test]
    public function it_extracts_request_uuid_from_entity_type_request(): void
    {
        $log = $this->makeLog([
            'action' => AuditAction::RequestInvitationResent->value,
            'entity_type' => 'request',
            'entity_id' => 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
            'metadata' => [
                'primary_applicant_email' => 'x@y.com',
                'request_uuid' => 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
            ],
        ]);

        $p = AuditLogPresentationBuilder::forLog($log);
        $this->assertSame('Invitation re-sent', $p['title']);
        $this->assertNotNull($p['deep_link']);
        $this->assertSame('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', $p['deep_link']['request_uuid']);
    }

    /**
     * @param  array<string, mixed>  $attrs
     */
    private function makeLog(array $attrs): AuditLog
    {
        $log = new AuditLog;
        foreach ($attrs as $k => $v) {
            $log->setAttribute($k, $v);
        }

        return $log;
    }
}
