/**
 * Visual mirror of Laravel mail views — keep in sync with:
 *   - document-be/resources/views/mail/layouts/portal.blade.php
 *   - document-be/resources/views/mail/requests/invitation.blade.php (classic)
 *   - document-be/resources/views/mail/requests/invitation-modern.blade.php (no per-document list in email)
 *   - document-be/resources/views/mail/requests/invitation-regular.blade.php
 */
import { cn } from "@/lib/utils";

export type InvitationTemplateVariant = "classic" | "modern" | "regular";

type Line = {
  name: string;
  category: string;
  description: string;
  is_required: boolean;
};

const SAMPLE_DOCS: readonly Line[] = [
  {
    name: "Photo ID",
    category: "Identity",
    description: "Current driver licence or passport.",
    is_required: true,
  },
  {
    name: "Payslips",
    category: "Income",
    description: "Most recent 2 payslips from your employer.",
    is_required: true,
  },
  {
    name: "Savings Statement",
    category: "Assets",
    description: "Optional — if you are using savings for the deposit.",
    is_required: false,
  },
];

const SAMPLE_DUE = "Fri 9 May 2025";
const SAMPLE_LINK =
  "https://app.smartdocs.local/portal/8f1d9931-ff37-4f3d-ab3e-acdad0dc01b5?token=eyJ2YWxpZCI6dHJ1ZX0";
const DOC_COUNT = SAMPLE_DOCS.length;

type PreviewProps = {
  variant: InvitationTemplateVariant;
  productName: string;
  /** Broker / org name in the dark header and footer. */
  organizationName: string;
  /** Checklist / template name in the copy. */
  templateName: string;
  applicantName: string;
  supportEmail?: string | null;
};

/**
 * Live-style preview of the same HTML structure as
 * `mail/requests/invitation*.blade.php` + `mail/layouts/portal.blade.php`.
 * Inline styles only (email-client safe), no Tailwind inside the table body.
 */
