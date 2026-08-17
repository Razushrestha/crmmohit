<?php

namespace App\Http\Resources\Portal;

use App\Http\Resources\CommentResource;
use App\Models\DocumentRequest;
use App\Support\Organizations\PortalDueDatePolicy;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Applicant-facing view of a DocumentRequest.
 *
 * Intentionally narrower than the internal `DocumentRequestResource`:
 *   - No internal notes or broker assignment.
 *   - No secondary-applicant contact details (confidentiality between
 *     co-applicants).
 *   - No system audit metadata.
 *
 * @mixin DocumentRequest
 */
class PortalRequestResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $state = $this->state;
        $staffPreview = (bool) $request->attributes->get('portalTokenIsStaff', false);
        $unlocked = $this->portalUnlocked() || $staffPreview;

        return [
            'id' => $this->uuid,
            'state' => [
                'value' => (string) $state,
                'label' => $state?->label(),
                'color' => $state?->color(),
                'is_terminal' => (bool) $state?->isTerminal(),
            ],
            'organization_name' => $this->whenLoaded('organization', fn () => $this->organization->name),
            'primary_applicant_name' => $this->primary_applicant_name,
            'template_name' => $this->template_name,
            'due_at' => optional($this->due_at)->toIso8601String(),
            'sent_at' => optional($this->sent_at)->toIso8601String(),
            'completed_at' => optional($this->completed_at)->toIso8601String(),
            'portal' => [
                'unlocked' => $unlocked,
                'is_staff_preview' => $staffPreview,
                'document_actions_blocked_by_due_date' => PortalDueDatePolicy::portalDocumentActionsBlocked($this->resource),
                'next_step' => $unlocked ? null : $this->portalNextStep(),
                'terms_url' => (string) config('portal.terms_url'),
                'privacy_url' => (string) config('portal.privacy_url'),
                'can_use_email' => (bool) $this->primary_applicant_email,
                'can_use_sms' => (bool) $this->primary_applicant_phone,
                'masked_email' => $this->maskEmail($this->primary_applicant_email),
                'masked_phone' => $this->maskPhone($this->primary_applicant_phone),
            ],
            'documents' => $unlocked && $this->relationLoaded('documents')
                ? PortalDocumentResource::collection($this->documents)
                : [],
            'comments' => $unlocked && $this->relationLoaded('comments')
                ? CommentResource::collection($this->comments)
                : [],
            'progress' => $unlocked && $this->relationLoaded('documents')
                ? $this->computeProgress()
                : [
                    'total' => 0,
                    'submitted' => 0,
                    'approved' => 0,
                    'percent' => 0,
                ],
        ];
    }

    private function computeProgress(): array
    {
        $docs = $this->documents;
        $total = $docs->count();
        $approved = $docs->where('status', 'approved')->count();
        $submitted = $docs->whereIn('status', ['submitted', 'approved'])->count();
        $pct = $total === 0 ? 0 : (int) round(($approved / $total) * 100);

        return [
            'total' => $total,
            'submitted' => $submitted,
            'approved' => $approved,
            'percent' => $pct,
        ];
    }

    private function maskEmail(?string $email): ?string
    {
        if ($email === null || $email === '') {
            return null;
        }
        $email = strtolower(trim($email));
        $parts = explode('@', $email, 2);
        if (count($parts) !== 2) {
            return '***';
        }
        [$local, $domain] = $parts;
        $vis = mb_substr($local, 0, min(2, mb_strlen($local)));

        return $vis.'***@'.$domain;
    }

    private function maskPhone(?string $phone): ?string
    {
        if ($phone === null || $phone === '') {
            return null;
        }
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if (strlen($digits) < 4) {
            return '***';
        }

        return '***'.substr($digits, -4);
    }
}
