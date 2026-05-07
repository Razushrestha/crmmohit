"use client";

import * as React from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2 } from "lucide-react";
import type { UseFieldArrayReturn, UseFormReturn } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { TemplateFormValues } from "@/lib/api/schemas/templates";

type Props = {
  form: UseFormReturn<TemplateFormValues>;
  fieldArray: UseFieldArrayReturn<TemplateFormValues, "documents", "id">;
  categories: string[];
};

/**
 * Keyboard-accessible, touch-friendly drag-and-drop list backed by @dnd-kit.
 *
 * RHF's `useFieldArray` gives each row a stable `id`, which dnd-kit uses as
 * the sortable identity so reorders survive re-renders without losing focus
 * or validation state.
 */
export function SortableDocumentsList({ form, fieldArray, categories }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = fieldArray.fields.findIndex((f) => f.id === active.id);
    const newIndex = fieldArray.fields.findIndex((f) => f.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;

    fieldArray.move(oldIndex, newIndex);
  };

  if (fieldArray.fields.length === 0) {
    return (
      <p className="text-muted-foreground rounded-md border border-dashed p-6 text-center text-sm">
        No documents yet — add one above.
      </p>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis]}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={fieldArray.fields.map((f) => f.id)}
        strategy={verticalListSortingStrategy}
      >
        <ol className="space-y-3">
          {fieldArray.fields.map((field, index) => (
            <SortableRow
              key={field.id}
              id={field.id}
              index={index}
              form={form}
              onRemove={
                fieldArray.fields.length > 1
                  ? () => fieldArray.remove(index)
                  : undefined
              }
              categories={categories}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}

type RowProps = {
  id: string;
  index: number;
  form: UseFormReturn<TemplateFormValues>;
  onRemove?: () => void;
  categories: string[];
};

function SortableRow({ id, index, form, onRemove, categories }: RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "bg-card flex items-start gap-3 rounded-md border p-3",
        isDragging && "shadow-lg ring-2 ring-primary/30 opacity-90",
      )}
    >
      <Button
        ref={setActivatorNodeRef}
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Reorder document ${index + 1}`}
        className="text-muted-foreground cursor-grab active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical aria-hidden className="size-4" />
      </Button>

      <div className="min-w-0 flex-1 space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <FormField
            control={form.control}
            name={`documents.${index}.name`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs">Document name</FormLabel>
                <FormControl>
                  <Input {...field} placeholder="e.g. Payslip" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`documents.${index}.category`}
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs">Category</FormLabel>
                <FormControl>
                  <Select
                    value={field.value || undefined}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name={`documents.${index}.description`}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs">Description</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  rows={2}
                  placeholder="Optional — helps the applicant understand what to upload."
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex flex-wrap gap-4">
          <FormField
            control={form.control}
            name={`documents.${index}.applies_to_primary`}
            render={({ field }) => (
              <FormItem className="flex items-center gap-2 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    id={`tmpl-p-${id}`}
                  />
                </FormControl>
                <Label htmlFor={`tmpl-p-${id}`} className="text-xs">
                  Primary applicant
                </Label>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name={`documents.${index}.applies_to_secondary`}
            render={({ field }) => (
              <FormItem className="flex items-center gap-2 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    id={`tmpl-s-${id}`}
                  />
                </FormControl>
                <Label htmlFor={`tmpl-s-${id}`} className="text-xs">
                  Co-applicant
                </Label>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-[auto_auto] md:items-end md:justify-end">

          <FormField
            control={form.control}
            name={`documents.${index}.max_size_mb`}
            render={({ field }) => (
              <FormItem className="min-w-0">
                <FormLabel className="text-xs">Max size (MB)</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    {...field}
                    onChange={(event) =>
                      field.onChange(event.target.valueAsNumber)
                    }
                    className="w-24"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name={`documents.${index}.is_required`}
            render={({ field }) => (
              <FormItem className="flex items-center gap-2 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    id={`required-${id}`}
                  />
                </FormControl>
                <Label htmlFor={`required-${id}`} className="text-xs">
                  Mandatory
                </Label>
              </FormItem>
            )}
          />
        </div>
      </div>

      {onRemove ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Remove document ${index + 1}`}
          className="text-muted-foreground hover:text-destructive"
          onClick={onRemove}
        >
          <Trash2 aria-hidden className="size-4" />
        </Button>
      ) : null}
    </li>
  );
}