export function InvitationEmailPreview({
  variant,
  productName,
  organizationName,
  templateName,
  applicantName,
  supportEmail,
}: PreviewProps) {
  const org = organizationName.trim();
  const orgLead = org !== "" ? org : "Your broker";

  return (
    <div
      className="bg-zinc-100 p-0"
      style={{ fontFamily: "system-ui, sans-serif" }}
    >
        <div style={{ display: "none" }}>
        {variant === "regular"
          ? `Please log in to your secure portal to upload documents for ${templateName}.`
          : variant === "modern"
            ? `Open your secure portal for ${templateName} — review what is required and upload.`
            : `A total of ${DOC_COUNT} document(s) for ${templateName} — open your secure portal to upload.`}
      </div>
      <table
        role="presentation"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        width="100%"
        style={{ backgroundColor: "#f4f4f5" }}
      >
        <tbody>
          <tr>
            <td align="center" style={{ padding: "32px 16px 24px 16px" }}>
              <table
                role="presentation"
                cellPadding={0}
                cellSpacing={0}
                border={0}
                width="100%"
                style={{ maxWidth: 600, borderCollapse: "separate" }}
              >
                <tbody>
                  <tr>
                    <td
                      style={{
                        backgroundColor: "#171717",
                        borderRadius: "10px 10px 0 0",
                        padding: "20px 24px",
                        border: "1px solid #171717",
                        borderBottom: 0,
                      }}
                    >
                      <p
                        style={{
                          margin: "0 0 4px 0",
                          fontSize: 11,
                          fontWeight: 600,
                          letterSpacing: "0.04em",
                          textTransform: "uppercase",
                          color: "#a1a1aa",
                        }}
                      >
                        {productName}
                      </p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: 18,
                          fontWeight: 600,
                          color: "#fafafa",
                          letterSpacing: "-0.02em",
                        }}
                      >
                        {orgLead}
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        backgroundColor: "#ffffff",
                        border: "1px solid #e4e4e7",
                        borderTop: 0,
                        borderRadius: "0 0 10px 10px",
                        padding: "28px 24px 32px 24px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 15,
                          lineHeight: 1.55,
                          color: "#0a0a0a",
                        }}
                      >
                        {variant === "classic" ? (
                          <ClassicBody
                            applicantName={applicantName}
                            organizationName={org}
                            templateName={templateName}
                            lineItems={SAMPLE_DOCS}
                            documentCount={DOC_COUNT}
                            magicLink={SAMPLE_LINK}
                            dueAt={SAMPLE_DUE}
                            productName={productName}
                          />
                        ) : variant === "modern" ? (
                          <ModernBody
                            applicantName={applicantName}
                            organizationName={org}
                            templateName={templateName}
                            magicLink={SAMPLE_LINK}
                            dueAt={SAMPLE_DUE}
                            productName={productName}
                          />
                        ) : (
                          <RegularBody
                            applicantName={applicantName}
                            organizationName={org}
                            templateName={templateName}
                            lineItems={SAMPLE_DOCS}
                            magicLink={SAMPLE_LINK}
                            dueAt={SAMPLE_DUE}
                            productName={productName}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td style={{ padding: "20px 8px 0 8px" }}>
                      <p
                        style={{
                          margin: "0 0 8px 0",
                          fontSize: 12,
                          lineHeight: 1.5,
                          color: "#737373",
                        }}
                      >
                        {org !== "" ? (
                          <>
                            Sent on behalf of{" "}
                            <strong style={{ color: "#404040" }}>{org}</strong>{" "}
                            using {productName}.
                          </>
                        ) : (
                          <>Sent with {productName}.</>
                        )}
                      </p>
                      <p
                        style={{
                          margin: "0 0 8px 0",
                          fontSize: 12,
                          lineHeight: 1.5,
                          color: "#737373",
                        }}
                      >
                        This link is for you only. Do not forward it.
                      </p>
                      {supportEmail ? (
                        <p
                          style={{
                            margin: 0,
                            fontSize: 12,
                            lineHeight: 1.5,
                            color: "#737373",
                          }}
                        >
                          Need help?{" "}
                          <a
                            href={`mailto:${supportEmail}`}
                            style={{ color: "#171717", fontWeight: 600 }}
                          >
                            {supportEmail}
                          </a>
                        </p>
                      ) : null}
                    </td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function ClassicBody({
  applicantName,
  organizationName,
  templateName,
  lineItems,
  documentCount,
  magicLink,
  dueAt,
  productName,
}: {
  applicantName: string;
  organizationName: string;
  templateName: string;
  lineItems: readonly Line[];
  documentCount: number;
  magicLink: string;
  dueAt: string;
  productName: string;
}) {
  const orgLead = organizationName !== "" ? organizationName : "Your team";
  const docWord = documentCount === 1 ? "document" : "documents";
  return (
    <>
      <p style={{ margin: "0 0 16px 0" }}>Hi {applicantName},</p>
      <p style={{ margin: "0 0 12px 0" }}>
        <strong>{orgLead}</strong> has requested documents for your{" "}
        <strong>{templateName}</strong> application.
      </p>
      <p style={{ margin: "0 0 20px 0" }}>
        A total of <strong>{documentCount}</strong> {docWord} have been
        requested from you. Please access your secure portal to review the
        requirements and upload your files.
      </p>
      <h2
        style={{
          margin: "0 0 12px 0",
          padding: 0,
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
          color: "#737373",
        }}
      >
        Documents requested
      </h2>
      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        style={{
          border: "1px solid #e4e4e7",
          borderRadius: 8,
          overflow: "hidden",
          borderCollapse: "separate",
          margin: "0 0 24px 0",
        }}
      >
        <tbody>
          {lineItems.map((line, i) => (
            <tr key={line.name}>
              <td
                style={{
                  padding: "14px 16px",
                  borderTop: i > 0 ? "1px solid #e4e4e7" : undefined,
                }}
              >
                <table
                  role="presentation"
                  width="100%"
                  cellPadding={0}
                  cellSpacing={0}
                  border={0}
                >
                  <tbody>
                    <tr>
                      <td style={{ padding: 0, verticalAlign: "top" }}>
                        <p
                          style={{
                            margin: "0 0 4px 0",
                            fontSize: 15,
                            fontWeight: 600,
                            color: "#0a0a0a",
                          }}
                        >
                          {line.name}
                        </p>
                        {line.category ? (
                          <p
                            style={{
                              margin: "0 0 6px 0",
                              fontSize: 12,
                              color: "#737373",
                            }}
                          >
                            {line.category}
                          </p>
                        ) : null}
                        {line.description ? (
                          <p
                            style={{
                              margin: 0,
                              fontSize: 13,
                              color: "#525252",
                            }}
                          >
                            {line.description}
                          </p>
                        ) : null}
                      </td>
                      <td
                        style={{
                          padding: "0 0 0 12px",
                          verticalAlign: "top",
                          whiteSpace: "nowrap",
                        }}
                        align="right"
                      >
                        {line.is_required ? (
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 8px",
                              borderRadius: 6,
                              backgroundColor: "#f4f4f5",
                              border: "1px solid #e4e4e7",
                              fontSize: 11,
                              fontWeight: 600,
                              color: "#171717",
                            }}
                          >
                            Required
                          </span>
                        ) : (
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 8px",
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 500,
                              color: "#737373",
                            }}
                          >
                            Optional
                          </span>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ margin: "0 0 16px 0" }}>
        Use the button to open your secure document portal. This link is unique
        to you and should not be shared with anyone.
      </p>
      <table
        role="presentation"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        style={{ margin: "0 0 16px 0" }}
      >
        <tbody>
          <tr>
            <td style={{ borderRadius: 10, backgroundColor: "#171717" }}>
              <a
                href={magicLink}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-block",
                  padding: "12px 22px",
                  fontSize: 15,
                  fontWeight: 600,
                  color: "#fafafa",
                  textDecoration: "none",
                  borderRadius: 10,
                }}
              >
                Open secure document portal
              </a>
            </td>
          </tr>
        </tbody>
      </table>
      <p style={{ margin: "0 0 6px 0", fontSize: 12, color: "#737373" }}>
        If the button does not work, copy and paste this URL into your browser:
      </p>
      <p
        style={{
          margin: "0 0 20px 0",
          wordBreak: "break-all",
          fontSize: 12,
          fontFamily: "ui-monospace, Menlo, Consolas, monospace",
          color: "#404040",
        }}
      >
        {magicLink}
      </p>
      <p style={{ margin: "0 0 20px 0" }}>
        Please complete your submission by{" "}
        <strong style={{ color: "#0a0a0a" }}>{dueAt}</strong>.
      </p>
      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        style={{
          margin: "0 0 24px 0",
          border: "1px solid #e4e4e7",
          borderLeft: "3px solid #171717",
          borderRadius: 8,
          backgroundColor: "#fafafa",
        }}
      >
        <tbody>
          <tr>
            <td style={{ padding: "16px 18px" }}>
              <p
                style={{
                  margin: "0 0 8px 0",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  color: "#737373",
                }}
              >
                Questions
              </p>
              <p style={{ margin: 0, fontSize: 15, color: "#0a0a0a" }}>
                If you have any questions, contact your assigned consultant
                directly.
              </p>
            </td>
          </tr>
        </tbody>
      </table>
      <p style={{ margin: 0, fontSize: 15 }}>
        Regards,
        <br />
        <strong style={{ color: "#0a0a0a" }}>{productName} Team</strong>
      </p>
    </>
  );
}

