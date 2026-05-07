<?php

namespace App\Actions\Requests;

use App\Actions\Action;
use App\Domain\Requests\States\Archived;
use App\Domain\Requests\States\AwaitingReview;
use App\Domain\Requests\States\Completed;
use App\Domain\Requests\States\Draft;
use App\Domain\Requests\States\Expired;
use App\Domain\Requests\States\InProgress;
use App\Domain\Requests\States\Rejected;
use App\Domain\Requests\States\RequestState;
use App\Domain\Requests\States\Sent;
use App\Domain\Requests\States\Viewed;
use App\Domain\Requests\Transitions\MarkRejected;
use App\Models\DocumentRequest;
use App\Models\User;
use InvalidArgumentException;
use Spatie\ModelStates\Exceptions\TransitionNotFound;

/**
 * Central entry-point for every Request state change. Validates the
 * target state, dispatches via Spatie's Transition machinery, and lets
 * the per-transition class perform its side effects and audit write.
 */
class TransitionRequestState extends Action
{
    /** Canonical list of state names the API accepts as the target. */
    public const ALLOWED_TARGETS = [
        'draft',
        'sent',
        'viewed',
        'in_progress',
        'awaiting_review',
        'completed',
        'rejected',
        'expired',
        'archived',
    ];

    /**
     * @throws InvalidArgumentException for unknown target state names
     * @throws TransitionNotFound when the transition isn't permitted from the current state
     */
    public function execute(
        User $actor,
        DocumentRequest $request,
        string $target,
        ?string $reason = null,
        bool $confirmSend = false,
    ): DocumentRequest {
        if (! in_array($target, self::ALLOWED_TARGETS, true)) {
            throw new InvalidArgumentException("Unknown request state target: {$target}");
        }
        if ($target === 'sent' && ! $confirmSend) {
            throw new InvalidArgumentException('Explicit send confirmation is required.');
        }

        $targetClass = self::targetClass($target);

        // Authenticated user is required downstream by the audit logger.
        auth()->setUser($actor);

        if ($target === 'rejected') {
            // Custom transition with extra constructor payload.
            $request->state->transition(new MarkRejected($request, $reason));
        } else {
            $request->state->transitionTo($targetClass);
        }

        return $request->fresh(['documents', 'assignedBroker', 'creator']);
    }

    /** @return class-string<RequestState> */
    private static function targetClass(string $target): string
    {
        return match ($target) {
            'draft' => Draft::class,
            'sent' => Sent::class,
            'viewed' => Viewed::class,
            'in_progress' => InProgress::class,
            'awaiting_review' => AwaitingReview::class,
            'completed' => Completed::class,
            'rejected' => Rejected::class,
            'expired' => Expired::class,
            'archived' => Archived::class,
            default => throw new InvalidArgumentException("Unknown target: {$target}"),
        };
    }
}
