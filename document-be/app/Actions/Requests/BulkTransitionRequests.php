<?php

namespace App\Actions\Requests;

use App\Actions\Action;
use App\Models\DocumentRequest;
use App\Models\User;
use Spatie\ModelStates\Exceptions\TransitionNotFound;
use Throwable;

class BulkTransitionRequests extends Action
{
    public function __construct(
        private readonly TransitionRequestState $transition,
    ) {}

    /**
     * @param  list<string>  $uuids
     * @return array{succeeded: list<string>, failed: list<array{uuid: string, code: string, message: string}>}
     */
    public function execute(
        User $actor,
        array $uuids,
        string $target,
        ?string $reason = null,
    ): array {
        $succeeded = [];
        $failed = [];

        foreach (array_values(array_unique($uuids)) as $uuid) {
            $request = DocumentRequest::query()
                ->where('uuid', $uuid)
                ->where('organization_id', $actor->organization_id)
                ->first();

            if ($request === null) {
                $failed[] = [
                    'uuid' => $uuid,
                    'code' => 'not_found',
                    'message' => 'Request not found in your organization.',
                ];

                continue;
            }

            if (! $actor->can('transition', $request)) {
                $failed[] = [
                    'uuid' => $uuid,
                    'code' => 'forbidden',
                    'message' => 'You cannot transition this request.',
                ];

                continue;
            }

            try {
                $this->transition->execute(
                    actor: $actor,
                    request: $request,
                    target: $target,
                    reason: $reason,
                );
                $succeeded[] = $uuid;
            } catch (TransitionNotFound) {
                $failed[] = [
                    'uuid' => $uuid,
                    'code' => 'invalid_transition',
                    'message' => "Cannot transition this request to '{$target}'.",
                ];
            } catch (Throwable $e) {
                $failed[] = [
                    'uuid' => $uuid,
                    'code' => 'error',
                    'message' => $e->getMessage(),
                ];
            }
        }

        return [
            'succeeded' => $succeeded,
            'failed' => $failed,
        ];
    }
}
