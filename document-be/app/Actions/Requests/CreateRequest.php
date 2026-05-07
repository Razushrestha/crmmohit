<?php

namespace App\Actions\Requests;

use App\Actions\Action;
use App\Domain\Enums\AuditAction;
use App\Models\Document;
use App\Models\DocumentLibraryItem;
use App\Models\DocumentRequest;
use App\Models\Template;
use App\Models\TemplateDocument;
use App\Models\User;
use App\Services\Audit\AuditLogger;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CreateRequest extends Action
{
    public function __construct(private readonly AuditLogger $auditLogger) {}

    /**
     * Create a Draft request from a template (preferred) or ad-hoc
     * document list ("manual" path in the PRD).
     *
     * When a template is set and the client also sends a `documents` array
     * of the same length, those rows override the template snapshot
     * (e.g. per-applicant toggles, wording tweaks) — the server still
     * anchors the template for audit.
     *
     * @param  array{primary_name: string, primary_email?: ?string, primary_phone?: ?string, has_secondary?: bool, secondary_name?: ?string, secondary_email?: ?string, secondary_phone?: ?string, loan_scenario?: ?string, notes?: ?string}  $applicant
     * @param  array<int, array<string, mixed>>  $clientDocuments
     */
    public function execute(
        User $actor,
        ?Template $template,
        ?int $assignedBrokerId,
        array $applicant,
        array $clientDocuments = [],
        CarbonImmutable $dueAt,
        bool $allowPortalUploadAfterDueAt,
    ): DocumentRequest {
        return DB::transaction(function () use (
            $actor, $template, $assignedBrokerId, $applicant, $clientDocuments, $dueAt, $allowPortalUploadAfterDueAt
        ): DocumentRequest {
            $documents = $this->materializeDocuments(
                $actor,
                $template,
                $clientDocuments,
            );

            if (($applicant['has_secondary'] ?? false) !== true) {
                foreach ($documents as $i => $row) {
                    $documents[$i]['applies_to_secondary'] = false;
                }
            }

            if ($documents === []) {
                throw ValidationException::withMessages([
                    'documents' => [__('A request must include at least one document.')],
                ]);
            }

            $request = DocumentRequest::create([
                'organization_id' => $actor->organization_id,
                'template_id' => $template?->id,
                'template_name' => $template?->name,
                'assigned_broker_id' => $assignedBrokerId ?? $actor->id,
                'created_by_id' => $actor->id,
                'primary_applicant_name' => $applicant['primary_name'],
                'primary_applicant_email' => $applicant['primary_email'] ?? null,
                'primary_applicant_phone' => $applicant['primary_phone'] ?? null,
                'has_secondary_applicant' => (bool) ($applicant['has_secondary'] ?? false),
                'secondary_applicant_name' => $applicant['secondary_name'] ?? null,
                'secondary_applicant_email' => $applicant['secondary_email'] ?? null,
                'secondary_applicant_phone' => $applicant['secondary_phone'] ?? null,
                'loan_scenario' => $applicant['loan_scenario'] ?? null,
                'notes' => $applicant['notes'] ?? null,
                'due_at' => $dueAt,
                'allow_portal_upload_after_due_at' => $allowPortalUploadAfterDueAt,
            ]);

            foreach ($documents as $position => $doc) {
                $request->documents()->create([
                    'document_library_item_id' => $doc['document_library_item_id'] ?? null,
                    'name' => $doc['name'],
                    'category' => $doc['category'] ?? null,
                    'description' => $doc['description'] ?? null,
                    'is_required' => $doc['is_required'] ?? true,
                    'applies_to_primary' => (bool) ($doc['applies_to_primary'] ?? true),
                    'applies_to_secondary' => (bool) ($doc['applies_to_secondary'] ?? false),
                    'accepted_formats' => $doc['accepted_formats'] ?? null,
                    'max_size_mb' => $doc['max_size_mb'] ?? 20,
                    'position' => $position,
                    'status' => Document::STATUS_REQUESTED,
                ]);
            }

            $this->auditLogger->log(
                AuditAction::RequestCreated,
                actor: $actor,
                entityType: DocumentRequest::class,
                entityId: $request->id,
                afterState: [
                    'request_uuid' => (string) $request->uuid,
                    'template_id' => $template?->id,
                    'template_name' => $template?->name,
                    'document_count' => count($documents),
                    'primary_applicant_name' => $request->primary_applicant_name,
                    'applicant_email' => $request->primary_applicant_email,
                    'due_at' => $request->due_at?->toIso8601String(),
                    'allow_portal_upload_after_due_at' => $request->allow_portal_upload_after_due_at,
                ],
            );

            return $request->fresh(['documents', 'assignedBroker']);
        });
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function materializeDocuments(
        User $actor,
        ?Template $template,
        array $clientDocuments,
    ): array {
        if ($template === null) {
            return array_values(array_map(
                fn (array $d): array => $this->normalizeClientRow($this->attachLibraryItemId($actor, $d)),
                $clientDocuments
            ));
        }

        $templateRows = $template->documents()->orderBy('position')->get();

        if ($clientDocuments === []) {
            return $templateRows
                ->map(fn (TemplateDocument $d) => $this->normalizeClientRow($this->rowFromTemplate($d)))
                ->all();
        }

        if (count($clientDocuments) !== $templateRows->count()) {
            throw ValidationException::withMessages([
                'documents' => [__('The documents list must match the template: expected :n rows (one per template document).', [
                    'n' => $templateRows->count(),
                ])],
            ]);
        }

        $out = [];
        foreach ($templateRows as $i => $trow) {
            $out[] = $this->mergeTemplateAndClient(
                $actor,
                $trow,
                is_array($clientDocuments[$i] ?? null) ? $clientDocuments[$i] : []
            );
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    private function attachLibraryItemId(User $actor, array $row): array
    {
        if (! empty($row['document_library_item_uuid'])) {
            $id = DocumentLibraryItem::query()
                ->where('uuid', $row['document_library_item_uuid'])
                ->where('organization_id', $actor->organization_id)
                ->where('status', DocumentLibraryItem::STATUS_ACTIVE)
                ->value('id');
            $row['document_library_item_id'] = $id;
            unset($row['document_library_item_uuid']);
        }

        return $row;
    }

    /**
     * @return array<string, mixed>
     */
    private function rowFromTemplate(TemplateDocument $d): array
    {
        return [
            'document_library_item_id' => $d->document_library_item_id,
            'name' => $d->name,
            'category' => $d->category,
            'description' => $d->description,
            'is_required' => (bool) $d->is_required,
            'applies_to_primary' => (bool) $d->applies_to_primary,
            'applies_to_secondary' => (bool) $d->applies_to_secondary,
            'accepted_formats' => $d->accepted_formats,
            'max_size_mb' => (int) $d->max_size_mb,
        ];
    }

    /**
     * @param  array<string, mixed>  $client
     * @return array<string, mixed>
     */
    private function mergeTemplateAndClient(
        User $actor,
        TemplateDocument $trow,
        array $client,
    ): array {
        $base = $this->rowFromTemplate($trow);

        $allow = [
            'name',
            'category',
            'description',
            'is_required',
            'applies_to_primary',
            'applies_to_secondary',
            'accepted_formats',
            'max_size_mb',
        ];

        foreach ($allow as $key) {
            if (array_key_exists($key, $client)) {
                $base[$key] = $client[$key];
            }
        }

        $merged = array_merge($base, array_intersect_key($client, array_flip(['document_library_item_uuid'])));
        $merged = $this->attachLibraryItemId($actor, $merged);
        if (($merged['document_library_item_id'] ?? null) === null) {
            $merged['document_library_item_id'] = $base['document_library_item_id'] ?? null;
        }

        return $this->normalizeClientRow($merged);
    }

    /**
     * @param  array<string, mixed>  $row
     * @return array<string, mixed>
     */
    private function normalizeClientRow(array $row): array
    {
        $row['is_required'] = (bool) ($row['is_required'] ?? true);
        $row['applies_to_primary'] = (bool) ($row['applies_to_primary'] ?? true);
        $row['applies_to_secondary'] = (bool) ($row['applies_to_secondary'] ?? false);
        $row['max_size_mb'] = (int) ($row['max_size_mb'] ?? 20);
        if (! $row['applies_to_primary'] && ! $row['applies_to_secondary']) {
            throw ValidationException::withMessages([
                'documents' => [__('Each document must apply to the primary applicant, the secondary applicant, or both.')],
            ]);
        }

        return $row;
    }
}
