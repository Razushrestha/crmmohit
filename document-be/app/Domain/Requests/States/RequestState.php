<?php

namespace App\Domain\Requests\States;

use App\Domain\Requests\Transitions\MarkAwaitingReview;
use App\Domain\Requests\Transitions\MarkCompleted;
use App\Domain\Requests\Transitions\MarkExpired;
use App\Domain\Requests\Transitions\MarkInProgress;
use App\Domain\Requests\Transitions\MarkRejected;
use App\Domain\Requests\Transitions\MarkSent;
use App\Domain\Requests\Transitions\MarkViewed;
use Spatie\ModelStates\State;
use Spatie\ModelStates\StateConfig;

/**
 * Lifecycle state machine for a document Request.
 *
 * Canonical flow (see PRD §A3):
 *
 *     Draft ──▶ Sent ──▶ Viewed ──▶ InProgress ──▶ AwaitingReview ──▶ Completed
 *                │          │            │                            │
 *                └──────────┴────────────┴──▶ Expired                 │
 *                                                                      ├─▶ Rejected ──▶ InProgress (re-submit)
 *                                                                      └─▶ Archived ──▶ Draft (re-open)
 *
 * Transition guards and side effects live in the individual
 * {@see \App\Domain\Requests\Transitions\\*} classes so the state graph stays
 * declarative and easy to audit.
 */
abstract class RequestState extends State
{
    abstract public function label(): string;

    abstract public function color(): string;

    /** Terminal states cannot transition forward (archive is still allowed). */
    public function isTerminal(): bool
    {
        return false;
    }

    public static function config(): StateConfig
    {
        return parent::config()
            ->default(Draft::class)
            ->allowTransition(Draft::class, Sent::class, MarkSent::class)
            ->allowTransition(Sent::class, Viewed::class, MarkViewed::class)
            ->allowTransition(Viewed::class, InProgress::class, MarkInProgress::class)
            ->allowTransition(InProgress::class, AwaitingReview::class, MarkAwaitingReview::class)
            ->allowTransition(AwaitingReview::class, Completed::class, MarkCompleted::class)
            ->allowTransition(AwaitingReview::class, Rejected::class, MarkRejected::class)
            ->allowTransition(Rejected::class, InProgress::class, MarkInProgress::class)
            ->allowTransition(AwaitingReview::class, InProgress::class, MarkInProgress::class)
            ->allowTransition(Completed::class, InProgress::class, MarkInProgress::class)
            ->allowTransition([Sent::class, Viewed::class, InProgress::class, AwaitingReview::class], Expired::class, MarkExpired::class)
            ->allowTransition([Draft::class, Sent::class, Viewed::class, InProgress::class, AwaitingReview::class, Completed::class, Rejected::class, Expired::class], Archived::class)
            ->allowTransition(Archived::class, Draft::class);
    }
}