function ModernBody({
  applicantName,
  organizationName,
  templateName,
  magicLink,
  dueAt,
  productName,
}: {
  applicantName: string;
  organizationName: string;
  templateName: string;
  magicLink: string;
  dueAt: string;
  productName: string;
}) {
  const orgLead = organizationName !== "" ? organizationName : "Your team";
  return (
    <>
      <p style={{ margin: "0 0 16px 0" }}>Hi {applicantName},</p>
      <p style={{ margin: "0 0 12px 0" }}>
        <strong>{orgLead}</strong> has requested documents for your{" "}
        <strong>{templateName}</strong> application.
      </p>
      <p style={{ margin: "0 0 24px 0" }}>
        Please log in to your secure portal to review the requirements and
        upload the requested files.
      </p>
      <p style={{ margin: "0 0 16px 0" }}>
        Use the button to open your secure document portal. This link is unique
        to you and should not be shared with anyone.
      </p>
      <table
        role="presentation"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        style={{ margin: "0 0 16px 0" }}
      >
        <tbody>
          <tr>
            <td style={{ borderRadius: 10, background: "#4f46e5" }}>
              <a
                href={magicLink}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-block",
                  padding: "12px 22px",
                  fontSize: 15,
                  fontWeight: 600,
                  color: "#ffffff",
                  textDecoration: "none",
                  borderRadius: 10,
                }}
              >
                Open secure document portal
              </a>
            </td>
          </tr>
        </tbody>
      </table>
      <p style={{ margin: "0 0 6px 0", fontSize: 12, color: "#6b7280" }}>
        If the button does not work, copy and paste this URL into your browser:
      </p>
      <p
        style={{
          margin: "0 0 20px 0",
          wordBreak: "break-all",
          fontSize: 12,
          color: "#4b5563",
          fontFamily: "ui-monospace, Menlo, Consolas, monospace",
        }}
      >
        {magicLink}
      </p>
      <p style={{ margin: "0 0 20px 0" }}>
        Please complete your submission by{" "}
        <strong style={{ color: "#111827" }}>{dueAt}</strong>.
      </p>
      <table
        role="presentation"
        width="100%"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        style={{
          margin: "0 0 24px 0",
          border: "1px solid #e5e7eb",
          borderLeft: "3px solid #4f46e5",
          borderRadius: 10,
          background: "#f9fafb",
        }}
      >
        <tbody>
          <tr>
            <td style={{ padding: "16px 18px" }}>
              <p
                style={{
                  margin: "0 0 8px 0",
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  color: "#6b7280",
                }}
              >
                Questions
              </p>
              <p style={{ margin: 0, fontSize: 15, color: "#111827" }}>
                If you have any questions, contact your assigned consultant
                directly.
              </p>
            </td>
          </tr>
        </tbody>
      </table>
      <p style={{ margin: 0, fontSize: 15 }}>
        Regards,
        <br />
        <strong style={{ color: "#111827" }}>{productName} Team</strong>
      </p>
    </>
  );
}

