"use client";

import type { ComponentProps, MouseEvent, ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/**
 * The app's confirm step: a title, a description, Cancel and one action (plus `extra` buttons
 * between the two). `keepOpen` keeps the dialog open after the action (it closes itself when its
 * work is done); `busy` disables Cancel and the action meanwhile. `descriptionAsBlock` renders the
 * description in a div, for content that is not phrasing content.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  descriptionAsBlock = false,
  action,
  actionVariant,
  onAction,
  keepOpen = false,
  busy,
  extra,
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  descriptionAsBlock?: boolean;
  action: ReactNode;
  actionVariant?: ComponentProps<typeof AlertDialogAction>["variant"];
  onAction: () => void;
  keepOpen?: boolean;
  busy?: boolean;
  extra?: ReactNode;
  onCloseAutoFocus?: ComponentProps<typeof AlertDialogContent>["onCloseAutoFocus"];
}) {
  const onClick = (e: MouseEvent) => {
    if (keepOpen) e.preventDefault();
    onAction();
  };
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {descriptionAsBlock ? (
            <AlertDialogDescription asChild>
              <div>{description}</div>
            </AlertDialogDescription>
          ) : (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          {extra}
          <AlertDialogAction disabled={busy} variant={actionVariant} onClick={onClick}>
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
