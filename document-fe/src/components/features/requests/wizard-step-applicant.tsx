"use client";

import type { UseFormReturn } from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { CreateRequestInput } from "@/lib/api/schemas/requests";

type Props = { form: UseFormReturn<CreateRequestInput> };

export function WizardStepApplicant({ form }: Props) {
  const hasSecondary = form.watch("has_secondary_applicant");

  return (
    <div className="space-y-6 rounded-md border p-6">
      <div>
        <h2 className="text-base font-medium">Primary applicant</h2>
        <p className="text-muted-foreground text-sm">
          At least a name is required. Email unlocks invitation emails.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          control={form.control}
          name="primary_applicant.name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Full name</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g. Alex Chen" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="primary_applicant.email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input {...field} type="email" placeholder="applicant@example.com" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="primary_applicant.phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone</FormLabel>
              <FormControl>
                <Input {...field} placeholder="+61…" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="primary_applicant.loan_scenario"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Loan scenario</FormLabel>
              <FormControl>
                <Input {...field} placeholder="e.g. Home loan refinance" />
              </FormControl>
              <FormDescription>Shown internally to help you triage.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="primary_applicant.notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Internal notes</FormLabel>
            <FormControl>
              <Textarea {...field} rows={3} placeholder="Not shared with the applicant." />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="space-y-4 border-t pt-6">
        <div className="flex items-center gap-2">
          <Checkbox
            id="has-secondary"
            checked={hasSecondary}
            onCheckedChange={(checked) =>
              form.setValue("has_secondary_applicant", Boolean(checked))
            }
          />
          <Label htmlFor="has-secondary">Add a secondary applicant</Label>
        </div>

        {hasSecondary ? (
          <div className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="secondary_applicant.name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="secondary_applicant.email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input {...field} type="email" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="secondary_applicant.phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