function RegularBody({
  applicantName,
  organizationName,
  templateName,
  lineItems,
  magicLink,
  dueAt,
  productName,
}: {
  applicantName: string;
  organizationName: string;
  templateName: string;
  lineItems: readonly Line[];
  magicLink: string;
  dueAt: string;
  productName: string;
}) {
  const orgLead = organizationName !== "" ? organizationName : "Your team";
  return (
    <>
      <p style={{ margin: "0 0 16px 0" }}>Hi {applicantName},</p>
      <p style={{ margin: "0 0 12px 0" }}>
        <strong>{orgLead}</strong> has requested documents for your{" "}
        <strong>{templateName}</strong> application.
      </p>
      <p style={{ margin: "0 0 20px 0" }}>
        Please log in to your secure portal to review the requirements and
        upload the requested files.
      </p>
      <p
        style={{
          margin: "0 0 10px 0",
          fontSize: 15,
          fontWeight: 700,
          color: "#0a0a0a",
        }}
      >
        Requested documents:
      </p>
      <ul
        style={{
          margin: "0 0 24px 0",
          padding: "0 0 0 1.4em",
          listStyle: "disc outside",
          listStyleType: "disc",
          listStylePosition: "outside",
          fontSize: 15,
          color: "#0a0a0a",
        }}
      >
        {lineItems.map((line) => (
          <li
            key={line.name}
            style={{
              display: "list-item",
              listStyle: "disc outside",
              listStyleType: "disc",
              margin: "0 0 8px 0",
            }}
          >
            {line.name}
          </li>
        ))}
      </ul>
      <p style={{ margin: "0 0 16px 0" }}>
        Use the button to open your secure document portal. This link is unique
        to you and should not be shared with anyone.
      </p>
      <table
        role="presentation"
        cellPadding={0}
        cellSpacing={0}
        border={0}
        style={{ margin: "0 0 16px 0" }}
      >
        <tbody>
          <tr>
            <td style={{ borderRadius: 10, backgroundColor: "#2563eb" }}>
              <a
                href={magicLink}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-block",
                  padding: "12px 22px",
                  fontSize: 15,
                  fontWeight: 600,
                  color: "#ffffff",
                  textDecoration: "none",
                  borderRadius: 10,
                }}
              >
                Open secure document portal
              </a>
            </td>
          </tr>
        </tbody>
      </table>
      <p style={{ margin: "0 0 6px 0", fontSize: 12, color: "#737373" }}>
        If the button does not work, copy and paste this URL into your browser:
      </p>
      <p
        style={{
          margin: "0 0 20px 0",
          wordBreak: "break-all",
          fontSize: 12,
          fontFamily: "ui-monospace, Menlo, Consolas, monospace",
          color: "#404040",
        }}
      >
        {magicLink}
      </p>
      <p style={{ margin: "0 0 20px 0" }}>
        Please complete your submission by{" "}
        <strong style={{ color: "#0a0a0a" }}>{dueAt}</strong>.
      </p>
      <p style={{ margin: "0 0 20px 0" }}>
        If you have any questions, contact your assigned consultant directly.
      </p>
      <p style={{ margin: 0, fontSize: 15 }}>
        Regards,
        <br />
        <strong style={{ color: "#0a0a0a" }}>{productName} Team</strong>
      </p>
    </>
  );
}

