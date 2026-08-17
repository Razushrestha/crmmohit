<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Users\ChangeUserPassword;
use App\Actions\Users\UpdateUserProfile;
use App\Http\Controllers\Api\ApiResponse;
use App\Http\Requests\Api\Me\ChangePasswordRequest;
use App\Http\Requests\Api\Me\UpdateMeRequest;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Authenticated "current user" (tenant staff or applicant) profile.
 *
 * - Read: {@see show}
 * - Profile fields: self-only; does not change email, roles, or org (see policy).
 * - Password: only when the account has a password (internal users); see {@see \App\Policies\UserPolicy::changePassword}.
 */
final class MeController
{
    use ApiResponse;

    public function __construct(
        private readonly UpdateUserProfile $updateUserProfile,
        private readonly ChangeUserPassword $changeUserPassword,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->load(['organization', 'roles']);

        return $this->success(data: new UserResource($user));
    }

    public function update(UpdateMeRequest $request): JsonResponse
    {
        $current = $request->user();
        $contactEmail = $request->has('contact_email')
            ? $request->contactEmail()
            : $current->contact_email;

        $user = $this->updateUserProfile->execute(
            $current,
            $request->name(),
            $request->phone(),
            $contactEmail,
            $request->notifyCopyToContact(),
        );

        $user->load(['organization', 'roles']);

        return $this->success(data: new UserResource($user));
    }

    public function updatePassword(ChangePasswordRequest $request): JsonResponse
    {
        $user = $this->changeUserPassword->execute(
            $request->user(),
            (string) $request->input('current_password'),
            (string) $request->input('password'),
        );

        $user->load(['organization', 'roles']);

        return $this->success(data: new UserResource($user));
    }

    public function notifications(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 20), 1), 100);
        $unreadOnly = filter_var($request->query('unread', false), FILTER_VALIDATE_BOOL);

        $query = $unreadOnly
            ? $request->user()->unreadNotifications()
            : $request->user()->notifications();

        $notifications = $query->paginate($perPage);

        return $this->success(data: [
            'items' => NotificationResource::collection($notifications->items()),
            'meta' => [
                'current_page' => $notifications->currentPage(),
                'last_page' => $notifications->lastPage(),
                'total' => $notifications->total(),
                'per_page' => $notifications->perPage(),
                'unread_total' => $request->user()->unreadNotifications()->count(),
            ],
        ]);
    }

    public function markAllNotificationsRead(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return $this->success(data: ['read_all' => true]);
    }

    public function markNotificationRead(Request $request, string $notificationId): JsonResponse
    {
        /** @var DatabaseNotification|null $notification */
        $notification = $request->user()->notifications()->whereKey($notificationId)->first();
        abort_if($notification === null, 404);

        if ($notification->read_at === null) {
            $notification->markAsRead();
        }

        return $this->success(data: [
            'read' => true,
            'id' => (string) $notification->id,
        ]);
    }
}
