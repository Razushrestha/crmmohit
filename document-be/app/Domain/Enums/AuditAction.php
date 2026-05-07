<?php

namespace App\Domain\Enums;

enum AuditAction: string
{
    case AuthLoginSucceeded = 'auth.login.succeeded';
    case AuthLoginFailed = 'auth.login.failed';
    case AuthLogout = 'auth.logout';
    case AuthOtpRequested = 'auth.otp.requested';
    case AuthOtpVerified = 'auth.otp.verified';
    case AuthOtpFailed = 'auth.otp.failed';
    case AuthOtpThrottled = 'auth.otp.throttled';
    case UserCreated = 'user.created';
    case UserUpdated = 'user.updated';
    case UserPasswordChanged = 'user.password_changed';

    case PlatformActingAsOrganization = 'platform.acting.as_organization';

    // Template
    case TemplateCreated = 'template.created';
    case TemplateUpdated = 'template.updated';
    case TemplateArchived = 'template.archived';
    case TemplateDeleted = 'template.deleted';

    case DocumentLibraryItemSoftDeleted = 'document_library_item.soft_deleted';

    // Request lifecycle
    case RequestCreated = 'request.created';
    case RequestUpdated = 'request.updated';
    case RequestStateChanged = 'request.state_changed';
    case RequestInvitationResent = 'request.invitation_resent';
    case RequestReminderSent = 'request.reminder_sent';
    case RequestDeleted = 'request.deleted';

    // Document
    case DocumentApproved = 'document.approved';
    case DocumentRejected = 'document.rejected';
    case DocumentReplacementRequested = 'document.replacement_requested';
    case DocumentMarkedUnavailable = 'document.marked_unavailable';
    case DocumentSubmissionRemoved = 'document.submission_removed';

    // Organization (platform)
    case OrganizationCreated = 'organization.created';
    case OrganizationUpdated = 'organization.updated';
    case OrganizationSoftDeleted = 'organization.soft_deleted';
    case OrganizationSuspended = 'organization.suspended';
    case OrganizationReactivated = 'organization.reactivated';

    /** Tenant self-service: first-time industry / vertical selection. */
    case OrganizationBusinessTypeSet = 'organization.business_type_set';

    /** Platform billing catalog (`platform_settings.key = billing_plans`). */
    case BillingPlanDeleted = 'billing_plan.deleted';
    case BillingPlanArchived = 'billing_plan.archived';

    /** Documents & Categories business registry (`platform_industries`). */
    case PlatformIndustryDeleted = 'platform_industry.deleted';
    case PlatformIndustryArchived = 'platform_industry.archived';

    // Platform staff
    case PlatformUserCreated = 'platform_user.created';
    case PlatformUserUpdated = 'platform_user.updated';
    case PlatformUserDeleted = 'platform_user.deleted';

    // File
    case FileUploaded = 'file.uploaded';
    case FileDeleted = 'file.deleted';
    case DocumentMetadataExtracted = 'document_metadata.extracted';
    case DocumentMetadataOverrideUpdated = 'document_metadata.override_updated';
    case DocumentMetadataReprocessed = 'document_metadata.reprocessed';
    case DocumentFilenameTemplateUpdated = 'document_filename_template.updated';

    case PortalOtpSent = 'portal.otp_sent';
    case PortalOtpVerified = 'portal.otp_verified';
    case PortalOtpFailed = 'portal.otp_failed';
    case PortalConsentRecorded = 'portal.consent_recorded';

    // Comment
    case CommentCreated = 'comment.created';
    case CommentDeleted = 'comment.deleted';

    case RecycleBinItemRestored = 'recycle_bin.item_restored';
    case RecycleBinItemPurged = 'recycle_bin.item_purged';

    case DataSubjectRequestCreated = 'data_subject_request.created';
    case DataSubjectRequestUpdated = 'data_subject_request.updated';
    case RequestRetentionApplied = 'request.retention_applied';
}