type FramedProps = {
  variant: InvitationTemplateVariant;
  organizationName: string;
  templateName: string;
  className?: string;
};

const DEFAULT_TEMPLATE_NAME = "First Home Buyer";
const DEFAULT_APPLICANT = "Rohit";

/**
 * Bordered, scrollable frame for the settings “Email” tab. Uses
 * `NEXT_PUBLIC_APP_NAME` for the product label when set.
 */
export function InvitationEmailPreviewFramed({
  variant,
  organizationName,
  templateName,
  className,
}: FramedProps) {
  const product =
    typeof process.env.NEXT_PUBLIC_APP_NAME === "string" &&
    process.env.NEXT_PUBLIC_APP_NAME.trim() !== ""
      ? process.env.NEXT_PUBLIC_APP_NAME.trim()
      : "SmartDocs";

  return (
    <div
      className={cn(
        "border-border bg-card overflow-hidden rounded-lg border shadow-sm",
        className,
      )}
    >
      <div
        className="text-muted-foreground max-h-[min(560px,70vh)] overflow-auto text-[13px] leading-normal"
        aria-label="Invitation email sample preview"
      >
        <InvitationEmailPreview
          variant={variant}
          productName={product}
          organizationName={organizationName}
          templateName={templateName}
          applicantName={DEFAULT_APPLICANT}
        />
      </div>
    </div>
  );
}

export { DEFAULT_APPLICANT, DEFAULT_TEMPLATE_NAME };
