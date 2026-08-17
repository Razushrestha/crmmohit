"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useLogout } from "@/hooks/use-auth";
import { toUserMessage } from "@/lib/api/form-errors";

export function LogoutButton() {
  const router = useRouter();
  const logout = useLogout();

  async function onClick() {
    try {
      await logout.mutateAsync();
      toast.success("Signed out.");
      router.replace("/login");
      router.refresh();
    } catch (error) {
      toast.error(toUserMessage(error));
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      disabled={logout.isPending}
    >
      <LogOut className="mr-2 h-4 w-4" aria-hidden />
      {logout.isPending ? "Signing out…" : "Sign out"}
    </Button>
  );
}
