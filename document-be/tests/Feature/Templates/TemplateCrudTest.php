<?php

namespace Tests\Feature\Templates;

use App\Domain\Enums\UserRole;
use App\Models\DocumentLibraryItem;
use App\Models\Organization;
use App\Models\Template;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TemplateCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_create_template_with_documents(): void
    {
        [$org, $admin] = $this->adminIn();
        Sanctum::actingAs($admin);

        $response = $this->postJson('/api/v1/templates', [
            'name' => 'Home Loan - Standard',
            'description' => 'Baseline docs for a home loan application.',
            'default_due_days' => 14,
            'reminder_schedule' => [2, 4, 6],
            'documents' => [
                [
                    'name' => 'Payslip',
                    'category' => 'Income',
                    'is_required' => true,
                    'accepted_formats' => ['pdf', 'jpg'],
                    'max_size_mb' => 20,
                ],
                [
                    'name' => 'Driver Licence',
                    'is_required' => true,
                ],
            ],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.name', 'Home Loan - Standard')
            ->assertJsonPath('data.default_due_days', 14)
            ->assertJsonPath('data.reminder_uses_default', false)
            ->assertJsonPath('data.effective_reminder_schedule', [2, 4, 6])
            ->assertJsonCount(2, 'data.documents');

        $this->assertDatabaseHas('audit_logs', ['action' => 'template.created']);
        $this->assertSame(1, Template::query()->count());
    }

    public function test_broker_can_create_template(): void
    {
        $org = Organization::factory()->create();
        $broker = User::factory()->inOrganization($org)->create();
        $broker->assignRole(UserRole::Broker->value);

        Sanctum::actingAs($broker);

        $response = $this->postJson('/api/v1/templates', [
            'name' => 'Broker template',
            'default_due_days' => 7,
            'reminder_schedule' => [1, 3],
            'documents' => [
                [
                    'name' => 'Payslip',
                    'category' => 'Income',
                    'is_required' => true,
                    'accepted_formats' => ['pdf', 'jpg'],
                    'max_size_mb' => 20,
                ],
            ],
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.name', 'Broker template')
            ->assertJsonPath('data.reminder_uses_default', false)
            ->assertJsonPath('data.effective_reminder_schedule', [1, 3]);
    }

    public function test_template_list_is_org_scoped(): void
    {
        [$orgA, $adminA] = $this->adminIn();
        [$orgB] = $this->adminIn();

        Template::factory()->for($orgA)->create(['name' => 'A-Template']);
        Template::factory()->for($orgB)->create(['name' => 'B-Template']);

        Sanctum::actingAs($adminA);

        $response = $this->getJson('/api/v1/templates');

        $response->assertOk();

        $names = collect($response->json('data'))->pluck('name')->all();
        $this->assertContains('A-Template', $names);
        $this->assertNotContains('B-Template', $names);
    }

    public function test_template_list_includes_all_business_type_tags_for_the_same_org(): void
    {
        $org = Organization::factory()->create(['business_type' => 'other']);
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);
        Sanctum::actingAs($admin);

        Template::factory()->for($org)->create([
            'name' => 'Generic',
            'business_type' => null,
        ]);
        Template::factory()->for($org)->create([
            'name' => 'Tagged mortgage',
            'business_type' => 'mortgage_finance',
        ]);

        $response = $this->getJson('/api/v1/templates');
        $response->assertOk();
        $names = collect($response->json('data'))->pluck('name')->all();
        $this->assertContains('Generic', $names);
        $this->assertContains('Tagged mortgage', $names);
    }

    public function test_admin_can_archive_template(): void
    {
        [$org, $admin] = $this->adminIn();
        $template = Template::factory()->for($org)->create();

        Sanctum::actingAs($admin);

        $response = $this->postJson("/api/v1/templates/{$template->uuid}/archive");

        $response->assertOk()
            ->assertJsonPath('data.id', $template->uuid);

        $this->assertNotNull($template->fresh()->archived_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'template.archived']);
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    public function test_template_documents_store_optional_library_item_uuid(): void
    {
        [$org, $admin] = $this->adminIn();
        Sanctum::actingAs($admin);

        $library = DocumentLibraryItem::query()->create([
            'organization_id' => $org->id,
            'business_type' => $org->business_type,
            'name' => 'Bank statement',
            'category' => 'Income',
            'status' => DocumentLibraryItem::STATUS_ACTIVE,
            'position' => 0,
            'created_by_id' => $admin->id,
            'updated_by_id' => $admin->id,
        ]);

        $response = $this->postJson('/api/v1/templates', [
            'name' => 'Pack with library link',
            'default_due_days' => 14,
            'documents' => [
                [
                    'name' => $library->name,
                    'category' => $library->category,
                    'is_required' => true,
                    'accepted_formats' => ['pdf'],
                    'max_size_mb' => 20,
                    'document_library_item_uuid' => $library->uuid,
                ],
            ],
        ]);

        $response->assertStatus(201)->assertJsonCount(1, 'data.documents');

        $template = Template::query()->where('organization_id', $org->id)->latest()->firstOrFail();
        $this->assertDatabaseHas('template_documents', [
            'template_id' => $template->id,
            'document_library_item_id' => $library->id,
            'name' => $library->name,
        ]);
    }

    /**
     * @return array{0: Organization, 1: User}
     */
    private function adminIn(): array
    {
        $org = Organization::factory()->create();
        $admin = User::factory()->inOrganization($org)->create();
        $admin->assignRole(UserRole::Admin->value);

        return [$org, $admin];
    }
}
