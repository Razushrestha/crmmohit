"use client";

import { useActionState, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";

import {
  reactivateOrganizationAction,
  suspendOrganizationAction,
} from "@/lib/actions/platform";
import { actionInitial } from "@/lib/actions/platform-action-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Props = {
  organizationId: string;
  organizationName: string;
  canManage: boolean;
  isSuspended: boolean;
};

export function TenantActionsPanel({
  organizationId,
  organizationName,
  canManage,
  isSuspended,
}: Props) {
  const [suspendState, suspendAction, suspendPending] = useActionState(
    suspendOrganizationAction,
    actionInitial,
  );
  const [reactivateState, reactivateAction, reactivatePending] = useActionState(
    reactivateOrganizationAction,
    actionInitial,
  );

  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const expected = useMemo(
    () => organizationName.toUpperCase().replace(/\s+/g, " ").trim(),
    [organizationName],
  );
  const canSubmitSuspend = confirmText.trim() === expected;

  if (!canManage) return null;

  return (
    <div className="space-y-2">
      {isSuspended ? (
        <form action={reactivateAction}>
          <input type="hidden" name="id" value={organizationId} />
          <Button type="submit" className="w-full" disabled={reactivatePending}>
            {reactivatePending ? "Reactivating..." : "Reactivate tenant"}
          </Button>
          {reactivateState.error ? (
            <p className="text-destructive mt-1 text-xs">{reactivateState.error}</p>
          ) : null}
        </form>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="w-full">
              Suspend tenant
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Suspend Tenant Account</DialogTitle>
              <DialogDescription>
                This immediately suspends access for tenant users and blocks new
                document operations.
              </DialogDescription>
            </DialogHeader>

            <form action={suspendAction} className="space-y-3">
              <input type="hidden" name="id" value={organizationId} />
              <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm">
                <p className="flex items-center gap-2 font-medium text-rose-700">
                  <AlertTriangle className="size-4" />
                  Warning
                </p>
                <p className="mt-1 text-rose-700/90">
                  {organizationName} will be suspended immediately.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="suspend-reason">Reason for suspension</Label>
                <select
                  id="suspend-reason"
                  name="reason"
                  className="border-border bg-background h-9 w-full rounded-md border px-3 text-sm"
                  defaultValue="non_payment"
                >
                  <option value="non_payment">Non-payment</option>
                  <option value="security">Security incident</option>
                  <option value="compliance">Compliance hold</option>
                  <option value="requested">Customer requested</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="suspend-notes">Internal notes (optional)</Label>
                <Textarea
                  id="suspend-notes"
                  name="notes"
                  rows={3}
                  placeholder="Add context for support/compliance teams..."
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="suspend-confirm">
                  Type <span className="font-semibold">{expected}</span> to confirm
                </Label>
                <Input
                  id="suspend-confirm"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder={expected}
                />
                <p className="text-muted-foreground text-xs">
                  This action should only be used with explicit approval.
                </p>
              </div>

              {suspendState.error ? (
                <p className="text-destructive text-sm">{suspendState.error}</p>
              ) : null}

              <DialogFooter className="px-0 pb-0 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!canSubmitSuspend || suspendPending}
                >
                  {suspendPending ? "Suspending..." : "Suspend account"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

