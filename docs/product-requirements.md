# SmartDocs Portal - Product Requirements Document

Version: 1.0  
Status: Approved for implementation  
Last updated: 2026-04-24

---

## 1) Product Objective

Build a production-ready SaaS platform that automates collection, review, tracking, and follow-up of client documents for mortgage applications.

Primary outcomes:
- Reduce manual broker communication.
- Increase document completion rates.
- Provide compliance-ready auditability.
- Deliver a fast, secure client and broker experience.

---

## 2) User Roles

Internal:
- Broker
- Admin
- Operations Team

External:
- Primary Applicant
- Secondary Applicant / Co-Borrower

---

## 3) Business Goals

- Reduce document turnaround time.
- Automate reminders via SMS + email.
- Improve submission completion percentage.
- Reduce broker manual follow-up workload.
- Centralize document communication.
- Maintain strong security/compliance posture.

---

## 4) Functional Modules

### Module A - Internal Dashboard

#### A1. Client Request Creation
Fields:
- Client full name
- Email
- Phone number
- Loan scenario
- Assigned broker
- Secondary applicant toggle

If secondary enabled:
- Secondary full name
- Secondary email
- Secondary phone

#### A2. Template Selection
- Admin can choose existing template or manual custom request.
- Templates include required docs, descriptions, reminder cadence, escalation settings.
- Template changes apply only to future requests.

#### A3. Request Lifecycle States
Supported states:
- Draft
- Sent
- Viewed
- In Progress
- Awaiting Review
- Completed
- Rejected
- Expired
- Archived

Every state transition must be timestamped and audit-logged.

### Module B - Document Management

#### B1. Document Definition
Each document includes:
- Name
- Category
- Description (editable)
- Required/Optional flag
- Max upload size (20MB)
- Allowed formats: PDF, JPG, PNG, DOCX

#### B2. Versioning
- Preserve prior versions on reupload.
- Mark latest as active.
- Keep full version audit trail.

#### B3. Dependency Logic
- Conditional visibility/requirement support (example: bank statement only for self-employed).

### Module C - Automation Engine

#### C1. Reminder Logic
Default cadence:
- Day 2
- Day 4
- Day 6

Configurable per request; channels:
- Twilio SMS
- Email (SendGrid/SES)

#### C2. Missing Document Detection
- Detect requested-but-missing documents dynamically.
- Reminder content must include exact pending items.

#### C3. Escalation Rules
- If incomplete after final reminder: notify assigned broker and mark request "At Risk".
- Optional auto-escalation after configurable duration.

### Module D - Client Portal

#### D1. Secure Authentication
Flow:
1. Enter registered email/phone
2. Receive OTP
3. Enter code
4. Access request portal

Security controls:
- OTP expiry: 10 minutes
- Retry limit
- Rate limiting

#### D2. Client Dashboard
Display:
- Requested documents
- Status badges
- Broker comments
- Progress percentage (visual)
- Due dates

#### D3. Submission Options
Per document:
- Upload file
- Mark "I do not have this"
- Add comment

Status updates must reflect immediately after successful backend processing.

### Module E - Review and Feedback

#### E1. Broker Review
Per uploaded file:
- Approve
- Reject
- Request replacement

If rejected:
- Broker comment is required.
- Client is notified via SMS + email.

#### E2. Comment Timeline
- Broker/client comments stored chronologically.
- Notifications sent on new comments.

### Module F - Reporting and Analytics

Required metrics:
- Average completion time
- Completion rate percentage
- Most delayed document categories
- Reminder effectiveness
- Requests by status
- Broker performance

### Module G - Security and Compliance

Mandatory controls:
- Encrypted storage
- Signed URL access
- RBAC
- Immutable audit logs
- File malware scanning
- Data retention controls
- Secure deletion/anonymization workflows

Retention profiles:
- 30 days
- 1 year
- 7 years

---

## 5) Non-Functional Requirements

- Mobile responsive UX
- Fast load times
- Horizontally scalable architecture
- Modular codebase
- API-first implementation
- Production-ready deployment and observability

---

## 6) System Stack (Locked)

Frontend:
- Next.js + React + TypeScript

Backend:
- Laravel (PHP 8.3+)

Data:
- MySQL 8 (system of record)
- Redis (cache, queues, OTP, throttling counters)

Storage:
- AWS S3 (private bucket + presigned URLs)

Messaging:
- Twilio

Email:
- SendGrid or AWS SES

Hosting:
- Vercel (frontend) + Laravel-compatible runtime

Note: Any stack deviation requires ADR approval before implementation.

---

## 7) Success Metrics

- >= 80% completion within 7 days
- >= 50% reduction in broker follow-up effort
- < 2% upload failure rate
- < 5s dashboard load time (P95)

---

## 8) Deliverables

- Full source code
- Database schema + migrations
- API documentation
- Deployment scripts
- Internal dashboard
- Client portal
- Automation workflows
- Test suite

---

## 9) Delivery Strategy (CTO Guardrail)

To reduce risk and accelerate business value, implement in phases:

Phase 1 (MVP):
- Request creation + template assignment
- Client OTP login
- Upload + review + comments
- Reminders (fixed cadence)
- Core audit trail

Phase 2:
- Conditional docs/dependency engine
- Escalation rules + At Risk workflows
- Expanded analytics

Phase 3:
- Advanced retention/compliance automation
- Performance optimization and broker benchmarking

---

## 10) Final Build Standard

SmartDocs Portal must operate as a secure, scalable, fintech-grade workflow platform.
No prototype shortcuts in auth, audit, data integrity, or operational reliability.
