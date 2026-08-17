import Link from "next/link";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ForbiddenPage() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl items-center">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>403 Access denied</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">
            Your account does not currently have permission to access this
            section of AdminHub.
          </p>
          <p>
            Ask a platform super admin to review your role assignment in{" "}
            <code className="text-foreground/90">Team Management</code>.
          </p>
          <Link className="text-primary underline" href="/">
            Return to dashboard
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

