"use client";

import { useState } from "react";

import { OperatorCreateForm } from "@/components/features/platform/operator-mutate-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function PlatformInviteAdminDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Invite admin</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Invite platform admin</DialogTitle>
          <DialogDescription>
            Create a platform account and assign a role. The user can sign in to
            the admin console immediately.
          </DialogDescription>
        </DialogHeader>
        <OperatorCreateForm />
      </DialogContent>
    </Dialog>
  );
}

