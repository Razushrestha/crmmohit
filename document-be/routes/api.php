<?php

use App\Http\Controllers\Api\V1\Auth\AcceptTenantAdminInvitationController;
use App\Http\Controllers\Api\V1\Auth\LoginController;
use App\Http\Controllers\Api\V1\Auth\LogoutController;
use App\Http\Controllers\Api\V1\Auth\OtpController;
use App\Http\Controllers\Api\V1\CommentController;
use App\Http\Controllers\Api\V1\ClientCallController;
use App\Http\Controllers\Api\V1\DocumentController;
use App\Http\Controllers\Api\V1\DocumentCategoryController;
use App\Http\Controllers\Api\V1\DocumentLibraryController;
use App\Http\Controllers\Api\V1\DocumentMetadataController;
use App\Http\Controllers\Api\V1\DocumentRequestController;
use App\Http\Controllers\Api\V1\RequestMetricsController;
use App\Http\Controllers\Api\V1\DocumentUploadController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\MeController;
use App\Http\Controllers\Api\V1\Onboarding\BusinessTypeOnboardingController;
use App\Http\Controllers\Api\V1\ReferralController;
use App\Http\Controllers\Api\V1\OrganizationSettingsController;
use App\Http\Controllers\Api\V1\OrganizationSmsVerifyController;
use App\Http\Controllers\Api\V1\OrganizationTwilioVerifyController;
use App\Http\Controllers\Api\V1\Platform\PlatformAuditLogController;
use App\Http\Controllers\Api\V1\Platform\PlatformComplianceAccessHistoryController;
use App\Http\Controllers\Api\V1\Platform\PlatformComplianceAlertController;
use App\Http\Controllers\Api\V1\Platform\PlatformComplianceConsentRecordController;
use App\Http\Controllers\Api\V1\Platform\PlatformComplianceOtpLogController;
use App\Http\Controllers\Api\V1\Platform\PlatformComplianceRetentionController;
use App\Http\Controllers\Api\V1\Platform\PlatformDashboardController;
use App\Http\Controllers\Api\V1\Platform\PlatformDocumentBlueprintController;
use App\Http\Controllers\Api\V1\Platform\PlatformOperatorController;
use App\Http\Controllers\Api\V1\Platform\PlatformOperationsController;
use App\Http\Controllers\Api\V1\Platform\PlatformOrganizationController;
use App\Http\Controllers\Api\V1\Platform\PlatformSupportTicketAttachmentController;
use App\Http\Controllers\Api\V1\Platform\PlatformSupportTicketController;
use App\Http\Controllers\Api\V1\SupportTicketAttachmentController;
use App\Http\Controllers\Api\V1\RolePermissionController;
use App\Http\Controllers\Api\V1\SupportTicketController;
use App\Http\Controllers\Api\V1\TemplateController;
use App\Http\Controllers\Api\V1\Tenant\TenantAuditLogController;
use App\Http\Controllers\Api\V1\Tenant\TenantDataSubjectRequestController;
use App\Http\Controllers\Api\V1\Tenant\TenantRecycleBinController;
use App\Http\Controllers\Api\V1\UserController;
use App\Domain\Enums\AppPermission;
use App\Http\Controllers\Portal\PortalAccessController;
use App\Http\Controllers\Portal\PortalCommentController;
use App\Http\Controllers\Portal\PortalDocumentUnavailableController;
use App\Http\Controllers\Portal\PortalRequestController;
use App\Http\Controllers\Portal\PortalUploadController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', HealthController::class);

    Route::prefix('auth')->group(function (): void {
        Route::post('/accept-invitation', AcceptTenantAdminInvitationController::class)
            ->middleware('throttle:12,1');

        Route::post('/login', LoginController::class)
            ->middleware('throttle:auth-login');

        Route::post('/otp/request', [OtpController::class, 'request'])
            ->middleware('throttle:otp-request');

        Route::post('/otp/verify', [OtpController::class, 'verify'])
            ->middleware('throttle:otp-verify');

        Route::post('/logout', LogoutController::class)
            ->middleware(['auth:sanctum', 'tenant.context']);
    });

    Route::middleware(['auth:sanctum', 'tenant.context'])->group(function (): void {
        Route::get('/me', [MeController::class, 'show']);
        Route::patch('/me', [MeController::class, 'update'])->middleware('throttle:30,1');
        Route::put('/me/password', [MeController::class, 'updatePassword'])->middleware('throttle:6,1');
        Route::get('/me/notifications', [MeController::class, 'notifications'])->middleware('throttle:60,1');
        Route::post('/me/notifications/read-all', [MeController::class, 'markAllNotificationsRead'])->middleware('throttle:30,1');
        Route::post('/me/notifications/{notificationId}/read', [MeController::class, 'markNotificationRead'])->middleware('throttle:120,1');

        Route::get('/referral/ledger', [ReferralController::class, 'ledger'])->middleware('throttle:60,1');

        Route::post('/onboarding/business-type', [BusinessTypeOnboardingController::class, 'store'])
            ->middleware('throttle:12,1');
        Route::get('/onboarding/business-types', [BusinessTypeOnboardingController::class, 'index'])
            ->middleware('throttle:60,1');

        // Global (cross-tenant) system operators; see SetRequestAccessContext.
        Route::prefix('platform')->group(function (): void {
            Route::middleware('can:'.AppPermission::PlatformTenantsRead->value)->group(function (): void {
                Route::get('/dashboard/overview', [PlatformDashboardController::class, 'overview'])
                    ->middleware('throttle:60,1');
                Route::get('/subscriptions/overview', [PlatformOperationsController::class, 'subscriptionsOverview'])
                    ->middleware('throttle:60,1');
                Route::get('/subscription-plans/{plan}/subscription-usage', [PlatformOperationsController::class, 'billingPlanSubscriptionUsage'])
                    ->middleware('throttle:60,1');
                Route::get('/ocr/overview', [PlatformOperationsController::class, 'ocrOverview'])
                    ->middleware('throttle:60,1');
                Route::get('/support/overview', [PlatformOperationsController::class, 'supportOverview'])
                    ->middleware('throttle:60,1');
                Route::get('/support/tickets', [PlatformSupportTicketController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/support/tickets/{ticket}/messages', [PlatformSupportTicketController::class, 'messages'])
                    ->middleware('throttle:60,1');
                Route::get('/support/tickets/{ticket}/attachments/download-url', [PlatformSupportTicketAttachmentController::class, 'download'])
                    ->middleware('throttle:60,1');
                Route::get('/growth/overview', [PlatformOperationsController::class, 'growthOverview'])
                    ->middleware('throttle:60,1');
                Route::get('/config', [PlatformOperationsController::class, 'config'])
                    ->middleware('throttle:60,1');
                Route::get('/document-blueprints/industries', [PlatformDocumentBlueprintController::class, 'industries'])
                    ->middleware('throttle:60,1');
                Route::get('/document-blueprints/industries/{industryKey}/tenant-usage', [PlatformDocumentBlueprintController::class, 'industryTenantUsage'])
                    ->middleware('throttle:60,1');
                Route::get('/document-blueprints/templates', [PlatformDocumentBlueprintController::class, 'templates'])
                    ->middleware('throttle:60,1');
                Route::get('/document-blueprints/categories', [PlatformDocumentBlueprintController::class, 'categories'])
                    ->middleware('throttle:60,1');
                Route::get('/document-blueprints/businesses/{business}/categories', [PlatformDocumentBlueprintController::class, 'categoriesForBusiness'])
                    ->middleware('throttle:60,1');
                Route::get('/document-blueprints/documents', [PlatformDocumentBlueprintController::class, 'documents'])
                    ->middleware('throttle:60,1');
                Route::get('/organizations', [PlatformOrganizationController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/organizations/{organization}', [PlatformOrganizationController::class, 'show'])
                    ->middleware('throttle:60,1');
                Route::get('/organizations/{organization}/users', [PlatformOrganizationController::class, 'users'])
                    ->middleware('throttle:60,1');
                Route::get('/organizations/{organization}/documents', [PlatformOrganizationController::class, 'documents'])
                    ->middleware('throttle:60,1');
            });
            Route::middleware('can:'.AppPermission::PlatformTenantsManage->value)->group(function (): void {
                Route::post('/organizations', [PlatformOrganizationController::class, 'store'])
                    ->middleware('throttle:30,1');
                Route::patch('/organizations/{organization}', [PlatformOrganizationController::class, 'update'])
                    ->middleware('throttle:30,1');
                Route::post('/organizations/{organization}/suspend', [PlatformOrganizationController::class, 'suspend'])
                    ->middleware('throttle:30,1');
                Route::post('/organizations/{organization}/reactivate', [PlatformOrganizationController::class, 'reactivate'])
                    ->middleware('throttle:30,1');
                Route::patch('/config', [PlatformOperationsController::class, 'updateConfig'])
                    ->middleware('throttle:30,1');
                Route::delete('/subscription-plans/{plan}', [PlatformOperationsController::class, 'destroyBillingPlan'])
                    ->middleware('throttle:30,1');
                Route::post('/subscription-plans/{plan}/archive', [PlatformOperationsController::class, 'archiveBillingPlan'])
                    ->middleware('throttle:30,1');
                Route::patch('/support/tickets/{ticket}', [PlatformSupportTicketController::class, 'update'])
                    ->middleware('throttle:30,1');
                Route::post('/support/tickets/{ticket}/messages', [PlatformSupportTicketController::class, 'storeMessage'])
                    ->middleware('throttle:30,1');
                Route::post('/support/tickets/{ticket}/attachments/upload-url', [PlatformSupportTicketAttachmentController::class, 'issue'])
                    ->middleware('throttle:30,1');
                Route::post('/support/tickets/{ticket}/attachments/upload', [PlatformSupportTicketAttachmentController::class, 'upload'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/industries', [PlatformDocumentBlueprintController::class, 'storeIndustry'])
                    ->middleware('throttle:30,1');
                Route::patch('/document-blueprints/industries/{industryKey}', [PlatformDocumentBlueprintController::class, 'updateIndustry'])
                    ->middleware('throttle:30,1');
                Route::delete('/document-blueprints/industries/{industryKey}', [PlatformDocumentBlueprintController::class, 'destroyIndustry'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/industries/{industryKey}/archive', [PlatformDocumentBlueprintController::class, 'archiveIndustry'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/templates', [PlatformDocumentBlueprintController::class, 'storeTemplate'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/templates/{template}/clone', [PlatformDocumentBlueprintController::class, 'cloneTemplate'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/templates/{template}/publish', [PlatformDocumentBlueprintController::class, 'publishTemplate'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/templates/{template}/documents', [PlatformDocumentBlueprintController::class, 'storeTemplateDocument'])
                    ->middleware('throttle:30,1');
                Route::patch('/document-blueprints/templates/{template}/documents/{document}', [PlatformDocumentBlueprintController::class, 'updateTemplateDocument'])
                    ->middleware('throttle:30,1');
                Route::delete('/document-blueprints/templates/{template}/documents/{document}', [PlatformDocumentBlueprintController::class, 'destroyTemplateDocument'])
                    ->middleware('throttle:30,1');
                Route::patch('/document-blueprints/templates/{template}', [PlatformDocumentBlueprintController::class, 'updateTemplate'])
                    ->middleware('throttle:30,1');
                Route::delete('/document-blueprints/templates/{template}', [PlatformDocumentBlueprintController::class, 'destroyTemplate'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/categories', [PlatformDocumentBlueprintController::class, 'storeCategory'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/businesses/{business}/categories', [PlatformDocumentBlueprintController::class, 'storeCategoryForBusiness'])
                    ->middleware('throttle:30,1');
                Route::patch('/document-blueprints/categories/{category}', [PlatformDocumentBlueprintController::class, 'updateCategory'])
                    ->middleware('throttle:30,1');
                Route::delete('/document-blueprints/categories/{category}', [PlatformDocumentBlueprintController::class, 'destroyCategory'])
                    ->middleware('throttle:30,1');
                Route::post('/document-blueprints/documents', [PlatformDocumentBlueprintController::class, 'storeDocument'])
                    ->middleware('throttle:30,1');
                Route::patch('/document-blueprints/documents/{document}', [PlatformDocumentBlueprintController::class, 'updateDocument'])
                    ->middleware('throttle:30,1');
                Route::delete('/document-blueprints/documents/{document}', [PlatformDocumentBlueprintController::class, 'destroyDocument'])
                    ->middleware('throttle:30,1');
                Route::delete('/organizations/{organization}', [PlatformOrganizationController::class, 'destroy'])
                    ->middleware('throttle:30,1');
                Route::post('/compliance/alerts', [PlatformComplianceAlertController::class, 'store'])
                    ->middleware('throttle:30,1');
                Route::patch('/compliance/alerts/{uuid}', [PlatformComplianceAlertController::class, 'update'])
                    ->middleware('throttle:30,1');
                Route::post('/compliance/alerts/{uuid}/notes', [PlatformComplianceAlertController::class, 'storeNote'])
                    ->middleware('throttle:30,1');
                Route::post('/compliance/consent-records/sync-from-audit', [PlatformComplianceConsentRecordController::class, 'syncFromAudit'])
                    ->middleware('throttle:12,1');
                Route::patch('/compliance/consent-records/{uuid}/revoke', [PlatformComplianceConsentRecordController::class, 'revoke'])
                    ->middleware('throttle:30,1');
                Route::post('/compliance/retention/policies', [PlatformComplianceRetentionController::class, 'policiesStore'])
                    ->middleware('throttle:30,1');
                Route::patch('/compliance/retention/policies/{uuid}', [PlatformComplianceRetentionController::class, 'policiesUpdate'])
                    ->middleware('throttle:30,1');
                Route::delete('/compliance/retention/policies/{uuid}', [PlatformComplianceRetentionController::class, 'policiesDestroy'])
                    ->middleware('throttle:30,1');
                Route::post('/compliance/retention/policies/{uuid}/simulate', [PlatformComplianceRetentionController::class, 'simulate'])
                    ->middleware('throttle:30,1');
                Route::post('/compliance/retention/policies/{uuid}/jobs', [PlatformComplianceRetentionController::class, 'enqueueJob'])
                    ->middleware('throttle:30,1');
            });
            Route::middleware('can:'.AppPermission::PlatformAuditView->value)->group(function (): void {
                Route::get('/audit-logs', [PlatformAuditLogController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/overview', [PlatformOperationsController::class, 'complianceOverview'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/alerts', [PlatformComplianceAlertController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/alerts/{uuid}/notes', [PlatformComplianceAlertController::class, 'notes'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/otp-logs', [PlatformComplianceOtpLogController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/consent-records', [PlatformComplianceConsentRecordController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/access-history', [PlatformComplianceAccessHistoryController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/retention/policies', [PlatformComplianceRetentionController::class, 'policiesIndex'])
                    ->middleware('throttle:60,1');
                Route::get('/compliance/retention/jobs', [PlatformComplianceRetentionController::class, 'jobsIndex'])
                    ->middleware('throttle:60,1');
            });
            Route::middleware('can:'.AppPermission::PlatformOperatorsView->value)->group(function (): void {
                Route::get('/operator-users', [PlatformOperatorController::class, 'index'])
                    ->middleware('throttle:60,1');
                Route::get('/operator-users/{platformUser}', [PlatformOperatorController::class, 'show'])
                    ->middleware('throttle:60,1');
            });
            Route::middleware('can:'.AppPermission::PlatformOperatorsManage->value)->group(function (): void {
                Route::post('/operator-users', [PlatformOperatorController::class, 'store'])
                    ->middleware('throttle:30,1');
                Route::patch('/operator-users/{platformUser}', [PlatformOperatorController::class, 'update'])
                    ->middleware('throttle:30,1');
                Route::delete('/operator-users/{platformUser}', [PlatformOperatorController::class, 'destroy'])
                    ->middleware('throttle:30,1');
            });
        });

        // Tenant users (company team).
        Route::prefix('users')->group(function (): void {
            Route::middleware('can:'.AppPermission::UsersView->value)->group(function (): void {
                Route::get('/', [UserController::class, 'index']);
            });
            Route::middleware('can:'.AppPermission::UsersManage->value)->group(function (): void {
                Route::post('/', [UserController::class, 'store'])->middleware('throttle:30,1');
                Route::patch('/{member}', [UserController::class, 'update'])->middleware('throttle:30,1');
                Route::delete('/{member}', [UserController::class, 'destroy'])->middleware('throttle:30,1');
            });
        });

        Route::prefix('roles-permissions')->group(function (): void {
            Route::middleware('can:'.AppPermission::UsersView->value)->group(function (): void {
                Route::get('/', [RolePermissionController::class, 'index']);
            });
            Route::middleware('can:'.AppPermission::UsersManage->value)->group(function (): void {
                Route::patch('/', [RolePermissionController::class, 'update'])->middleware('throttle:20,1');
            });
        });

        // Tenant-scoped audit stream for internal operations.
        Route::middleware('can:'.AppPermission::AuditView->value)->group(function (): void {
            Route::get('/audit-logs', [TenantAuditLogController::class, 'index'])
                ->middleware('throttle:60,1');
        });
        Route::middleware('can:'.AppPermission::OrganizationsManage->value)->group(function (): void {
            Route::get('/compliance/data-requests', [TenantDataSubjectRequestController::class, 'index'])
                ->middleware('throttle:60,1');
            Route::post('/compliance/data-requests', [TenantDataSubjectRequestController::class, 'store'])
                ->middleware('throttle:20,1');
            Route::patch('/compliance/data-requests/{dataRequest}', [TenantDataSubjectRequestController::class, 'update'])
                ->middleware('throttle:20,1');
        });

        // Soft-deleted resources (document requests, templates).
        Route::middleware('can:'.AppPermission::RecycleBinView->value)->group(function (): void {
            Route::get('/recycle-bin', [TenantRecycleBinController::class, 'index'])
                ->middleware('throttle:60,1');
            Route::post('/recycle-bin/restore', [TenantRecycleBinController::class, 'restore'])
                ->middleware('throttle:30,1');
        });
        Route::middleware('can:'.AppPermission::RecycleBinPurge->value)->group(function (): void {
            Route::delete('/recycle-bin/{type}/{uuid}', [TenantRecycleBinController::class, 'destroy'])
                ->whereIn('type', ['document-requests', 'templates'])
                ->middleware('throttle:20,1');
        });

        // Templates — admin-managed request blueprints.
        Route::prefix('templates')->group(function (): void {
            Route::get('/', [TemplateController::class, 'index']);
            Route::post('/', [TemplateController::class, 'store']);
            Route::get('/{template}', [TemplateController::class, 'show']);
            Route::patch('/{template}', [TemplateController::class, 'update']);
            Route::post('/{template}/archive', [TemplateController::class, 'archive']);
            Route::post('/{template}/duplicate', [TemplateController::class, 'duplicate']);
            Route::delete('/{template}', [TemplateController::class, 'destroy']);
        });

        Route::prefix('document-library')->group(function (): void {
            Route::get('/', [DocumentLibraryController::class, 'index']);
            Route::post('/', [DocumentLibraryController::class, 'store']);
            Route::get('/{item}/deletion-preview', [DocumentLibraryController::class, 'deletionPreview']);
            Route::patch('/{item}', [DocumentLibraryController::class, 'update']);
            Route::delete('/{item}', [DocumentLibraryController::class, 'destroy']);
        });

        Route::prefix('document-categories')->group(function (): void {
            Route::get('/', [DocumentCategoryController::class, 'index']);
            Route::post('/', [DocumentCategoryController::class, 'store']);
            Route::patch('/{category}', [DocumentCategoryController::class, 'update']);
            Route::delete('/{category}', [DocumentCategoryController::class, 'destroy']);
        });

        // Document requests — the Batch-2 core workflow.
        Route::prefix('requests')->group(function (): void {
            Route::get('/metrics', RequestMetricsController::class);
            Route::get('/', [DocumentRequestController::class, 'index']);
            Route::post('/', [DocumentRequestController::class, 'store']);
            Route::post('/bulk-transition', [DocumentRequestController::class, 'bulkTransition'])
                ->middleware('throttle:30,1');
            Route::get('/{request}', [DocumentRequestController::class, 'show']);
            Route::patch('/{request}', [DocumentRequestController::class, 'update'])
                ->middleware('throttle:30,1');
            Route::post('/{request}/documents', [DocumentRequestController::class, 'storeAdditionalDocument'])
                ->middleware('throttle:30,1');
            Route::get('/{request}/portal-link', [DocumentRequestController::class, 'portalLink']);
            Route::delete('/{request}', [DocumentRequestController::class, 'destroy'])
                ->middleware('throttle:30,1');
            Route::post('/{request}/transition', [DocumentRequestController::class, 'transition']);
            Route::post('/{request}/resend-invitation', [DocumentRequestController::class, 'resendInvitation'])
                ->middleware('throttle:30,1');
            Route::patch('/{request}/reminders', [DocumentRequestController::class, 'updateReminders'])
                ->middleware('throttle:30,1');
            Route::post('/{request}/send-reminder', [DocumentRequestController::class, 'sendReminder'])
                ->middleware('throttle:30,1');

            Route::get('/{request}/comments', [CommentController::class, 'index']);
            Route::post('/{request}/comments', [CommentController::class, 'store']);
        });

        // Documents inside a request — review + upload flow.
        Route::prefix('documents')->group(function (): void {
            Route::delete('/{document}', [DocumentController::class, 'destroy'])
                ->middleware('throttle:30,1');
            Route::get('/{document}', [DocumentController::class, 'show']);
            Route::get('/{document}/download-url', [DocumentController::class, 'downloadUrl'])
                ->middleware('throttle:60,1');
            Route::post('/{document}/review', [DocumentController::class, 'review']);
            Route::get('/{document}/metadata', [DocumentMetadataController::class, 'show']);
            Route::patch('/{document}/metadata', [DocumentMetadataController::class, 'updateOverride']);
            Route::post('/{document}/metadata/reprocess', [DocumentMetadataController::class, 'reprocess']);

            Route::post('/{document}/upload-url', [DocumentUploadController::class, 'issue']);
            Route::post('/{document}/files', [DocumentUploadController::class, 'finalise']);
        });

        Route::prefix('document-metadata')->group(function (): void {
            Route::get('/extractions', [DocumentMetadataController::class, 'extractionIndex'])
                ->middleware('can:'.AppPermission::DocumentsView->value);
            Route::get('/filename-templates', [DocumentMetadataController::class, 'templateIndex']);
            Route::put('/filename-templates', [DocumentMetadataController::class, 'templateUpsert']);
        });

        Route::prefix('settings')->group(function (): void {
            Route::get('/organization', [OrganizationSettingsController::class, 'show'])
                ->middleware('can:'.AppPermission::OrganizationsView->value);
            Route::patch('/organization', [OrganizationSettingsController::class, 'update'])
                ->middleware('can:'.AppPermission::OrganizationsManage->value)
                ->middleware('throttle:30,1');
            Route::post(
                '/organization/integrations/twilio/verify',
                OrganizationTwilioVerifyController::class
            )
                ->middleware('can:'.AppPermission::OrganizationsManage->value)
                ->middleware('throttle:12,1');
            Route::post(
                '/organization/integrations/sms/verify',
                OrganizationSmsVerifyController::class
            )
                ->middleware('can:'.AppPermission::OrganizationsManage->value)
                ->middleware('throttle:12,1');
        });

        Route::post('/clients/call', ClientCallController::class)
            ->middleware('can:'.AppPermission::RequestsUpdate->value)
            ->middleware('throttle:30,1');

        Route::prefix('support/tickets')->group(function (): void {
            Route::get('/', [SupportTicketController::class, 'index'])
                ->middleware('throttle:60,1');
            Route::post('/', [SupportTicketController::class, 'store'])
                ->middleware('throttle:20,1');
            Route::post('/attachments/upload-url', [SupportTicketAttachmentController::class, 'issue'])
                ->middleware('throttle:30,1');
            Route::post('/attachments/upload', [SupportTicketAttachmentController::class, 'upload'])
                ->middleware('throttle:30,1');
            Route::get('/{ticket}/attachments/download-url', [SupportTicketAttachmentController::class, 'download'])
                ->middleware('throttle:60,1');
            Route::get('/{ticket}/messages', [SupportTicketController::class, 'messages'])
                ->middleware('throttle:60,1');
            Route::post('/{ticket}/messages', [SupportTicketController::class, 'storeMessage'])
                ->middleware('throttle:30,1');
        });
    });

    /*
     * Public applicant portal. No session; authenticated by a stateless
     * HMAC token bound to the request UUID (see EnsurePortalAccess).
     */
    Route::prefix('portal/requests/{request}')
        ->middleware(['portal.access', 'throttle:60,1'])
        ->scopeBindings()
        ->group(function (): void {
            Route::post('/access/otp', [PortalAccessController::class, 'startOtp'])
                ->middleware('throttle:8,1');
            Route::post('/access/otp/verify', [PortalAccessController::class, 'verifyOtp'])
                ->middleware('throttle:12,1');
            Route::post('/access/consent', [PortalAccessController::class, 'consent'])
                ->middleware('throttle:12,1');

            Route::get('/', [PortalRequestController::class, 'show']);

            Route::get('/documents/{document}/download-url', [PortalUploadController::class, 'downloadUrl'])
                ->middleware(['portal.unlocked', 'throttle:60,1']);
            Route::post('/documents/{document}/unavailable', [PortalDocumentUnavailableController::class, 'store'])
                ->middleware(['portal.unlocked', 'throttle:30,1']);
            Route::post('/documents/{document}/upload-url', [PortalUploadController::class, 'issue'])
                ->middleware('portal.unlocked');
            Route::post('/documents/{document}/files', [PortalUploadController::class, 'finalise'])
                ->middleware('portal.unlocked');
            Route::post('/comments', [PortalCommentController::class, 'store'])
                ->middleware(['portal.unlocked', 'throttle:20,1']);
        });
});
