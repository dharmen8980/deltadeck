import { toast } from "sonner";
import { COMMON_MESSAGES } from "@/lib/messages/common";

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/** Copies `text`; toasts `success` (with `description`) when it worked, the usual error when not.
 * Without `success` the caller toasts the success itself. Resolves to whether it worked. */
export async function copyWithToast(text: string, success?: string, description?: string): Promise<boolean> {
  const ok = await copyText(text);
  if (!ok) toast.error(COMMON_MESSAGES.copyFailed);
  else if (success !== undefined) toast.success(success, description === undefined ? undefined : { description });
  return ok;
}
