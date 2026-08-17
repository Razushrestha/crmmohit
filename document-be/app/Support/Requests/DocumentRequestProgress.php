<?php

namespace App\Support\Requests;

use App\Models\DocumentRequest;

/**
 * Centralises progress math for {@see DocumentRequest} so list/detail resources
 * and future analytics can share a single definition of “percent” and
 * “missing required” without duplicating business rules in controllers.
 */
final class DocumentRequestProgress
{
    /**
     * @return array{
     *   total: int,
     *   submitted: int,
     *   approved: int,
     *   percent: int,
     *   required_total: int,
     *   required_approved: int,
     *   required_percent: int,
     *   missing_required: int
     * }
     */
    public static function forModel(DocumentRequest $request): array
    {
        $request->loadMissing('documents');
        $docs = $request->documents;

        $total = $docs->count();
        $approved = $docs->where('status', 'approved')->count();
        $submitted = $docs->whereIn('status', ['submitted', 'approved'])->count();
        // Progress reflects real client submissions (submitted + approved),
        // not checklist size completion by approvals only.
        $percent = $total === 0 ? 0 : (int) round(($submitted / $total) * 100);

        $required = $docs->where('is_required', true);
        $requiredTotal = $required->count();
        $requiredApproved = $required->where('status', 'approved')->count();
        $missingRequired = $required->whereNotIn('status', ['approved', 'not_applicable'])->count();
        $requiredPercent = $requiredTotal === 0 ? 0 : (int) round(($requiredApproved / $requiredTotal) * 100);

        return [
            'total' => $total,
            'submitted' => $submitted,
            'approved' => $approved,
            'percent' => $percent,
            'required_total' => $requiredTotal,
            'required_approved' => $requiredApproved,
            'required_percent' => $requiredPercent,
            'missing_required' => $missingRequired,
        ];
    }
}
